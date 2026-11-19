import { NextResponse } from "next/server";
import { getAuth } from "firebase-admin/auth";
import { getAdminDb } from "../../../../lib/server/firebaseAdmin";
import { sendPrescriptionEmail } from "../../../../lib/nodemailerService";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_PDF_BYTES = 3 * 1024 * 1024;
const text = (value) => String(value ?? "").trim();

const decodePdf = (base64) => {
  if (!base64 || typeof base64 !== "string") return null;
  const buffer = Buffer.from(base64, "base64");
  const isPdf = buffer.length > 4 && buffer.subarray(0, 5).toString("latin1") === "%PDF-";
  return isPdf && buffer.length <= MAX_PDF_BYTES ? buffer : null;
};

// The recipient is never taken from the request. The caller must be the signed-in
// doctor who wrote the prescription, and the email goes to the patient stored on
// that prescription (or on the patient's own profile).
export async function POST(request) {
  try {
    const token = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    if (!token) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const db = getAdminDb();
    let uid;
    try {
      uid = (await getAuth().verifyIdToken(token)).uid;
    } catch {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const prescriptionId = text(body.prescriptionId);
    if (!prescriptionId) {
      return NextResponse.json({ success: false, error: "prescriptionId is required" }, { status: 400 });
    }

    const prescriptionRef = db.collection("doctornoteshistory").doc(prescriptionId);
    const snapshot = await prescriptionRef.get();
    if (!snapshot.exists) {
      return NextResponse.json({ success: false, error: "Prescription not found" }, { status: 404 });
    }
    const prescription = snapshot.data();

    if (text(prescription.doctorId) !== uid) {
      return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
    }

    if (!process.env.GMAIL_SMTP_USER || !process.env.GMAIL_SMTP_APP_PASSWORD) {
      return NextResponse.json(
        {
          success: false,
          code: "SMTP_NOT_CONFIGURED",
          error: "Email delivery is not configured on the server.",
        },
        { status: 503 },
      );
    }

    // Resolve the patient's email: stored on the prescription, else their profile.
    let patientEmail = text(prescription.patientEmail).toLowerCase();
    const patientUserId = text(prescription.patientUserId);
    if (!patientEmail && patientUserId) {
      const profile = await db.collection("users").doc(patientUserId).get();
      patientEmail = text(profile.exists ? profile.data().email : "").toLowerCase();
      if (!patientEmail) {
        try {
          patientEmail = text((await getAuth().getUser(patientUserId)).email).toLowerCase();
        } catch {
          // Patient has no auth record; handled below.
        }
      }
    }

    if (!patientEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(patientEmail)) {
      return NextResponse.json(
        { success: false, code: "NO_PATIENT_EMAIL", error: "This patient has no email address on file." },
        { status: 422 },
      );
    }

    const pdfBuffer = decodePdf(body.pdfBase64);
    const result = await sendPrescriptionEmail({
      patient: { name: prescription.patientName, email: patientEmail },
      doctorName: prescription.doctorName || "Your doctor",
      doctorSpecialization: prescription.doctorSpecialization,
      medications: Array.isArray(prescription.medications) ? prescription.medications : [],
      treatmentPlan: prescription.treatmentPlan,
      date: prescription.date,
      pdf: pdfBuffer
        ? {
            fileName: text(body.fileName).replace(/[^\w.-]/g, "_") || "Prescription.pdf",
            content: pdfBuffer,
          }
        : null,
    });

    if (!result.success) {
      await prescriptionRef.set(
        { emailStatus: "failed", emailError: text(result.error).slice(0, 200), emailAttemptedAt: new Date().toISOString() },
        { merge: true },
      );
      return NextResponse.json(
        { success: false, error: "The email could not be sent." },
        { status: 502 },
      );
    }

    await prescriptionRef.set(
      {
        emailStatus: "sent",
        emailSentAt: result.sentAt,
        emailSentTo: patientEmail,
        emailError: null,
      },
      { merge: true },
    );

    return NextResponse.json({ success: true, sentTo: patientEmail, attachedPdf: Boolean(pdfBuffer) });
  } catch (error) {
    console.error("Error emailing prescription:", error);
    return NextResponse.json({ success: false, error: "Unable to email the prescription." }, { status: 500 });
  }
}
