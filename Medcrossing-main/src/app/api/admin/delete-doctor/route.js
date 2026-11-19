import { NextResponse } from "next/server";
import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { createRequire } from "module";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Initialize Firebase Admin SDK
const require = createRequire(import.meta.url);
let adminInitialized = false;
let adminAuth = null;
let adminDb = null;

const initAdmin = () => {
  if (!adminInitialized) {
    try {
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
      adminAuth = getAuth();
      adminDb = getFirestore();
      adminInitialized = true;
    } catch (error) {
      console.error("Error initializing Firebase Admin:", error);
      throw error;
    }
  }
  return {
    auth: adminAuth,
    db: adminDb,
  };
};

// Handle DELETE request
export async function DELETE(request) {
  return handleDeleteDoctor(request, "query");
}

// Handle POST request (alternative method)
export async function POST(request) {
  return handleDeleteDoctor(request, "body");
}

async function handleDeleteDoctor(request, method) {
  try {
    let doctorId, isVip;

    if (method === "query") {
      const { searchParams } = new URL(request.url);
      doctorId = searchParams.get("doctorId");
      isVip = searchParams.get("isVip") === "true";
    } else {
      const body = await request.json();
      doctorId = body.doctorId;
      isVip = body.isVip === true;
    }

    if (!doctorId) {
      return NextResponse.json(
        { success: false, error: "Doctor ID is required" },
        { status: 400 }
      );
    }

    const { auth, db } = initAdmin();

    // Delete from Firebase Authentication
    try {
      await auth.deleteUser(doctorId);
    } catch (authError) {
      // If user doesn't exist in auth, continue with Firestore deletion
      if (authError.code !== "auth/user-not-found") {
        console.error("Error deleting from Firebase Auth:", authError);
      }
    }

    // Delete from Firestore
    const collectionName = isVip ? "vipDoctors" : "doctors";
    
    try {
      await db.collection(collectionName).doc(doctorId).delete();
    } catch (firestoreError) {
      console.error("Error deleting from Firestore:", firestoreError);
      return NextResponse.json(
        { success: false, error: "Failed to delete doctor from database" },
        { status: 500 }
      );
    }

    // Also delete any related data (appointments, consultations, etc.)
    try {
      // Delete doctor's appointments
      const appointmentsSnapshot = await db
        .collection("appointments")
        .where("doctorId", "==", doctorId)
        .get();

      const batch = db.batch();
      appointmentsSnapshot.docs.forEach((doc) => {
        batch.delete(doc.ref);
      });

      // Delete doctor's consultation requests
      const consultationsSnapshot = await db
        .collection("consultationRequests")
        .where("doctorId", "==", doctorId)
        .get();

      consultationsSnapshot.docs.forEach((doc) => {
        batch.delete(doc.ref);
      });

      // Delete doctor's notifications
      const notificationsSnapshot = await db
        .collection("doctorNotifications")
        .where("doctorId", "==", doctorId)
        .get();

      notificationsSnapshot.docs.forEach((doc) => {
        batch.delete(doc.ref);
      });

      await batch.commit();
    } catch (relatedDataError) {
      console.error("Error deleting related data:", relatedDataError);
      // Continue even if related data deletion fails
    }

    return NextResponse.json({
      success: true,
      message: "Doctor deleted successfully from authentication and database",
    });
  } catch (error) {
    console.error("Error in delete-doctor API:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to delete doctor" },
      { status: 500 }
    );
  }
}
