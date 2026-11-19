import { NextResponse } from "next/server";
import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getAuth as getAdminAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { createRequire } from "module";
import { randomInt } from "crypto";
import {
  sendDoctorApplicationApprovedEmail,
  sendDoctorApplicationRejectedEmail,
  sendDoctorApplicationQuestionsEmail,
} from "../../../../lib/nodemailerService";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Initialize Firebase Admin SDK — same pattern as the existing
// /api/admin/update-doctor and /api/admin/delete-doctor routes.
const require = createRequire(import.meta.url);
let adminInitialized = false;
let adminDb = null;
let adminAuth = null;

const initAdmin = () => {
  if (!adminInitialized) {
    try {
      if (getApps().length === 0) {
        try {
          const serviceAccount = require("../../../../../service-account-key.json");
          initializeApp({
            credential: cert(serviceAccount),
          });
        } catch (error) {
          initializeApp({
            credential: cert({
              projectId: process.env.FIREBASE_PROJECT_ID,
              clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
              privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n"),
            }),
          });
        }
      }
      adminDb = getFirestore();
      adminAuth = getAdminAuth();
      adminInitialized = true;
    } catch (error) {
      console.error("Error initializing Firebase Admin:", error);
      throw error;
    }
  }
  return { db: adminDb, auth: adminAuth };
};

const generateHealthcareProviderId = async (db, doctorType) => {
  const prefixes = {
    medical: "MD",
    wellness: "WL",
    homeopathy: "HO",
    eastern: "ES",
  };
  const prefix = prefixes[doctorType] || "HP";

  for (let attempt = 0; attempt < 10; attempt += 1) {
    const candidate = `${prefix}${randomInt(1000, 10000)}`;
    const existing = await db
      .collection("doctors")
      .where("healthcareProviderId", "==", candidate)
      .limit(1)
      .get();

    if (existing.empty) return candidate;
  }

  throw new Error("Unable to generate a unique healthcare provider ID");
};

// NOTE on authorization: this project's admin area does not currently have
// a server-verifiable admin session (admin-login/page.jsx checks a
// hardcoded email/password entirely client-side and just sets
// localStorage.isAdmin = "true" — there is no Firebase Auth account or
// token for the admin at all). That means this route cannot cryptographically
// verify "an admin is calling this" any more than the existing
// /api/admin/update-doctor and /api/admin/delete-doctor routes already do
// (neither of those perform any server-side auth check either). This route
// follows that same existing convention rather than inventing a new,
// inconsistent auth mechanism for just one endpoint. See the response to
// the user for this being flagged as a pre-existing architectural gap.
export async function POST(request) {
  try {
    const body = await request.json();
    const { doctorId, decision, reason, isVip, admin } = body;

    if (!doctorId) {
      return NextResponse.json(
        { success: false, error: "Doctor ID is required" },
        { status: 400 },
      );
    }

    if (!["approved", "rejected", "more_info_requested"].includes(decision)) {
      return NextResponse.json(
        { success: false, error: "decision must be 'approved', 'rejected', or 'more_info_requested'" },
        { status: 400 },
      );
    }

    const { db, auth: adminAuthService } = initAdmin();
    const collectionName = isVip ? "vipDoctors" : "doctors";
    const docRef = db.collection(collectionName).doc(doctorId);

    const snapshot = await docRef.get();
    if (!snapshot.exists) {
      return NextResponse.json(
        { success: false, error: "Doctor application not found" },
        { status: 404 },
      );
    }

    const doctorData = snapshot.data();

    // Invalid transition guards — avoid double-approving or re-rejecting an
    // application that's already been decided.
    const currentStatus = doctorData.applicationStatus || "approved"; // grandfathered docs
    if (decision === "approved" && currentStatus === decision) {
      return NextResponse.json(
        {
          success: false,
          error: `This application is already ${decision}.`,
        },
        { status: 409 },
      );
    }

    if (decision === "rejected" && currentStatus === decision) {
      try {
        await adminAuthService.deleteUser(doctorId);
      } catch (authError) {
        if (authError.code !== "auth/user-not-found") {
          console.error("Error removing previously rejected doctor's Firebase Auth account:", authError);
          return NextResponse.json(
            {
              success: false,
              error: "This application is already rejected, but its existing account could not be removed.",
            },
            { status: 500 },
          );
        }
      }

      return NextResponse.json({
        success: true,
        message: "The rejected application's old account was removed. The applicant can register again with the same email.",
      });
    }

    const now = new Date().toISOString();
    const updateData = {
      applicationStatus: decision,
      isVerified: decision === "approved",
      reviewedAt: now,
      reviewedBy: admin?.email || admin?.name || "admin",
      updatedAt: now,
    };

    if (decision === "rejected") {
      updateData.rejectionReason = typeof reason === "string" ? reason.trim() : "";
      updateData.rejectedAt = now;
    } else if (decision === "approved") {
      // Clear any previous rejection reason if an application is later approved.
      updateData.rejectionReason = "";
      updateData.approvedAt = now;
      updateData.healthcareProviderId =
        doctorData.healthcareProviderId ||
        (await generateHealthcareProviderId(db, doctorData.doctorType));
    } else {
      const message = typeof reason === "string" ? reason.trim() : "";
      if (!message) {
        return NextResponse.json(
          { success: false, error: "Questions or comments are required." },
          { status: 400 },
        );
      }
      updateData.applicationReviewMessages = [
        ...(Array.isArray(doctorData.applicationReviewMessages)
          ? doctorData.applicationReviewMessages
          : []),
        {
          message,
          sentAt: now,
          sentBy: admin?.email || admin?.name || "admin",
          sentByName: admin?.name || "",
          recipient: doctorData.email || "",
        },
      ];
    }

    if (decision === "rejected") {
      try {
        await adminAuthService.deleteUser(doctorId);
      } catch (authError) {
        if (authError.code !== "auth/user-not-found") {
          console.error("Error removing rejected doctor's Firebase Auth account:", authError);
          return NextResponse.json(
            {
              success: false,
              error:
                "The application could not be rejected because the existing account could not be removed. Please retry.",
            },
            { status: 500 },
          );
        }
      }
    }

    try {
      await docRef.update(updateData);
    } catch (firestoreError) {
      console.error("Error updating doctor application status:", firestoreError);
      return NextResponse.json(
        { success: false, error: "Failed to update application status" },
        { status: 500 },
      );
    }

    // Send the decision email. A delivery failure should not roll back the
    // status change (the admin's decision is already saved and correct),
    // but it must be reported back honestly rather than silently swallowed.
    let emailResult = { success: false, error: "No email address on file" };
    if (doctorData.email) {
      emailResult =
        decision === "approved"
          ? await sendDoctorApplicationApprovedEmail({
              email: doctorData.email,
              firstName: doctorData.firstName,
              lastName: doctorData.lastName,
            })
          : decision === "rejected"
          ? await sendDoctorApplicationRejectedEmail(
              {
                email: doctorData.email,
                firstName: doctorData.firstName,
                lastName: doctorData.lastName,
              },
              updateData.rejectionReason,
            )
          : await sendDoctorApplicationQuestionsEmail(
              {
                email: doctorData.email,
                firstName: doctorData.firstName,
                lastName: doctorData.lastName,
              },
              reason.trim(),
            );
    }

    if (decision === "approved") {
      const emailStatus = {
        approvalEmailSent: emailResult.success,
        approvalEmailSentAt: emailResult.success ? emailResult.sentAt : null,
        approvalEmailError: emailResult.success ? "" : emailResult.error,
      };

      try {
        await docRef.update(emailStatus);
        Object.assign(updateData, emailStatus);
      } catch (firestoreError) {
        console.error("Error recording approval email status:", firestoreError);
        return NextResponse.json(
          {
            success: true,
            warning: "Application approved, but email delivery status could not be saved.",
            doctor: { id: doctorId, ...doctorData, ...updateData },
            emailSent: emailResult.success,
            emailError: emailResult.success ? null : emailResult.error,
          },
          { status: 200 },
        );
      }
    }

    return NextResponse.json({
      success: true,
      message:
        decision === "more_info_requested"
          ? "Questions sent to applicant."
          : decision === "rejected"
          ? "Application rejected. The applicant can register again with the same email."
          : `Application ${decision}.`,
      doctor: { id: doctorId, ...doctorData, ...updateData },
      emailSent: emailResult.success,
      emailError: emailResult.success ? null : emailResult.error,
    });
  } catch (error) {
    console.error("Error in review-doctor-application API:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to review application" },
      { status: 500 },
    );
  }
}