import { NextResponse } from "next/server";
import moment from "moment-timezone";
import { getAdminDb } from "../../../../lib/server/firebaseAdmin";
import { isActorAllowed } from "../../../../lib/server/meetingSecurity";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DEFAULT_APPOINTMENT_TIMEZONE = "Asia/Karachi";
const SLOT_INTERVAL_MINUTES = 15;
const MIN_OVERNIGHT_DURATION_MINUTES = 120;
const MAX_TIME_WINDOWS_PER_DAY = 3;
const DAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

const normalize = (value) => String(value || "").trim();

const normalizeTimeForStorage = (timeValue) => {
  const raw = normalize(timeValue);
  if (!raw) return "";

  if (/^\d{1,2}:\d{2}\s*(AM|PM)$/i.test(raw)) {
    return raw.toUpperCase();
  }

  const match24 = raw.match(/^(\d{1,2}):(\d{2})$/);
  if (!match24) {
    return raw;
  }

  let hours = Number(match24[1]);
  const minutes = match24[2];
  const period = hours >= 12 ? "PM" : "AM";
  hours = hours % 12;
  if (hours === 0) hours = 12;
  return `${hours}:${minutes} ${period}`;
};

const resolveScheduleTime = (timeValue, periodValue, fallbackPeriod = "AM") => {
  const normalizedTime = normalize(timeValue);
  if (!normalizedTime) return "";

  if (/^\d{1,2}:\d{2}\s*(AM|PM)$/i.test(normalizedTime)) {
    return normalizeTimeForStorage(normalizedTime);
  }

  if (!/^\d{1,2}:\d{2}$/.test(normalizedTime)) {
    return "";
  }

  const normalizedPeriod = normalize(periodValue).toUpperCase();
  const period = normalizedPeriod === "AM" || normalizedPeriod === "PM"
    ? normalizedPeriod
    : fallbackPeriod;

  return normalizeTimeForStorage(`${normalizedTime} ${period}`);
};

const convertToMinutes = (timeValue) => {
  const normalizedTime = normalizeTimeForStorage(timeValue);
  const match = normalizedTime.match(/^(\d{1,2}):(\d{2})\s(AM|PM)$/);
  if (!match) return null;

  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const period = match[3];

  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) {
    return null;
  }

  if (hours < 1 || hours > 12 || minutes < 0 || minutes >= 60) {
    return null;
  }

  if (period === "PM" && hours !== 12) {
    hours += 12;
  }
  if (period === "AM" && hours === 12) {
    hours = 0;
  }

  return hours * 60 + minutes;
};

const convertMinutesToTimeString = (minutesValue) => {
  const minutes = Number(minutesValue);
  if (!Number.isFinite(minutes)) return "";

  let hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  const period = hours >= 12 ? "PM" : "AM";

  if (hours > 12) hours -= 12;
  if (hours === 0) hours = 12;

  return `${hours}:${String(mins).padStart(2, "0")} ${period}`;
};

const normalizeWindow = (window = {}, index = 0) => ({
  id: normalize(window.id) || `window-${index + 1}`,
  startTime: normalize(window.startTime),
  startPeriod: normalize(window.startPeriod).toUpperCase() === "PM" ? "PM" : "AM",
  endTime: normalize(window.endTime),
  endPeriod: normalize(window.endPeriod).toUpperCase() === "AM" ? "AM" : "PM",
});

const getScheduleWindows = (schedule = {}) => {
  const sourceWindows = Array.isArray(schedule?.timeWindows)
    ? schedule.timeWindows
    : [];

  const normalizedWindows = sourceWindows
    .map((window, index) => normalizeWindow(window, index))
    .filter((window) => window.startTime || window.endTime)
    .slice(0, MAX_TIME_WINDOWS_PER_DAY);

  if (normalizedWindows.length > 0) {
    return normalizedWindows;
  }

  if (!schedule?.startTime && !schedule?.endTime) {
    return [];
  }

  return [
    normalizeWindow(
      {
        id: "window-1",
        startTime: schedule.startTime,
        startPeriod: schedule.startPeriod,
        endTime: schedule.endTime,
        endPeriod: schedule.endPeriod,
      },
      0,
    ),
  ];
};

const generateSlotsForSchedule = (schedule) => {
  if (!schedule || schedule.enabled !== true) {
    return [];
  }

  if (schedule.is24Hours === true) {
    const fullDaySlots = [];
    for (let minutes = 0; minutes < 1440; minutes += SLOT_INTERVAL_MINUTES) {
      fullDaySlots.push(convertMinutesToTimeString(minutes));
    }
    return fullDaySlots;
  }

  const windows = getScheduleWindows(schedule);
  if (windows.length === 0) {
    return [];
  }

  const slotSet = new Set();

  windows.forEach((window) => {
    const startTime = resolveScheduleTime(
      window.startTime,
      window.startPeriod,
      "AM",
    );
    const endTime = resolveScheduleTime(
      window.endTime,
      window.endPeriod,
      "PM",
    );

    const startMinutes = convertToMinutes(startTime);
    const endMinutes = convertToMinutes(endTime);
    if (startMinutes === null || endMinutes === null || startMinutes === endMinutes) {
      return;
    }

    if (startMinutes > endMinutes) {
      const overnightDuration = 1440 - startMinutes + endMinutes;
      if (overnightDuration < MIN_OVERNIGHT_DURATION_MINUTES) {
        return;
      }
    }

    if (startMinutes < endMinutes) {
      for (
        let minutes = startMinutes;
        minutes < endMinutes;
        minutes += SLOT_INTERVAL_MINUTES
      ) {
        slotSet.add(convertMinutesToTimeString(minutes));
      }
      return;
    }

    for (let minutes = startMinutes; minutes < 1440; minutes += SLOT_INTERVAL_MINUTES) {
      slotSet.add(convertMinutesToTimeString(minutes));
    }
    for (let minutes = 0; minutes < endMinutes; minutes += SLOT_INTERVAL_MINUTES) {
      slotSet.add(convertMinutesToTimeString(minutes));
    }
  });

  return Array.from(slotSet);
};

const resolveDayNameFromDate = (selectedDate) => {
  const match = normalize(selectedDate).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return "";

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day, 12, 0, 0);
  if (Number.isNaN(date.getTime())) return "";

  return DAY_NAMES[date.getDay()] || "";
};

const resolveDoctorScheduleForDate = async (db, doctorId, appointmentDate) => {
  const dateSpecificSnapshot = await db
    .collection("dateSpecificAvailability")
    .where("doctorId", "==", doctorId)
    .where("date", "==", appointmentDate)
    .limit(1)
    .get();

  if (!dateSpecificSnapshot.empty) {
    const dateSpecificData = dateSpecificSnapshot.docs[0].data() || {};
    return {
      source: "date-specific",
      schedule: dateSpecificData.schedule || null,
    };
  }

  const weeklyCollections = ["doctorAvailability", "DoctorAvailability"];
  let weeklySchedule = null;

  for (const collectionName of weeklyCollections) {
    const availabilitySnapshot = await db
      .collection(collectionName)
      .where("doctorId", "==", doctorId)
      .limit(1)
      .get();

    if (!availabilitySnapshot.empty) {
      weeklySchedule = availabilitySnapshot.docs[0].data()?.schedule || null;
      break;
    }
  }

  if (!weeklySchedule) {
    return null;
  }

  const dayName = resolveDayNameFromDate(appointmentDate);
  if (!dayName) {
    return null;
  }

  return {
    source: "weekly",
    schedule: weeklySchedule[dayName] || null,
  };
};

const isSlotInPast = ({ appointmentDate, appointmentTime, timezone }) => {
  const safeTimezone = normalize(timezone) || DEFAULT_APPOINTMENT_TIMEZONE;
  const safeDate = normalize(appointmentDate);
  const safeTime = normalizeTimeForStorage(appointmentTime);

  if (!safeDate || !safeTime) {
    return true;
  }

  const slotMoment = moment.tz(
    `${safeDate} ${safeTime}`,
    ["YYYY-MM-DD h:mm A", "YYYY-MM-DD hh:mm A"],
    true,
    safeTimezone,
  );

  if (!slotMoment.isValid()) {
    return true;
  }

  return moment.tz(safeTimezone).add(5, "minutes").isAfter(slotMoment);
};

const resolveUtcPayload = ({
  newAppointmentDate,
  newAppointmentTime,
  originalTimezone,
  newAppointmentDateTimeUTC,
  newAppointmentDateUTC,
  newAppointmentTimeUTC,
}) => {
  const date = normalize(newAppointmentDate);
  const time = normalizeTimeForStorage(newAppointmentTime);
  const timezone = normalize(originalTimezone) || DEFAULT_APPOINTMENT_TIMEZONE;

  if (!date || !time) return null;

  const localMoment = moment.tz(
    `${date} ${time}`,
    [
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
    ],
    true,
    timezone,
  );

  if (localMoment.isValid()) {
    const utcMoment = localMoment.clone().utc();
    return {
      appointmentDateTimeUTC: utcMoment.toISOString(),
      appointmentDateUTC: utcMoment.format("YYYY-MM-DD"),
      appointmentTimeUTC: utcMoment.format("HH:mm"),
    };
  }

  const explicitUtc = normalize(newAppointmentDateTimeUTC);
  if (explicitUtc) {
    const parsed = new Date(explicitUtc);
    if (Number.isNaN(parsed.getTime())) {
      return null;
    }

    return {
      appointmentDateTimeUTC: parsed.toISOString(),
      appointmentDateUTC: normalize(newAppointmentDateUTC) || parsed.toISOString().slice(0, 10),
      appointmentTimeUTC: normalize(newAppointmentTimeUTC) || parsed.toISOString().slice(11, 16),
    };
  }

  const utcDate = normalize(newAppointmentDateUTC);
  const utcTime = normalize(newAppointmentTimeUTC);
  if (utcDate && utcTime) {
    const normalizedUtcTime = utcTime.length === 5 ? `${utcTime}:00` : utcTime;
    const parsed = new Date(`${utcDate}T${normalizedUtcTime}Z`);
    if (!Number.isNaN(parsed.getTime())) {
      return {
        appointmentDateTimeUTC: parsed.toISOString(),
        appointmentDateUTC: parsed.toISOString().slice(0, 10),
        appointmentTimeUTC: parsed.toISOString().slice(11, 16),
      };
    }
  }

  return null;
};

const validateSlotForReschedule = async ({
  db,
  doctorId,
  appointmentId,
  appointmentDate,
  appointmentTime,
  timezone,
}) => {
  const scheduleContext = await resolveDoctorScheduleForDate(db, doctorId, appointmentDate);
  if (!scheduleContext?.schedule) {
    return {
      ok: false,
      reason: "Doctor availability is not configured for selected date",
    };
  }

  const slots = generateSlotsForSchedule(scheduleContext.schedule);
  if (slots.length === 0) {
    return {
      ok: false,
      reason: "Doctor is unavailable on the selected date",
    };
  }

  const normalizedRequestedTime = normalizeTimeForStorage(appointmentTime);
  const slotExists = slots.some(
    (slot) => normalizeTimeForStorage(slot) === normalizedRequestedTime,
  );
  if (!slotExists) {
    return {
      ok: false,
      reason: "Selected time is outside doctor availability",
    };
  }

  if (
    isSlotInPast({
      appointmentDate,
      appointmentTime: normalizedRequestedTime,
      timezone,
    })
  ) {
    return {
      ok: false,
      reason: "Please choose a future time slot",
    };
  }

  const appointmentSnapshot = await db
    .collection("appointments")
    .where("doctorId", "==", doctorId)
    .get();

  const conflictingAppointment = appointmentSnapshot.docs.find((doc) => {
    if (doc.id === appointmentId) {
      return false;
    }

    const item = doc.data() || {};
    const itemStatus = normalize(item.status).toLowerCase();
    if (itemStatus === "cancelled") {
      return false;
    }

    return (
      normalize(item.appointmentDate) === appointmentDate &&
      normalizeTimeForStorage(item.appointmentTime) === normalizedRequestedTime
    );
  });

  if (conflictingAppointment) {
    return {
      ok: false,
      reason: "This slot has already been booked. Please choose another slot.",
    };
  }

  return { ok: true };
};

const writeAuditLog = async (db, payload) => {
  await db.collection("meetingAccessLogs").add({
    ...payload,
    createdAt: new Date().toISOString(),
  });
};

export async function POST(request) {
  try {
    const body = await request.json();
    const appointmentId = normalize(body.appointmentId);
    const actorEmail = normalize(body.actorEmail).toLowerCase();
    const actorType = normalize(body.actorType || "patient").toLowerCase();
    const requestedTimezone = normalize(body.originalTimezone);
    const requestedDoctorId = normalize(body.doctorId);

    const newAppointmentDate = normalize(body.newAppointmentDate);
    const newAppointmentTime = normalizeTimeForStorage(body.newAppointmentTime);

    if (!appointmentId || !actorEmail || actorType !== "patient") {
      return NextResponse.json(
        { ok: false, reason: "Invalid reschedule request" },
        { status: 400 },
      );
    }

    if (!newAppointmentDate || !newAppointmentTime) {
      return NextResponse.json(
        { ok: false, reason: "New appointment date/time is required" },
        { status: 400 },
      );
    }

    const db = getAdminDb();
    const appointmentRef = db.collection("appointments").doc(appointmentId);
    const appointmentSnap = await appointmentRef.get();

    if (!appointmentSnap.exists) {
      return NextResponse.json({ ok: false, reason: "Appointment not found" }, { status: 404 });
    }

    const appointmentData = appointmentSnap.data() || {};
    const actorCheck = isActorAllowed({ appointmentData, actorEmail, actorType });
    if (!actorCheck.allowed) {
      await writeAuditLog(db, {
        appointmentId,
        actorEmail,
        actorType,
        action: "reschedule",
        outcome: "denied",
        reason: actorCheck.reason,
      });
      return NextResponse.json({ ok: false, reason: actorCheck.reason }, { status: 403 });
    }

    const participationOutcome = normalize(appointmentData.participationOutcome).toLowerCase();
    const isDoctorNoShowScenario =
      participationOutcome === "doctor_no_show" ||
      normalize(appointmentData.status).toLowerCase() === "doctor_no_show" ||
      (Boolean(appointmentData.doctorNoShow) && !Boolean(appointmentData.patientNoShow));

    const isEligible = Boolean(appointmentData.rescheduleEligible) || isDoctorNoShowScenario;
    if (!isEligible) {
      await writeAuditLog(db, {
        appointmentId,
        actorEmail,
        actorType,
        action: "reschedule",
        outcome: "denied",
        reason: "Appointment is not eligible for free reschedule",
      });
      return NextResponse.json(
        { ok: false, reason: "This appointment is not eligible for free reschedule" },
        { status: 403 },
      );
    }

    const doctorId = requestedDoctorId || normalize(appointmentData.doctorId);
    if (!doctorId) {
      await writeAuditLog(db, {
        appointmentId,
        actorEmail,
        actorType,
        action: "reschedule",
        outcome: "denied",
        reason: "Doctor context is missing for this appointment",
      });
      return NextResponse.json(
        { ok: false, reason: "Unable to resolve doctor availability for this appointment" },
        { status: 400 },
      );
    }

    const originalTimezone =
      requestedTimezone ||
      normalize(appointmentData.originalTimezone) ||
      DEFAULT_APPOINTMENT_TIMEZONE;

    const utcPayload = resolveUtcPayload({
      newAppointmentDate,
      newAppointmentTime,
      originalTimezone,
      newAppointmentDateTimeUTC: body.newAppointmentDateTimeUTC,
      newAppointmentDateUTC: body.newAppointmentDateUTC,
      newAppointmentTimeUTC: body.newAppointmentTimeUTC,
    });

    if (!utcPayload) {
      return NextResponse.json(
        { ok: false, reason: "Unable to parse appointment time in UTC" },
        { status: 400 },
      );
    }

    const scheduledAtUtc = new Date(utcPayload.appointmentDateTimeUTC);
    if (Number.isNaN(scheduledAtUtc.getTime()) || scheduledAtUtc.getTime() <= Date.now()) {
      return NextResponse.json(
        { ok: false, reason: "Please choose a future date and time" },
        { status: 400 },
      );
    }

    const slotValidation = await validateSlotForReschedule({
      db,
      doctorId,
      appointmentId,
      appointmentDate: newAppointmentDate,
      appointmentTime: newAppointmentTime,
      timezone: originalTimezone,
    });

    if (!slotValidation.ok) {
      await writeAuditLog(db, {
        appointmentId,
        actorEmail,
        actorType,
        action: "reschedule",
        outcome: "denied",
        reason: slotValidation.reason,
      });

      return NextResponse.json(
        { ok: false, reason: slotValidation.reason },
        { status: 409 },
      );
    }

    const nowIso = new Date().toISOString();
    const updatedRescheduleCount = Number(appointmentData.rescheduleCount || 0) + 1;

    await appointmentRef.set(
      {
        doctorId,
        appointmentDate: newAppointmentDate,
        appointmentTime: newAppointmentTime,
        appointmentDateTimeUTC: utcPayload.appointmentDateTimeUTC,
        appointmentDateUTC: utcPayload.appointmentDateUTC,
        appointmentTimeUTC: utcPayload.appointmentTimeUTC,
        originalTimezone,

        status: "confirmed",
        meetingStatus: "scheduled",
        participationOutcome: null,
        doctorNoShow: false,
        patientNoShow: false,
        bothAbsent: false,

        rescheduleEligible: false,
        refundPolicy: "carried_forward",
        patientNotice: "Appointment rescheduled successfully at no additional cost.",
        doctorNotice: "Patient rescheduled this appointment after doctor no-show.",

        doctorJoinedAt: null,
        patientJoinedAt: null,
        meetingWindowStart: null,
        meetingWindowEnd: null,
        meetingExpiredAt: null,
        actualExpiryTime: null,
        endedAt: null,
        endedBy: null,

        autoEnded: false,
        updatedAt: nowIso,
        rescheduledAt: nowIso,
        rescheduledBy: actorEmail,
        rescheduleReason: "doctor_no_show_free_reschedule",
        rescheduleCount: updatedRescheduleCount,
      },
      { merge: true },
    );

    await writeAuditLog(db, {
      appointmentId,
      actorEmail,
      actorType,
      action: "reschedule",
      outcome: "allowed",
      reason: "Free reschedule completed",
      newAppointmentDate,
      newAppointmentTime,
      newAppointmentDateTimeUTC: utcPayload.appointmentDateTimeUTC,
    });

    return NextResponse.json({
      ok: true,
      message: "Appointment rescheduled successfully",
      appointmentId,
      newAppointmentDate,
      newAppointmentTime,
      appointmentDateTimeUTC: utcPayload.appointmentDateTimeUTC,
      paymentReused: true,
    });
  } catch (error) {
    console.error("Appointment reschedule error:", error);
    return NextResponse.json(
      { ok: false, reason: "Reschedule service failed" },
      { status: 500 },
    );
  }
}
