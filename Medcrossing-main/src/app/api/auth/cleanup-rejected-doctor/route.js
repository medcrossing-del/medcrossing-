import { NextResponse } from "next/server";
import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { createRequire } from "module";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const require = createRequire(import.meta.url);
let initialized = false;
let adminDb = null;
let adminAuth = null;

const initAdmin = () => {
  if (!initialized) {
    if (getApps().length === 0) {
      try {
        const serviceAccount = require("../../../../../service-account-key.json");
        initializeApp({ credential: cert(serviceAccount) });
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
    adminAuth = getAuth();
    initialized = true;
  }

  return { db: adminDb, auth: adminAuth };
};

export async function POST(request) {
  try {
    const body = await request.json();
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";

    if (!email) {
      return NextResponse.json({ success: false, cleanedUp: false }, { status: 400 });
    }

    const { db, auth } = initAdmin();
    const snapshot = await db
      .collection("doctors")
      .where("email", "==", email)
      .limit(10)
      .get();

    const rejectedDoctor = snapshot.docs.find((doctor) => {
      const data = doctor.data();
      return data.applicationStatus === "rejected";
    });

    if (!rejectedDoctor) {
      return NextResponse.json({ success: true, cleanedUp: false });
    }

    try {
      await auth.deleteUser(rejectedDoctor.id);
    } catch (error) {
      if (error.code !== "auth/user-not-found") {
        console.error("Error removing rejected doctor's Firebase Auth account:", error);
        return NextResponse.json(
          { success: false, cleanedUp: false },
          { status: 500 },
        );
      }
    }

    return NextResponse.json({ success: true, cleanedUp: true });
  } catch (error) {
    console.error("Error cleaning up rejected doctor account:", error);
    return NextResponse.json(
      { success: false, cleanedUp: false },
      { status: 500 },
    );
  }
}
