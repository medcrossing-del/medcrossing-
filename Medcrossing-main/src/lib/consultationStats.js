// Shared, dependency-free helpers for the admin Consultations tab.
// Counts are always derived from the consultation records themselves, so the
// summary card, the per-doctor table and the details view can never disagree.
//
// A consultation is "successful" when its payment succeeded. Every record then
// falls into exactly one bucket, so successful + pending + cancelled = total:
//   cancelled  - the appointment was cancelled
//   successful - not cancelled, and the payment succeeded
//   pending    - not cancelled, and the payment has not succeeded

export const CONSULTATION_BUCKET = {
  SUCCESSFUL: "successful",
  PENDING: "pending",
  CANCELLED: "cancelled",
};

export const CONSULTATION_BUCKET_LABELS = {
  [CONSULTATION_BUCKET.SUCCESSFUL]: "Successful",
  [CONSULTATION_BUCKET.PENDING]: "Pending",
  [CONSULTATION_BUCKET.CANCELLED]: "Cancelled",
};

const CANCELLED_STATUSES = new Set(["cancelled", "canceled"]);

export const getConsultationBucket = (record) => {
  const status = String(record?.status || "").trim().toLowerCase();
  if (CANCELLED_STATUSES.has(status)) return CONSULTATION_BUCKET.CANCELLED;
  return record?.paymentSuccessful
    ? CONSULTATION_BUCKET.SUCCESSFUL
    : CONSULTATION_BUCKET.PENDING;
};

// What happened to the meeting itself, shown next to the payment-based status.
const MISSED_STATUSES = new Set([
  "expired",
  "doctor_no_show",
  "patient_no_show",
  "no_show",
  "no-show",
]);
const UPCOMING_STATUSES = new Set([
  "pending",
  "confirmed",
  "scheduled",
  "rescheduled",
  "in-progress",
  "in_progress",
]);

export const getMeetingOutcomeLabel = (rawStatus) => {
  const status = String(rawStatus || "pending").trim().toLowerCase();
  if (status === "completed") return "Meeting completed";
  if (CANCELLED_STATUSES.has(status)) return "Cancelled";
  if (MISSED_STATUSES.has(status)) {
    return status === "doctor_no_show" ? "Doctor did not join" : "Not attended / expired";
  }
  if (UPCOMING_STATUSES.has(status)) return "Upcoming";
  return status.replace(/_/g, " ");
};

export const summarizeConsultations = (records = []) => {
  const summary = { total: 0, successful: 0, pending: 0, cancelled: 0 };
  records.forEach((record) => {
    summary.total += 1;
    summary[getConsultationBucket(record)] += 1;
  });
  return summary;
};

// Optional YYYY-MM-DD bounds; the record's own `dateKey` is compared as text.
export const filterByDateRange = (records, from, to) =>
  records.filter((record) => {
    if (!from && !to) return true;
    if (!record.dateKey) return false;
    if (from && record.dateKey < from) return false;
    if (to && record.dateKey > to) return false;
    return true;
  });

export const groupConsultationsByDoctor = (records = []) => {
  const byDoctor = new Map();
  records.forEach((record) => {
    const list = byDoctor.get(record.doctorKey);
    if (list) list.push(record);
    else byDoctor.set(record.doctorKey, [record]);
  });
  return byDoctor;
};
