import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getAdminDb } from "../../../../lib/server/firebaseAdmin";
import {
  ADMIN_SESSION_COOKIE,
  verifyAdminSession,
} from "../../../../lib/server/adminAuth";
import { buildConsultationOverview } from "../../../../lib/server/consultationRecords";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Only the fields needed to identify, date and classify a consultation are
// read; contact details, payment data and meeting links are never loaded.
const APPOINTMENT_FIELDS = [
  "doctorId",
  "doctorEmail",
  "doctorName",
  "patientName",
  "patientFirstName",
  "patientLastName",
  "firstName",
  "lastName",
  "appointmentDate",
  "appointmentTime",
  "appointmentDateTimeUTC",
  "appointmentDateUTC",
  "appointmentTimeUTC",
  "originalTimezone",
  "timezone",
  "duration",
  "status",
  "paymentStatus",
  "doctorJoinedAt",
  "patientJoinedAt",
  "appointmentType",
  "isVipAppointment",
  "paymentIntentId",
  "paymentId",
];

const DOCTOR_FIELDS = [
  "firstName",
  "lastName",
  "fullName",
  "displayName",
  "name",
  "email",
  "specialization",
  "specialty",
];

export async function GET() {
  const session = verifyAdminSession(
    (await cookies()).get(ADMIN_SESSION_COOKIE)?.value,
  );
  if (!session) {
    return NextResponse.json(
      { success: false, error: "Unauthorized" },
      { status: 401 },
    );
  }

  try {
    const db = getAdminDb();
    const [appointmentSnap, doctorSnap, vipSnap] = await Promise.all([
      db.collection("appointments").select(...APPOINTMENT_FIELDS).get(),
      db.collection("doctors").select(...DOCTOR_FIELDS).get(),
      db.collection("vipDoctors").select(...DOCTOR_FIELDS).get(),
    ]);

    const toRecord = (doc, extra = {}) => ({ id: doc.id, data: doc.data(), ...extra });
    const overview = buildConsultationOverview({
      appointments: appointmentSnap.docs.map((doc) => toRecord(doc)),
      doctors: [
        ...doctorSnap.docs.map((doc) => toRecord(doc)),
        ...vipSnap.docs.map((doc) => toRecord(doc, { isVip: true })),
      ],
    });

    return NextResponse.json(
      { success: true, ...overview, generatedAt: new Date().toISOString() },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Error loading consultation overview:", error);
    return NextResponse.json(
      { success: false, error: "Unable to load consultations." },
      { status: 500 },
    );
  }
}
