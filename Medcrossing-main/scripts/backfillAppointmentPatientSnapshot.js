#!/usr/bin/env node

/**
 * Backfill missing patient snapshot fields on appointments.
 *
 * Usage:
 *   node scripts/backfillAppointmentPatientSnapshot.js          -> dry run
 *   node scripts/backfillAppointmentPatientSnapshot.js --apply  -> apply updates
 */

const fs = require("fs");
const path = require("path");
const admin = require("firebase-admin");

const APPLY_MODE = process.argv.includes("--apply");

const SNAPSHOT_FIELDS = [
  "patientUserId",
  "patientFirstName",
  "patientLastName",
  "patientEmail",
  "patientPhone",
  "patientGender",
  "patientAge",
  "patientAddress",
  "patientCountryCode",
  "patientUsername",
  "patientEmergencyContact",
  "patientMedicalHistory",
];

const PLACEHOLDER_PHONE_DIGITS = new Set(["1234567890"]);

function log(message, meta) {
  if (meta !== undefined) {
    console.log(message, meta);
    return;
  }

  console.log(message);
}

function isMissing(value) {
  return value === undefined || value === null || value === "";
}

function firstNonEmpty(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && String(value).trim() !== "") {
      return value;
    }
  }

  return null;
}

function digitsOnly(value) {
  return String(value || "").replace(/\D/g, "");
}

function isLikelyPlaceholderPhone(value) {
  const digits = digitsOnly(value);
  return digits ? PLACEHOLDER_PHONE_DIGITS.has(digits) : false;
}

function normalizePhoneToE164(value, countryCode = "+92") {
  const raw = String(value || "").trim();
  if (!raw || isLikelyPlaceholderPhone(raw)) {
    return null;
  }

  const normalizedCountryCodeRaw = String(countryCode || "+92").replace(/[^\d+]/g, "") || "+92";
  const normalizedCountryCode = normalizedCountryCodeRaw.startsWith("+")
    ? normalizedCountryCodeRaw
    : `+${normalizedCountryCodeRaw.replace(/\+/g, "")}`;
  const countryDigits = normalizedCountryCode.replace(/\D/g, "");

  if (raw.startsWith("+")) {
    const e164 = `+${raw.slice(1).replace(/\D/g, "")}`;
    const digitLength = digitsOnly(e164).length;
    return digitLength >= 10 && digitLength <= 15 ? e164 : null;
  }

  if (raw.startsWith("00")) {
    const e164 = `+${raw.slice(2).replace(/\D/g, "")}`;
    const digitLength = digitsOnly(e164).length;
    return digitLength >= 10 && digitLength <= 15 ? e164 : null;
  }

  const digits = digitsOnly(raw);
  if (!digits) {
    return null;
  }

  if (countryDigits === "92") {
    if (digits.startsWith("92") && digits.length >= 11 && digits.length <= 12) {
      return `+${digits}`;
    }

    if (digits.startsWith("0") && digits.length === 11) {
      return `+92${digits.slice(1)}`;
    }

    if (digits.length === 10) {
      return `+92${digits}`;
    }
  }

  const fallback = `${normalizedCountryCode}${digits}`;
  const fallbackLength = digitsOnly(fallback).length;
  return fallbackLength >= 10 && fallbackLength <= 15 ? fallback : null;
}

function hasInvalidPhone(data) {
  const countryCode =
    firstNonEmpty(data.patientCountryCode, data.countryCode, "+92") || "+92";

  const resolved = normalizePhoneToE164(
    firstNonEmpty(data.patientPhone, data.phoneNumber, data.phone),
    countryCode,
  );

  return !resolved;
}

function buildSnapshotFromUser(appointment, userDoc) {
  const firstName = firstNonEmpty(
    appointment.patientFirstName,
    appointment.firstName,
    userDoc.firstName,
    "Patient",
  );

  const lastName = firstNonEmpty(
    appointment.patientLastName,
    appointment.lastName,
    userDoc.lastName,
    "User",
  );

  const patientEmail = firstNonEmpty(
    appointment.patientEmail,
    appointment.email,
    userDoc.email,
    "",
  );

  const resolvedCountryCode =
    firstNonEmpty(
      appointment.patientCountryCode,
      appointment.countryCode,
      userDoc.countryCode,
      "+92",
    ) || "+92";

  const resolvedPhone = normalizePhoneToE164(
    firstNonEmpty(
      appointment.patientPhone,
      appointment.phoneNumber,
      appointment.phone,
      userDoc.phoneNumber,
      userDoc.phone,
      userDoc.mobileNumber,
      userDoc.contactNumber,
    ),
    resolvedCountryCode,
  );

  return {
    patientId:
      firstNonEmpty(appointment.patientId, userDoc.uid, userDoc.id, patientEmail) ||
      `patient_${Date.now()}`,
    patientUserId: firstNonEmpty(appointment.patientUserId, userDoc.uid, userDoc.id),
    patientFirstName: firstName,
    patientLastName: lastName,
    patientName:
      firstNonEmpty(
        appointment.patientName,
        `${firstName} ${lastName}`.trim(),
      ) || "Patient",
    patientEmail,
    patientPhone: resolvedPhone,
    patientGender: firstNonEmpty(appointment.patientGender, appointment.gender, userDoc.gender),
    patientAge:
      firstNonEmpty(appointment.patientAge, appointment.age, userDoc.age) !== null
        ? Number(firstNonEmpty(appointment.patientAge, appointment.age, userDoc.age))
        : null,
    patientAddress: firstNonEmpty(
      appointment.patientAddress,
      appointment.patientLocation,
      appointment.address,
      userDoc.address,
    ),
    patientLocation: firstNonEmpty(
      appointment.patientLocation,
      appointment.patientAddress,
      appointment.address,
      userDoc.address,
    ),
    patientCountryCode: firstNonEmpty(
      appointment.patientCountryCode,
      appointment.countryCode,
      userDoc.countryCode,
    ),
    patientUsername: firstNonEmpty(appointment.patientUsername, appointment.username, userDoc.username),
    patientEmergencyContact: firstNonEmpty(
      appointment.patientEmergencyContact,
      appointment.emergencyContact,
      userDoc.emergencyContact,
    ),
    patientMedicalHistory: Array.isArray(appointment.patientMedicalHistory)
      ? appointment.patientMedicalHistory
      : Array.isArray(appointment.medicalHistory)
        ? appointment.medicalHistory
        : Array.isArray(userDoc.medicalHistory)
          ? userDoc.medicalHistory
          : [],
    firstName,
    lastName,
    email: patientEmail,
    phoneNumber: resolvedPhone,
    gender: firstNonEmpty(appointment.gender, appointment.patientGender, userDoc.gender),
    age:
      firstNonEmpty(appointment.age, appointment.patientAge, userDoc.age) !== null
        ? Number(firstNonEmpty(appointment.age, appointment.patientAge, userDoc.age))
        : null,
    address: firstNonEmpty(appointment.address, appointment.patientAddress, userDoc.address),
    countryCode: firstNonEmpty(appointment.countryCode, appointment.patientCountryCode, userDoc.countryCode),
  };
}

function needsBackfill(data) {
  return SNAPSHOT_FIELDS.some((field) => isMissing(data[field])) || hasInvalidPhone(data);
}

async function initFirestore() {
  if (admin.apps.length > 0) {
    return admin.firestore();
  }

  const serviceAccountPath = path.join(process.cwd(), "service-account-key.json");
  if (!fs.existsSync(serviceAccountPath)) {
    throw new Error("service-account-key.json not found in project root.");
  }

  const serviceAccount = require(serviceAccountPath);
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });

  return admin.firestore();
}

async function getUserByEmail(firestore, email, cache) {
  const normalized = String(email || "").toLowerCase().trim();
  if (!normalized) {
    return null;
  }

  if (cache.has(normalized)) {
    return cache.get(normalized);
  }

  const snap = await firestore
    .collection("users")
    .where("email", "==", normalized)
    .limit(1)
    .get();

  if (snap.empty) {
    cache.set(normalized, null);
    return null;
  }

  const userDoc = snap.docs[0];
  const value = { id: userDoc.id, ...userDoc.data() };
  cache.set(normalized, value);
  return value;
}

async function getUserById(firestore, userId, cache) {
  const normalized = String(userId || "").trim();
  if (!normalized || normalized.includes("@") || normalized.startsWith("patient_")) {
    return null;
  }

  if (cache.has(normalized)) {
    return cache.get(normalized);
  }

  const snap = await firestore.collection("users").doc(normalized).get();
  if (!snap.exists) {
    cache.set(normalized, null);
    return null;
  }

  const value = { id: snap.id, ...snap.data() };
  cache.set(normalized, value);
  return value;
}

async function run() {
  const firestore = await initFirestore();
  const appointmentsSnap = await firestore.collection("appointments").get();

  if (appointmentsSnap.empty) {
    log("No appointments found.");
    return;
  }

  const userByEmailCache = new Map();
  const userByIdCache = new Map();

  const updates = [];
  let skippedNoUser = 0;
  let alreadyComplete = 0;

  for (const appointmentDoc of appointmentsSnap.docs) {
    const data = appointmentDoc.data() || {};

    if (!needsBackfill(data)) {
      alreadyComplete += 1;
      continue;
    }

    const patientKey =
      data.patientUserId ||
      (data.patientId && !String(data.patientId).includes("@") ? data.patientId : null);

    let userDoc = await getUserById(firestore, patientKey, userByIdCache);
    if (!userDoc) {
      userDoc = await getUserByEmail(firestore, data.patientEmail || data.email, userByEmailCache);
    }

    if (!userDoc) {
      skippedNoUser += 1;
      continue;
    }

    const snapshot = buildSnapshotFromUser(data, userDoc);
    const payload = {
      ...snapshot,
      patientSnapshotBackfilledAt: new Date().toISOString(),
      patientSnapshotBackfillVersion: "2026-03-24-phone-e164-v2",
      updatedAt: new Date().toISOString(),
    };

    updates.push({ id: appointmentDoc.id, payload });
  }

  log("Backfill summary", {
    totalAppointments: appointmentsSnap.size,
    updatesPlanned: updates.length,
    skippedNoUser,
    alreadyComplete,
    applyMode: APPLY_MODE,
  });

  if (!APPLY_MODE) {
    log("Dry run complete. Use --apply to write changes.");
    return;
  }

  if (updates.length === 0) {
    log("No updates to apply.");
    return;
  }

  let batch = firestore.batch();
  let count = 0;
  let committed = 0;

  for (const update of updates) {
    const ref = firestore.collection("appointments").doc(update.id);
    batch.set(ref, update.payload, { merge: true });
    count += 1;

    if (count >= 400) {
      await batch.commit();
      committed += count;
      count = 0;
      batch = firestore.batch();
    }
  }

  if (count > 0) {
    await batch.commit();
    committed += count;
  }

  log("Backfill applied successfully", { committed });
}

run().catch((error) => {
  console.error("Backfill failed:", error);
  process.exitCode = 1;
});
