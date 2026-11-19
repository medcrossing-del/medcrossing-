import crypto from "crypto";
import jwt from "jsonwebtoken";
import moment from "moment-timezone";

export const DEFAULT_MEETING_DURATION_MINUTES = 15;
export const PATIENT_EARLY_JOIN_MINUTES = 5;
export const DOCTOR_EARLY_JOIN_MINUTES = 5;
export const ENDING_WARNING_SECONDS = 180;

const normalizeString = (value) => String(value || "").trim();

export const parseDurationMinutes = (durationValue) => {
  if (typeof durationValue === "number" && durationValue > 0) {
    return durationValue;
  }

  const raw = normalizeString(durationValue);
  const parsed = parseInt(raw.replace(/[^\d]/g, ""), 10);
  return Number.isFinite(parsed) && parsed > 0
    ? parsed
    : DEFAULT_MEETING_DURATION_MINUTES;
};

const FALLBACK_MEETING_TIMEZONE = "Asia/Karachi";

const parseAppointmentDateTime = (
  appointmentDate,
  appointmentTime,
  timezone = FALLBACK_MEETING_TIMEZONE,
) => {
  const datePart = normalizeString(appointmentDate);
  const timePart = normalizeString(appointmentTime).toUpperCase();
  const timezonePart = normalizeString(timezone) || FALLBACK_MEETING_TIMEZONE;

  if (!datePart || !timePart) {
    return null;
  }

  const parseCandidates = [
    "YYYY-MM-DD h:mm A",
    "YYYY-MM-DD hh:mm A",
    "MMM D, YYYY h:mm A",
    "MMM DD, YYYY h:mm A",
    "MMMM D, YYYY h:mm A",
    "M/D/YYYY h:mm A",
    "MM/DD/YYYY h:mm A",
    "D/M/YYYY h:mm A",
    "DD/MM/YYYY h:mm A",
    "YYYY-MM-DD H:mm",
    "YYYY-MM-DD HH:mm",
  ];

  const parsedMoment = moment.tz(
    `${datePart} ${timePart}`,
    parseCandidates,
    true,
    timezonePart,
  );

  if (parsedMoment.isValid()) {
    return parsedMoment.toDate();
  }

  const fallbackMoment = moment.tz(`${datePart} ${timePart}`, timezonePart);
  if (fallbackMoment.isValid()) {
    return fallbackMoment.toDate();
  }

  return null;
};

export const resolveMeetingWindow = (appointmentData) => {
  const utcStart = normalizeString(appointmentData?.appointmentDateTimeUTC);
  const utcDate = normalizeString(appointmentData?.appointmentDateUTC);
  const utcTime = normalizeString(appointmentData?.appointmentTimeUTC);

  let meetingStart = utcStart ? new Date(utcStart) : null;

  if ((!meetingStart || Number.isNaN(meetingStart.getTime())) && utcDate && utcTime) {
    const normalizedUtcTime = utcTime.length === 5 ? `${utcTime}:00` : utcTime;
    meetingStart = new Date(`${utcDate}T${normalizedUtcTime}Z`);
  }

  if (!meetingStart || Number.isNaN(meetingStart.getTime())) {
    const fallbackTimezone =
      normalizeString(appointmentData?.originalTimezone) ||
      FALLBACK_MEETING_TIMEZONE;

    meetingStart = parseAppointmentDateTime(
      appointmentData?.appointmentDate,
      appointmentData?.appointmentTime,
      fallbackTimezone,
    );
  }

  if (!meetingStart || Number.isNaN(meetingStart.getTime())) {
    return null;
  }

  const durationMinutes = parseDurationMinutes(appointmentData?.duration);
  const meetingEnd = new Date(meetingStart.getTime() + durationMinutes * 60 * 1000);

  return {
    meetingStart,
    meetingEnd,
    durationMinutes,
  };
};

export const buildSecureMeetUrl = ({ meetUrl, appointmentId, actorEmail, actorType }) => {
  const trimmedUrl = normalizeString(meetUrl);
  if (!trimmedUrl) return "";

  const signingSecret =
    process.env.MEETING_ACCESS_SECRET ||
    process.env.JWT_SECRET ||
    process.env.FIREBASE_PRIVATE_KEY ||
    crypto.createHash("sha256").update(process.env.FIREBASE_PROJECT_ID || "medcrossing").digest("hex");

  const token = jwt.sign(
    {
      appointmentId,
      actorEmail,
      actorType,
      access: "meeting",
    },
    signingSecret,
    { expiresIn: "2h" },
  );

  const url = new URL(trimmedUrl);
  url.searchParams.set("mt", token);
  url.searchParams.set("aid", appointmentId);
  return url.toString();
};

export const isActorAllowed = ({ appointmentData, actorEmail, actorType }) => {
  const normalizedActorEmail = normalizeString(actorEmail).toLowerCase();
  const normalizedDoctorEmail = normalizeString(appointmentData?.doctorEmail).toLowerCase();
  const normalizedPatientEmail = normalizeString(appointmentData?.patientEmail).toLowerCase();

  if (!normalizedActorEmail) {
    return { allowed: false, reason: "Missing actor email" };
  }

  if (actorType === "doctor" && normalizedActorEmail !== normalizedDoctorEmail) {
    return { allowed: false, reason: "Only booked doctor can start this meeting" };
  }

  if (actorType === "patient" && normalizedActorEmail !== normalizedPatientEmail) {
    return { allowed: false, reason: "Only booked patient can join this meeting" };
  }

  if (
    normalizedActorEmail !== normalizedDoctorEmail &&
    normalizedActorEmail !== normalizedPatientEmail
  ) {
    return { allowed: false, reason: "Unauthorized participant" };
  }

  return { allowed: true };
};

export const hasDoctorJoinedMeeting = (appointmentData) =>
  Boolean(normalizeString(appointmentData?.doctorJoinedAt));

export const hasPatientJoinedMeeting = (appointmentData) =>
  Boolean(normalizeString(appointmentData?.patientJoinedAt));

export const hasAnyMeetingParticipantJoined = (appointmentData) =>
  hasDoctorJoinedMeeting(appointmentData) || hasPatientJoinedMeeting(appointmentData);

export const resolveTerminalMeetingOutcome = (appointmentData) => {
  const doctorJoined = hasDoctorJoinedMeeting(appointmentData);
  const patientJoined = hasPatientJoinedMeeting(appointmentData);

  if (doctorJoined && patientJoined) {
    return {
      terminalStatus: "completed",
      participationOutcome: "both_joined",
      doctorNoShow: false,
      patientNoShow: false,
      bothAbsent: false,
      rescheduleEligible: false,
      refundPolicy: "standard",
      patientNotice: "Meeting completed successfully.",
      doctorNotice: "Meeting completed successfully.",
    };
  }

  if (!doctorJoined && patientJoined) {
    return {
      terminalStatus: "doctor_no_show",
      participationOutcome: "doctor_no_show",
      doctorNoShow: true,
      patientNoShow: false,
      bothAbsent: false,
      rescheduleEligible: true,
      refundPolicy: "free_reschedule",
      patientNotice: "Doctor did not join the meeting. You can reschedule this appointment at no additional cost.",
      doctorNotice: "You missed this appointment. Patient will reschedule the appointment.",
    };
  }

  if (doctorJoined && !patientJoined) {
    return {
      terminalStatus: "expired",
      participationOutcome: "patient_no_show",
      doctorNoShow: false,
      patientNoShow: true,
      bothAbsent: false,
      rescheduleEligible: false,
      refundPolicy: "no_refund",
      patientNotice: "You did not join the meeting. This appointment expired and is not eligible for refund.",
      doctorNotice: "Patient did not join the meeting. This is marked as patient no-show.",
    };
  }

  return {
    terminalStatus: "expired",
    participationOutcome: "both_absent",
    doctorNoShow: false,
    patientNoShow: false,
    bothAbsent: true,
    rescheduleEligible: false,
    refundPolicy: "standard",
    patientNotice: "Meeting expired because no one joined.",
    doctorNotice: "Meeting expired because no one joined.",
  };
};

export const resolveTerminalMeetingStatus = (appointmentData) =>
  resolveTerminalMeetingOutcome(appointmentData).terminalStatus;

export const evaluateMeetingAccess = ({ appointmentData, actorType, now = new Date() }) => {
  const window = resolveMeetingWindow(appointmentData);
  if (!window) {
    return { allowed: false, reason: "Invalid appointment schedule" };
  }

  const { meetingStart, meetingEnd, durationMinutes } = window;
  const actorHasJoined =
    actorType === "doctor"
      ? hasDoctorJoinedMeeting(appointmentData)
      : hasPatientJoinedMeeting(appointmentData);
  const anyParticipantJoined = hasAnyMeetingParticipantJoined(appointmentData);
  const terminalOutcome = resolveTerminalMeetingOutcome(appointmentData);
  const terminalStatus = terminalOutcome.terminalStatus;
  const earlyJoinMinutes = actorType === "doctor" ? DOCTOR_EARLY_JOIN_MINUTES : PATIENT_EARLY_JOIN_MINUTES;
  const accessStart = new Date(meetingStart.getTime() - earlyJoinMinutes * 60 * 1000);

  if (now < accessStart) {
    return {
      allowed: false,
      reason: `Meeting not started yet. You can join ${earlyJoinMinutes} minutes before start time.`,
      meetingStart,
      meetingEnd,
      durationMinutes,
      remainingSeconds: Math.max(0, Math.floor((meetingEnd.getTime() - now.getTime()) / 1000)),
      shouldWarnEnding: false,
      hasEnded: false,
      actorHasJoined,
      anyParticipantJoined,
      terminalStatus,
      terminalOutcome,
    };
  }

  if (now > meetingEnd) {
    return {
      allowed: false,
      reason: terminalStatus === "completed" ? "Meeting has ended" : "Meeting has expired",
      meetingStart,
      meetingEnd,
      durationMinutes,
      remainingSeconds: 0,
      shouldWarnEnding: false,
      hasEnded: true,
      actorHasJoined,
      anyParticipantJoined,
      terminalStatus,
      terminalOutcome,
    };
  }

  const remainingSeconds = Math.max(0, Math.floor((meetingEnd.getTime() - now.getTime()) / 1000));

  return {
    allowed: true,
    meetingStart,
    meetingEnd,
    durationMinutes,
    remainingSeconds,
    shouldWarnEnding: remainingSeconds <= ENDING_WARNING_SECONDS,
    hasEnded: false,
    actorHasJoined,
    anyParticipantJoined,
    terminalStatus,
    terminalOutcome,
  };
};
