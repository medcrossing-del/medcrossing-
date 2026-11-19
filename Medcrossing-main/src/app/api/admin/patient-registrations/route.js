import { NextResponse } from "next/server";
import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getAuth as getAdminAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { createRequire } from "module";
import { sendAdminPatientEmail } from "../../../../lib/nodemailerService";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const require = createRequire(import.meta.url);

const getAdminServices = () => {
  if (getApps().length === 0) {
    try {
      const serviceAccount = require("../../../../../service-account-key.json");
      initializeApp({ credential: cert(serviceAccount) });
    } catch {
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
    auth: getAdminAuth(),
    db: getFirestore(),
  };
};

const getPatientName = (profile, authUser) => {
  const profileName = `${profile?.firstName || ""} ${profile?.lastName || ""}`.trim();
  return (
    profileName ||
    profile?.fullName ||
    profile?.displayName ||
    authUser.displayName ||
    "Name unavailable"
  );
};

export async function GET() {
  try {
    const { auth, db } = getAdminServices();
    const patients = [];
    let pageToken;

    do {
      const result = await auth.listUsers(1000, pageToken);
      const profileRefs = result.users.map((user) => db.collection("users").doc(user.uid));
      const profiles = profileRefs.length ? await db.getAll(...profileRefs) : [];

      result.users.forEach((authUser, index) => {
        const profile = profiles[index]?.exists ? profiles[index].data() : null;
        if (profile?.userType !== "patient") return;
        if (!authUser.email) return;

        patients.push({
          id: authUser.uid,
          name: getPatientName(profile, authUser),
          email: authUser.email,
          emailVerified:
            typeof profile?.emailVerified === "boolean"
              ? profile.emailVerified
              : authUser.emailVerified,
          createdAt: profile?.createdAt || authUser.metadata.creationTime || null,
        });
      });

      pageToken = result.pageToken;
    } while (pageToken);

    patients.sort((a, b) => a.name.localeCompare(b.name));
    return NextResponse.json({
      success: true,
      patients,
      emailConfigured: Boolean(
        process.env.GMAIL_SMTP_USER && process.env.GMAIL_SMTP_APP_PASSWORD,
      ),
    });
  } catch (error) {
    console.error("Error loading patient registrations:", error);
    return NextResponse.json(
      { success: false, error: "Unable to load patient registrations." },
      { status: 500 },
    );
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const { patientId, subject, message } = body;

    if (!patientId || !subject?.trim() || !message?.trim()) {
      return NextResponse.json(
        { success: false, error: "Patient, subject, and message are required." },
        { status: 400 },
      );
    }

    const { auth, db } = getAdminServices();
    const authUser = await auth.getUser(patientId);
    const profileSnapshot = await db.collection("users").doc(patientId).get();
    const profile = profileSnapshot.exists ? profileSnapshot.data() : null;

    if (profile?.userType !== "patient" || !authUser.email) {
      return NextResponse.json(
        { success: false, error: "The selected account is not a valid patient." },
        { status: 400 },
      );
    }

    if (!process.env.GMAIL_SMTP_USER || !process.env.GMAIL_SMTP_APP_PASSWORD) {
      return NextResponse.json(
        {
          success: false,
          code: "SMTP_NOT_CONFIGURED",
          error: "Email delivery requires SMTP configuration.",
        },
        { status: 503 },
      );
    }

    const result = await sendAdminPatientEmail({
      patient: {
        name: getPatientName(profile, authUser),
        email: authUser.email,
      },
      subject: subject.trim(),
      message: message.trim(),
    });

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.error || "Email could not be sent." },
        { status: 502 },
      );
    }

    return NextResponse.json({ success: true, messageId: result.messageId });
  } catch (error) {
    console.error("Error sending admin patient email:", error);
    return NextResponse.json(
      { success: false, error: "Unable to send email. Please try again." },
      { status: 500 },
    );
  }
}
