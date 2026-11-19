import { NextResponse } from "next/server";
import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { createRequire } from "module";
import { cookies } from "next/headers";
import {
  ADMIN_SESSION_COOKIE,
  verifyAdminSession,
} from "../../../../lib/server/adminAuth";

const ALLOWED_UPDATE_FIELDS = new Set([
  "firstName",
  "lastName",
  "age",
  "gender",
  "username",
  "email",
  "phoneNumber",
  "doctorType",
  "specialization",
  "medicalCondition",
  "licenseNumber",
  "healthcareProviderId",
  "experience",
  "hospitalAffiliation",
  "consultationFee",
  "bio",
]);

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Initialize Firebase Admin SDK
const require = createRequire(import.meta.url);
const initAdmin = () => {
  if (getApps().length === 0) {
    try {
      // Try to use service account key file
      const serviceAccount = require("../../../../../service-account-key.json");
      initializeApp({
        credential: cert(serviceAccount),
      });
    } catch (error) {
      // Fallback to environment variables
      initializeApp({
        credential: cert({
          projectId: process.env.FIREBASE_PROJECT_ID,
          clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
          privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n"),
        }),
      });
    }
  }
  return {
    auth: getAuth(),
    db: getFirestore(),
  };
};

export async function PUT(request) {
  try {
    const session = verifyAdminSession(
      (await cookies()).get(ADMIN_SESSION_COOKIE)?.value,
    );
    if (!session) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const body = await request.json();
    const { doctorId, isVip, updateData } = body;

    if (!doctorId) {
      return NextResponse.json(
        { success: false, error: "Doctor ID is required" },
        { status: 400 }
      );
    }

    if (!updateData || Object.keys(updateData).length === 0) {
      return NextResponse.json(
        { success: false, error: "Update data is required" },
        { status: 400 }
      );
    }

    const { auth, db } = initAdmin();
    const collectionName = isVip ? "vipDoctors" : "doctors";

    // Prepare update data with timestamp
    const dataToUpdate = Object.fromEntries(
      Object.entries(updateData).filter(([field]) =>
        ALLOWED_UPDATE_FIELDS.has(field)
      )
    );

    if (Object.keys(dataToUpdate).length === 0) {
      return NextResponse.json(
        { success: false, error: "No permitted fields to update" },
        { status: 400 }
      );
    }

    dataToUpdate.updatedAt = new Date().toISOString();

    // Remove sensitive fields that shouldn't be updated directly
    // Update email in Firebase Auth if email is being changed
    if (dataToUpdate.email) {
      try {
        await auth.updateUser(doctorId, {
          email: dataToUpdate.email,
        });
      } catch (authError) {
        console.error("Error updating email in Firebase Auth:", authError);
        // Continue with Firestore update even if Auth update fails
      }
    }

    // Update in Firestore
    try {
      await db.collection(collectionName).doc(doctorId).update(dataToUpdate);
    } catch (firestoreError) {
      console.error("Error updating in Firestore:", firestoreError);
      return NextResponse.json(
        { success: false, error: "Failed to update doctor in database" },
        { status: 500 }
      );
    }

    // Get the updated doctor data
    const updatedDoc = await db.collection(collectionName).doc(doctorId).get();
    const updatedDoctor = updatedDoc.exists
      ? { id: updatedDoc.id, ...updatedDoc.data() }
      : null;

    return NextResponse.json({
      success: true,
      message: "Doctor updated successfully",
      doctor: updatedDoctor
        ? { id: updatedDoctor.id, updatedAt: updatedDoctor.updatedAt }
        : null,
    });
  } catch (error) {
    console.error("Error in update-doctor API:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to update doctor" },
      { status: 500 }
    );
  }
}
