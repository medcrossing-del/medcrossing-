#!/usr/bin/env node

/**
 * One-time appointment deduplication utility.
 *
 * Usage:
 *   node scripts/dedupeAppointments.js          -> dry run (no writes)
 *   node scripts/dedupeAppointments.js --apply  -> apply updates/deletes
 */

const fs = require("fs");
const path = require("path");
const admin = require("firebase-admin");

const APPLY_MODE = process.argv.includes("--apply");

function log(level, message, meta) {
  const prefix = `[${level}]`;
  if (meta !== undefined) {
    console.log(prefix, message, meta);
  } else {
    console.log(prefix, message);
  }
}

function toMillis(value) {
  if (!value) return 0;

  if (typeof value === "string") {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? 0 : parsed;
  }

  if (typeof value === "number") {
    return value;
  }

  if (typeof value === "object") {
    if (typeof value.toMillis === "function") {
      return value.toMillis();
    }

    if (typeof value.seconds === "number") {
      const nanos = typeof value.nanoseconds === "number" ? value.nanoseconds : 0;
      return value.seconds * 1000 + Math.floor(nanos / 1e6);
    }
  }

  return 0;
}

function buildKey(docData, docId) {
  const paymentIntentId = (docData.paymentIntentId || "").trim();
  const paymentId = (docData.paymentId || "").trim();
  const transactionId = (docData.transactionId || "").trim();

  if (paymentIntentId) return `paymentIntent:${paymentIntentId}`;
  if (paymentId) return `paymentId:${paymentId}`;
  if (transactionId) return `transaction:${transactionId}`;

  const doctorId = (docData.doctorId || "").trim();
  const patientId = (docData.patientId || docData.patientEmail || "").trim();
  const appointmentDate = (docData.appointmentDate || "").trim();
  const appointmentTime = (docData.appointmentTime || "").trim();

  if (doctorId && patientId && appointmentDate && appointmentTime) {
    return `slot:${doctorId}|${patientId}|${appointmentDate}|${appointmentTime}`;
  }

  return `fallback:${docData.appointmentId || docId}`;
}

function scoreAppointment(docData) {
  const paymentStatus = String(docData.paymentStatus || "").toLowerCase();
  const status = String(docData.status || "").toLowerCase();

  const paidScore = paymentStatus === "paid" || paymentStatus === "succeeded" ? 2 : 0;
  const confirmedScore = status === "confirmed" ? 1 : 0;
  const updatedScore = toMillis(docData.updatedAt);
  const createdScore = toMillis(docData.createdAt);

  return {
    paidScore,
    confirmedScore,
    updatedScore,
    createdScore,
  };
}

function pickCanonical(docs) {
  const sorted = [...docs].sort((a, b) => {
    const scoreA = scoreAppointment(a.data);
    const scoreB = scoreAppointment(b.data);

    if (scoreA.paidScore !== scoreB.paidScore) return scoreB.paidScore - scoreA.paidScore;
    if (scoreA.confirmedScore !== scoreB.confirmedScore) return scoreB.confirmedScore - scoreA.confirmedScore;
    if (scoreA.updatedScore !== scoreB.updatedScore) return scoreB.updatedScore - scoreA.updatedScore;
    return scoreB.createdScore - scoreA.createdScore;
  });

  return sorted[0];
}

function mergeMissingFields(canonicalData, duplicateData) {
  const merged = { ...canonicalData };
  let changed = false;

  for (const [key, value] of Object.entries(duplicateData)) {
    const current = merged[key];
    const currentMissing =
      current === undefined ||
      current === null ||
      current === "" ||
      (typeof current === "object" && !Array.isArray(current) && Object.keys(current).length === 0);

    if (currentMissing && value !== undefined && value !== null && value !== "") {
      merged[key] = value;
      changed = true;
    }
  }

  return { merged, changed };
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

async function run() {
  log("INFO", "Starting appointment dedupe run", { applyMode: APPLY_MODE });

  const firestore = await initFirestore();
  const snapshot = await firestore.collection("appointments").get();

  if (snapshot.empty) {
    log("INFO", "No appointments found.");
    return;
  }

  const grouped = new Map();

  snapshot.forEach((docSnap) => {
    const data = docSnap.data() || {};
    const key = buildKey(data, docSnap.id);

    if (!grouped.has(key)) {
      grouped.set(key, []);
    }

    grouped.get(key).push({ id: docSnap.id, data });
  });

  let duplicateGroups = 0;
  let duplicateDocs = 0;
  let updatesPlanned = 0;
  const operations = [];

  for (const [groupKey, docs] of grouped.entries()) {
    if (docs.length <= 1) continue;

    duplicateGroups += 1;
    duplicateDocs += docs.length - 1;

    const canonical = pickCanonical(docs);
    let canonicalData = canonical.data;

    const duplicates = docs.filter((item) => item.id !== canonical.id);

    for (const duplicate of duplicates) {
      const mergeResult = mergeMissingFields(canonicalData, duplicate.data);
      if (mergeResult.changed) {
        canonicalData = mergeResult.merged;
      }
    }

    const updatePayload = {
      ...canonicalData,
      dedupeProcessedAt: new Date().toISOString(),
      dedupeVersion: "2026-03-24",
    };

    updatesPlanned += 1;

    operations.push({
      type: "update",
      id: canonical.id,
      payload: updatePayload,
      groupKey,
    });

    for (const duplicate of duplicates) {
      operations.push({
        type: "delete",
        id: duplicate.id,
        groupKey,
      });
    }
  }

  log("INFO", "Dedupe summary", {
    totalAppointments: snapshot.size,
    totalGroups: grouped.size,
    duplicateGroups,
    duplicateDocs,
    canonicalUpdatesPlanned: updatesPlanned,
    applyMode: APPLY_MODE,
  });

  if (!APPLY_MODE) {
    log("INFO", "Dry run complete. Re-run with --apply to execute changes.");
    return;
  }

  if (operations.length === 0) {
    log("INFO", "No duplicate operations to apply.");
    return;
  }

  let batch = firestore.batch();
  let batchCount = 0;
  let committed = 0;

  for (const operation of operations) {
    const ref = firestore.collection("appointments").doc(operation.id);

    if (operation.type === "update") {
      batch.set(ref, operation.payload, { merge: true });
    } else if (operation.type === "delete") {
      batch.delete(ref);
    }

    batchCount += 1;

    if (batchCount >= 400) {
      await batch.commit();
      committed += batchCount;
      batch = firestore.batch();
      batchCount = 0;
    }
  }

  if (batchCount > 0) {
    await batch.commit();
    committed += batchCount;
  }

  log("INFO", "Apply run completed", {
    operationsCommitted: committed,
    duplicateGroups,
    duplicateDocsRemoved: duplicateDocs,
  });
}

run().catch((error) => {
  log("ERROR", "Dedupe run failed", {
    message: error.message,
    stack: error.stack,
  });
  process.exitCode = 1;
});
