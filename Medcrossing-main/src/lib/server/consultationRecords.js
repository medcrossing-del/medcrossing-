import moment from "moment-timezone";
import {
  resolveMeetingWindow,
  resolveTerminalMeetingOutcome,
} from "./meetingSecurity";

// Consultations are the booked video appointments stored in the existing
// `appointments` collection. This module only reads and normalises them; it
// never writes, and it never turns a request into a completed consultation.

const FALLBACK_TIMEZONE = "Asia/Karachi";

// Statuses that are only ever "open" until the meeting window has passed.
const OPEN_STATUSES = new Set([
  "confirmed",
  "scheduled",
  "rescheduled",
  "in-progress",
  "in_progress",
]);

const text = (value) => String(value ?? "").trim();

// Payment states written by the app's Stripe, PayFast and JazzCash flows.
const SUCCESSFUL_PAYMENT_STATUSES = new Set(["succeeded", "success", "paid", "completed"]);

export const isPaymentSuccessful = (data) =>
  SUCCESSFUL_PAYMENT_STATUSES.has(text(data.paymentStatus).toLowerCase());

const getPatientName = (data) => {
  const joined = `${text(data.patientFirstName)} ${text(data.patientLastName)}`.trim();
  const fallback = `${text(data.firstName)} ${text(data.lastName)}`.trim();
  return text(data.patientName) || joined || fallback || "Unknown patient";
};

const getDoctorDisplayName = (doctor = {}) => {
  const first = text(doctor.firstName).replace(/^dr\.?\s+/i, "");
  const last = text(doctor.lastName);
  return (
    `${first} ${last}`.trim() ||
    text(doctor.fullName) ||
    text(doctor.displayName) ||
    text(doctor.name)
  );
};

const getConsultationType = (data) => {
  const raw = text(data.appointmentType).toLowerCase();
  if (data.isVipAppointment === true || raw.includes("vip")) {
    return "VIP Video Consultation";
  }
  if (!raw || raw === "consultation" || raw === "online") {
    return "Online Video Consultation";
  }
  return raw.charAt(0).toUpperCase() + raw.slice(1);
};

// Status as it should be reported *now*. Terminal states are normally written
// lazily when someone opens the meeting, so an old "confirmed" appointment is
// resolved with the same join-based rules the meeting flow itself uses.
export const resolveEffectiveStatus = (data, now = new Date()) => {
  const raw = text(data.status).toLowerCase() || "pending";
  if (!OPEN_STATUSES.has(raw)) return raw;

  const window = resolveMeetingWindow(data);
  if (window && now > window.meetingEnd) {
    return resolveTerminalMeetingOutcome(data).terminalStatus;
  }
  return raw;
};

// When two documents carry the same payment, keep the more final one; a
// successful payment always outranks an unpaid duplicate.
const STATUS_RANK = { completed: 4, doctor_no_show: 3, expired: 3, cancelled: 2 };
const rankOf = (record) => (record.paymentSuccessful ? 10 : 0) + (STATUS_RANK[record.status] || 1);

// One payment (or one appointment id) is one consultation, however many
// documents ended up carrying it.
const getIdentityKey = (doc, data, doctorKey) => {
  const payment = text(data.paymentIntentId) || text(data.paymentId);
  if (payment) return `${doctorKey}|pay:${payment}`;
  return `doc:${doc.id}`;
};

export const buildConsultationOverview = ({ appointments, doctors, now = new Date() }) => {
  const doctorsByKey = new Map();
  const doctorKeyByEmail = new Map();

  doctors.forEach((doctor) => {
    doctorsByKey.set(doctor.id, {
      key: doctor.id,
      name: getDoctorDisplayName(doctor.data) || "Unnamed doctor",
      specialization: text(doctor.data.specialization || doctor.data.specialty),
      isVip: Boolean(doctor.isVip),
    });
    const email = text(doctor.data.email).toLowerCase();
    if (email) doctorKeyByEmail.set(email, doctor.id);
  });

  const unique = new Map();
  let duplicatesIgnored = 0;

  appointments.forEach((appointment) => {
    const data = appointment.data;
    let doctorKey = text(data.doctorId);
    if (!doctorKey || !doctorsByKey.has(doctorKey)) {
      doctorKey = doctorKeyByEmail.get(text(data.doctorEmail).toLowerCase()) || doctorKey;
    }
    if (!doctorKey) doctorKey = `unlinked:${text(data.doctorEmail).toLowerCase() || text(data.doctorName)}`;

    if (!doctorsByKey.has(doctorKey)) {
      doctorsByKey.set(doctorKey, {
        key: doctorKey,
        name: text(data.doctorName).replace(/^dr\.?\s+/i, "") || "Unknown doctor",
        specialization: "",
        isVip: false,
        notListed: true,
      });
    }

    const window = resolveMeetingWindow(data);
    const timezone = text(data.originalTimezone) || text(data.timezone) || FALLBACK_TIMEZONE;
    const startMoment = window ? moment(window.meetingStart).tz(timezone) : null;

    const record = {
      id: appointment.id,
      doctorKey,
      patientName: getPatientName(data),
      date: text(data.appointmentDate),
      time: text(data.appointmentTime),
      dateKey: startMoment ? startMoment.format("YYYY-MM-DD") : "",
      startsAt: window ? window.meetingStart.toISOString() : "",
      type: getConsultationType(data),
      status: resolveEffectiveStatus(data, now),
      paymentSuccessful: isPaymentSuccessful(data),
    };

    const identity = getIdentityKey(appointment, data, doctorKey);
    const existing = unique.get(identity);
    if (!existing) {
      unique.set(identity, record);
    } else {
      duplicatesIgnored += 1;
      if (rankOf(record) > rankOf(existing)) unique.set(identity, record);
    }
  });

  const consultations = [...unique.values()].sort((a, b) =>
    (b.startsAt || "").localeCompare(a.startsAt || ""),
  );

  const usedKeys = new Set(consultations.map((record) => record.doctorKey));
  const doctorList = [...doctorsByKey.values()]
    .filter((doctor) => !doctor.notListed || usedKeys.has(doctor.key))
    .sort((a, b) => a.name.localeCompare(b.name));

  return { doctors: doctorList, consultations, duplicatesIgnored };
};
