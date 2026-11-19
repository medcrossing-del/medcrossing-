#!/usr/bin/env node

/**
 * Backfill canonical patient identity fields on doctornoteshistory records.
 *
 * Usage:
 *   node scripts/backfillDoctorNotesHistoryPatientIdentity.js          -> dry run
 *   node scripts/backfillDoctorNotesHistoryPatientIdentity.js --apply  -> apply updates
 */

const fs = require("fs");
const path = require("path");
const admin = require("firebase-admin");

const APPLY_MODE = process.argv.includes("--apply");

function log(message, meta) {
  if (meta !== undefined) {
    console.log(message, meta);
    return;
  }
  console.log(message);
}

function normalize(value) {
  return String(value || "").trim();
}

function normalizeEmail(value) {
  return normalize(value).toLowerCase();
}

function isEmail(value) {
  return normalize(value).includes("@");
}

function isSyntheticPatientId(value) {
  return normalize(value).startsWith("patient_");
}

function isCanonicalUserId(value) {
  const normalized = normalize(value);
  return !!normalized && !isEmail(normalized) && !isSyntheticPatientId(normalized);
}

function firstNonEmpty(...values) {
  for (const value of values) {
    const normalized = normalize(value);
    if (normalized) {
      return normalized;
    }
  }
  return "";
}

function needsBackfill(data) {
  const patientUserId = normalize(data.patientUserId);
  const patientId = normalize(data.patientId);
  const patientEmail = normalizeEmail(data.patientEmail);

  if (!isCanonicalUserId(patientUserId)) return true;
  if (patientId !== patientUserId) return true;
  if (patientEmail && patientEmail !== normalize(data.patientEmail)) return true;

  return false;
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

async function getUserById(firestore, userId, cache) {
  const normalized = normalize(userId);
  if (!isCanonicalUserId(normalized)) {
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

async function getUserByEmail(firestore, email, cache) {
  const normalized = normalizeEmail(email);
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

function buildUpdatePayload(data, userDoc) {
  const candidateUserId = firstNonEmpty(
    data.patientUserId,
    userDoc?.uid,
    userDoc?.id,
    isCanonicalUserId(data.patientId) ? data.patientId : "",
  );

  const canonicalUserId = isCanonicalUserId(candidateUserId) ? candidateUserId : "";
  const canonicalEmail = normalizeEmail(
    firstNonEmpty(data.patientEmail, userDoc?.email, isEmail(data.patientId) ? data.patientId : ""),
  );

  const canonicalPatientId = canonicalUserId || canonicalEmail || normalize(data.patientId);

  if (!canonicalPatientId) {
    return null;
  }

  return {
    patientUserId: canonicalUserId || null,
    patientId: canonicalPatientId,
    patientEmail: canonicalEmail || null,
    patientIdentityBackfilledAt: new Date().toISOString(),
    patientIdentityBackfillVersion: "2026-03-26-doctornoteshistory-v1",
    updatedAt: new Date().toISOString(),
  };
}

async function run() {
  const firestore = await initFirestore();
  const notesSnap = await firestore.collection("doctornoteshistory").get();

  if (notesSnap.empty) {
    log("No doctornoteshistory records found.");
    return;
  }

  const userByIdCache = new Map();
  const userByEmailCache = new Map();

  const updates = [];
  let alreadyCanonical = 0;
  let unresolved = 0;

  for (const noteDoc of notesSnap.docs) {
    const data = noteDoc.data() || {};

    if (!needsBackfill(data)) {
      alreadyCanonical += 1;
      continue;
    }

    const candidateUserId = firstNonEmpty(data.patientUserId, data.patientId);
    const candidateEmail = firstNonEmpty(
      data.patientEmail,
      isEmail(data.patientId) ? data.patientId : "",
    );

    let userDoc = await getUserById(firestore, candidateUserId, userByIdCache);
    if (!userDoc) {
      userDoc = await getUserByEmail(firestore, candidateEmail, userByEmailCache);
    }

    const payload = buildUpdatePayload(data, userDoc);
    if (!payload) {
      unresolved += 1;
      continue;
    }

    updates.push({ id: noteDoc.id, payload });
  }

  log("Backfill summary", {
    totalRecords: notesSnap.size,
    updatesPlanned: updates.length,
    unresolved,
    alreadyCanonical,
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
    const ref = firestore.collection("doctornoteshistory").doc(update.id);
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
