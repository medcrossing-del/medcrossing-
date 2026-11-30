import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getAuth as getAdminAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { createRequire } from "module";
import { sendAdminPatientEmail } from "../../../../lib/nodemailerService";
import {
  ADMIN_SESSION_COOKIE,
  verifyAdminSession,
} from "../../../../lib/server/adminAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const require = createRequire(import.meta.url);

const isAdminAuthenticated = async () => {
  const cookieStore = await cookies();
  return Boolean(
    verifyAdminSession(cookieStore.get(ADMIN_SESSION_COOKIE)?.value),
  );
};

const unauthorizedResponse = () =>
  NextResponse.json(
    { success: false, error: "Unauthorized" },
    { status: 401 },
  );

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

const getPatientNames = (profile, authUser) => {
  const nameParts = String(
    profile?.fullName || profile?.displayName || authUser.displayName || "",
  )
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const firstName = profile?.firstName || nameParts[0] || "";
  const lastName = profile?.lastName || nameParts.slice(1).join(" ");
  return { firstName, lastName };
};

const getPatientName = (profile, authUser) => {
  const { firstName, lastName } = getPatientNames(profile, authUser);
  return `${firstName} ${lastName}`.trim() || "Name unavailable";
};

export async function GET() {
  try {
    if (!(await isAdminAuthenticated())) return unauthorizedResponse();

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
          ...getPatientNames(profile, authUser),
          email: authUser.email,
          phoneNumber:
            profile?.phoneNumber ||
            profile?.fullPhoneNumber ||
            profile?.phone ||
            "",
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
    if (!(await isAdminAuthenticated())) return unauthorizedResponse();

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

export async function PATCH(request) {
  try {
    if (!(await isAdminAuthenticated())) return unauthorizedResponse();

    const body = await request.json();
    const patientId = typeof body.patientId === "string" ? body.patientId.trim() : "";
    const firstName = typeof body.firstName === "string" ? body.firstName.trim() : "";
    const lastName = typeof body.lastName === "string" ? body.lastName.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const phoneNumber =
      typeof body.phoneNumber === "string" ? body.phoneNumber.trim() : "";

    if (
      !patientId ||
      !firstName ||
      !lastName ||
      firstName.length > 100 ||
      lastName.length > 100 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      email.length > 254
    ) {
      return NextResponse.json(
        { success: false, error: "Enter a valid patient name and email address." },
        { status: 400 },
      );
    }

    const phoneDigits = phoneNumber.replace(/\D/g, "");
    if (
      phoneNumber.length > 30 ||
      (phoneNumber &&
        (!/^\+?[\d\s().-]+$/.test(phoneNumber) ||
          phoneDigits.length < 7 ||
          phoneDigits.length > 15))
    ) {
      return NextResponse.json(
        { success: false, error: "Enter a valid phone number." },
        { status: 400 },
      );
    }

    const { auth, db } = getAdminServices();
    const profileRef = db.collection("users").doc(patientId);
    const [authUser, profileSnapshot] = await Promise.all([
      auth.getUser(patientId),
      profileRef.get(),
    ]);
    const profile = profileSnapshot.exists ? profileSnapshot.data() : null;

    if (profile?.userType !== "patient") {
      return NextResponse.json(
        { success: false, error: "The selected account is not a valid patient." },
        { status: 404 },
      );
    }

    const emailChanged = email !== authUser.email?.trim().toLowerCase();
    const fullName = `${firstName} ${lastName}`.trim();
    const profileUpdates = {
      firstName,
      lastName,
      email,
      phoneNumber,
      updatedAt: new Date().toISOString(),
    };

    if ("phone" in profile) profileUpdates.phone = phoneNumber;
    if ("fullPhoneNumber" in profile) {
      profileUpdates.fullPhoneNumber = phoneNumber;
    }
    if ("fullName" in profile) profileUpdates.fullName = fullName;
    if ("displayName" in profile) profileUpdates.displayName = fullName;
    if (emailChanged) profileUpdates.emailVerified = false;

    if (emailChanged) {
      await auth.updateUser(patientId, {
        email,
        emailVerified: false,
      });
    }

    try {
      await profileRef.update(profileUpdates);
    } catch (error) {
      if (emailChanged && authUser.email) {
        try {
          await auth.updateUser(patientId, {
            email: authUser.email,
            emailVerified: authUser.emailVerified,
          });
        } catch (rollbackError) {
          console.error("Could not roll back patient email after profile update failed:", rollbackError);
        }
      }
      throw error;
    }

    const updatedPatient = {
      id: patientId,
      name: fullName,
      firstName,
      lastName,
      email,
      phoneNumber,
      emailVerified: emailChanged ? false : authUser.emailVerified,
      createdAt: profile.createdAt || authUser.metadata.creationTime || null,
    };

    return NextResponse.json({ success: true, patient: updatedPatient });
  } catch (error) {
    if (error.code === "auth/email-already-exists") {
      return NextResponse.json(
        { success: false, error: "That email address is already in use." },
        { status: 409 },
      );
    }
    console.error("Error updating patient registration:", error);
    return NextResponse.json(
      { success: false, error: "Unable to update patient registration." },
      { status: 500 },
    );
  }
}

export async function DELETE(request) {
  try {
    if (!(await isAdminAuthenticated())) return unauthorizedResponse();

    const body = await request.json();
    const patientId = typeof body.patientId === "string" ? body.patientId.trim() : "";
    if (!patientId) {
      return NextResponse.json(
        { success: false, error: "Patient ID is required." },
        { status: 400 },
      );
    }

    const { auth, db } = getAdminServices();
    const profileRef = db.collection("users").doc(patientId);
    const [authUser, profileSnapshot] = await Promise.all([
      auth.getUser(patientId),
      profileRef.get(),
    ]);
    const profile = profileSnapshot.exists ? profileSnapshot.data() : null;

    if (profile?.userType !== "patient") {
      return NextResponse.json(
        { success: false, error: "The selected account is not a valid patient." },
        { status: 404 },
      );
    }

    await profileRef.delete();
    try {
      await auth.deleteUser(patientId);
    } catch (error) {
      if (error.code !== "auth/user-not-found") {
        try {
          await profileRef.set(profile);
        } catch (rollbackError) {
          console.error("Could not restore patient profile after account deletion failed:", rollbackError);
        }
        throw error;
      }
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    if (error.code === "auth/user-not-found") {
      return NextResponse.json(
        { success: false, error: "The selected patient account was not found." },
        { status: 404 },
      );
    }
    console.error("Error deleting patient registration:", error);
    return NextResponse.json(
      { success: false, error: "Unable to delete patient registration." },
      { status: 500 },
    );
  }
}
