// Doctor availability management system
import {
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
} from "firebase/firestore";
import { db } from "./firebase";

const SLOT_INTERVAL_MINUTES = 15;
const MIN_OVERNIGHT_DURATION_MINUTES = 120;
export const MAX_TIME_WINDOWS_PER_DAY = 3;

const DAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

const DEFAULT_TIME_WINDOW = {
  startTime: "9:00",
  startPeriod: "AM",
  endTime: "5:00",
  endPeriod: "PM",
};

const FULL_DAY_TIME_WINDOW = {
  startTime: "12:00",
  startPeriod: "AM",
  endTime: "12:00",
  endPeriod: "AM",
};

const isValidPeriod = (value) => value === "AM" || value === "PM";

const sanitizeTimeValue = (value) => {
  if (typeof value !== "string") return "";
  return value.trim();
};

const normalizePeriod = (value, fallback = "AM") => {
  const period = String(value || "").trim().toUpperCase();
  return isValidPeriod(period) ? period : fallback;
};

const normalizeWindowId = (value, index) => {
  const rawId = String(value || "").trim();
  if (rawId) return rawId;
  return `window-${index + 1}`;
};

const buildDefaultTimeWindow = (index = 0, overrides = {}) => ({
  id: normalizeWindowId(overrides.id, index),
  startTime: sanitizeTimeValue(overrides.startTime || DEFAULT_TIME_WINDOW.startTime),
  startPeriod: normalizePeriod(overrides.startPeriod, DEFAULT_TIME_WINDOW.startPeriod),
  endTime: sanitizeTimeValue(overrides.endTime || DEFAULT_TIME_WINDOW.endTime),
  endPeriod: normalizePeriod(overrides.endPeriod, DEFAULT_TIME_WINDOW.endPeriod),
});

const buildFullDayTimeWindow = (index = 0, overrides = {}) => ({
  id: normalizeWindowId(overrides.id, index),
  startTime: sanitizeTimeValue(overrides.startTime || FULL_DAY_TIME_WINDOW.startTime),
  startPeriod: normalizePeriod(overrides.startPeriod, FULL_DAY_TIME_WINDOW.startPeriod),
  endTime: sanitizeTimeValue(overrides.endTime || FULL_DAY_TIME_WINDOW.endTime),
  endPeriod: normalizePeriod(overrides.endPeriod, FULL_DAY_TIME_WINDOW.endPeriod),
});

const normalizeTimeWindow = (timeWindow = {}, index = 0) => ({
  id: normalizeWindowId(timeWindow.id, index),
  startTime: sanitizeTimeValue(timeWindow.startTime),
  startPeriod: normalizePeriod(timeWindow.startPeriod, "AM"),
  endTime: sanitizeTimeValue(timeWindow.endTime),
  endPeriod: normalizePeriod(timeWindow.endPeriod, "PM"),
});

const getLegacyTimeWindow = (daySchedule = {}) => {
  if (!daySchedule?.startTime && !daySchedule?.endTime) {
    return null;
  }

  return {
    id: "window-1",
    startTime: sanitizeTimeValue(daySchedule.startTime),
    startPeriod: normalizePeriod(daySchedule.startPeriod, "AM"),
    endTime: sanitizeTimeValue(daySchedule.endTime),
    endPeriod: normalizePeriod(daySchedule.endPeriod, "PM"),
  };
};

const parseTimeToMinutes = (timeString) => {
  const raw = String(timeString || "").trim();
  const match = raw.match(/^(\d{1,2}):(\d{2})\s(AM|PM)$/i);

  if (!match) {
    return null;
  }

  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const period = match[3].toUpperCase();

  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) {
    return null;
  }

  if (hours < 1 || hours > 12 || minutes < 0 || minutes >= 60) {
    return null;
  }

  if (period === "PM" && hours !== 12) {
    hours += 12;
  } else if (period === "AM" && hours === 12) {
    hours = 0;
  }

  return hours * 60 + minutes;
};

const getWindowSegments = (startMinutes, endMinutes) => {
  if (startMinutes < endMinutes) {
    return [[startMinutes, endMinutes]];
  }

  return [
    [startMinutes, 1440],
    [0, endMinutes],
  ];
};

const segmentsOverlap = (first, second) =>
  first[0] < second[1] && second[0] < first[1];

const windowsOverlap = (firstWindow, secondWindow) => {
  const firstSegments = getWindowSegments(firstWindow.startMinutes, firstWindow.endMinutes);
  const secondSegments = getWindowSegments(
    secondWindow.startMinutes,
    secondWindow.endMinutes,
  );

  for (const firstSegment of firstSegments) {
    for (const secondSegment of secondSegments) {
      if (segmentsOverlap(firstSegment, secondSegment)) {
        return true;
      }
    }
  }

  return false;
};

export const getDayScheduleTimeWindows = (daySchedule = {}) => {
  const sourceWindows = Array.isArray(daySchedule?.timeWindows)
    ? daySchedule.timeWindows
    : [];

  const normalizedWindows = sourceWindows
    .map((window, index) => normalizeTimeWindow(window, index))
    .filter((window) => window.startTime || window.endTime)
    .slice(0, MAX_TIME_WINDOWS_PER_DAY);

  if (normalizedWindows.length > 0) {
    return normalizedWindows;
  }

  const legacyWindow = getLegacyTimeWindow(daySchedule);
  if (legacyWindow) {
    return [legacyWindow];
  }

  return [];
};

export const normalizeDaySchedule = (
  daySchedule = {},
  defaults = { enabled: true, is24Hours: true },
) => {
  const enabled =
    typeof daySchedule.enabled === "boolean"
      ? daySchedule.enabled
      : defaults.enabled === true;
  const is24Hours =
    typeof daySchedule.is24Hours === "boolean"
      ? daySchedule.is24Hours
      : defaults.is24Hours === true;

  let timeWindows = getDayScheduleTimeWindows(daySchedule);

  if (!is24Hours && enabled && timeWindows.length === 0) {
    timeWindows = [buildDefaultTimeWindow(0)];
  }

  if (is24Hours) {
    timeWindows = [buildFullDayTimeWindow(0)];
  }

  if (timeWindows.length > MAX_TIME_WINDOWS_PER_DAY) {
    timeWindows = timeWindows.slice(0, MAX_TIME_WINDOWS_PER_DAY);
  }

  const primaryWindow = timeWindows[0] || buildDefaultTimeWindow(0);

  if (!enabled) {
    return {
      startTime: "",
      startPeriod: "AM",
      endTime: "",
      endPeriod: "PM",
      enabled: false,
      is24Hours: false,
      timeWindows: [buildDefaultTimeWindow(0)],
    };
  }

  if (is24Hours) {
    return {
      startTime: "12:00",
      startPeriod: "AM",
      endTime: "12:00",
      endPeriod: "AM",
      enabled: true,
      is24Hours: true,
      timeWindows,
    };
  }

  return {
    startTime: primaryWindow.startTime,
    startPeriod: primaryWindow.startPeriod,
    endTime: primaryWindow.endTime,
    endPeriod: primaryWindow.endPeriod,
    enabled: true,
    is24Hours: false,
    timeWindows,
  };
};

export const normalizeWeeklySchedule = (rawSchedule = {}) => {
  const normalized = {};

  DAY_NAMES.forEach((dayName) => {
    normalized[dayName] = normalizeDaySchedule(rawSchedule[dayName], {
      enabled: true,
      is24Hours: true,
    });
  });

  return normalized;
};

const serializeDayScheduleForStorage = (daySchedule = {}) => {
  const normalized = normalizeDaySchedule(daySchedule, {
    enabled: false,
    is24Hours: false,
  });

  if (!normalized.enabled) {
    return {
      ...normalized,
      startTime: "",
      startPeriod: "AM",
      endTime: "",
      endPeriod: "PM",
      timeWindows: [buildDefaultTimeWindow(0)],
    };
  }

  if (normalized.is24Hours) {
    return {
      ...normalized,
      startTime: "12:00",
      startPeriod: "AM",
      endTime: "12:00",
      endPeriod: "AM",
      timeWindows: [buildFullDayTimeWindow(0)],
    };
  }

  const windows = normalized.timeWindows
    .slice(0, MAX_TIME_WINDOWS_PER_DAY)
    .map((window, index) => normalizeTimeWindow(window, index));
  const primaryWindow = windows[0] || buildDefaultTimeWindow(0);

  return {
    ...normalized,
    startTime: primaryWindow.startTime,
    startPeriod: primaryWindow.startPeriod,
    endTime: primaryWindow.endTime,
    endPeriod: primaryWindow.endPeriod,
    timeWindows: windows.length > 0 ? windows : [buildDefaultTimeWindow(0)],
  };
};

const serializeWeeklyScheduleForStorage = (schedule = {}) => {
  const serialized = {};

  DAY_NAMES.forEach((dayName) => {
    serialized[dayName] = serializeDayScheduleForStorage(schedule[dayName]);
  });

  return serialized;
};

export const validateDayScheduleWindows = (
  daySchedule = {},
  { label = "Day" } = {},
) => {
  const normalized = normalizeDaySchedule(daySchedule, {
    enabled: false,
    is24Hours: false,
  });
  const errors = [];

  if (!normalized.enabled || normalized.is24Hours) {
    return { isValid: true, errors, normalized };
  }

  const windows = normalized.timeWindows.slice(0, MAX_TIME_WINDOWS_PER_DAY);

  if (windows.length === 0) {
    errors.push(`${label}: Please add at least one timing window`);
    return { isValid: false, errors, normalized };
  }

  const preparedWindows = [];

  windows.forEach((window, index) => {
    const windowLabel = `${label} (Window ${index + 1})`;

    if (!window.startTime || !window.endTime) {
      errors.push(`${windowLabel}: Please set both start and end time`);
      return;
    }

    const startMinutes = parseTimeToMinutes(
      `${window.startTime} ${window.startPeriod}`,
    );
    const endMinutes = parseTimeToMinutes(`${window.endTime} ${window.endPeriod}`);

    if (startMinutes === null || endMinutes === null) {
      errors.push(`${windowLabel}: Invalid time format`);
      return;
    }

    if (startMinutes === endMinutes) {
      errors.push(`${windowLabel}: Start time and end time cannot be the same`);
      return;
    }

    if (startMinutes > endMinutes) {
      const overnightDuration = 1440 - startMinutes + endMinutes;
      if (overnightDuration < MIN_OVERNIGHT_DURATION_MINUTES) {
        errors.push(`${windowLabel}: Overnight schedule must be at least 2 hours long`);
        return;
      }
    }

    preparedWindows.push({
      index,
      startMinutes,
      endMinutes,
    });
  });

  for (let i = 0; i < preparedWindows.length; i += 1) {
    for (let j = i + 1; j < preparedWindows.length; j += 1) {
      const first = preparedWindows[i];
      const second = preparedWindows[j];
      if (windowsOverlap(first, second)) {
        errors.push(
          `${label}: Window ${first.index + 1} overlaps with Window ${second.index + 1}`,
        );
      }
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    normalized,
  };
};

const getSlotCategoryKey = (slotTime) => {
  const minutes = parseTimeToMinutes(slotTime);

  if (minutes === null) {
    return "morning";
  }

  if (minutes < 360) return "midnight";
  if (minutes < 720) return "morning";
  if (minutes < 1020) return "afternoon";
  return "evening";
};

export const categorizeSlots = (slots = []) => {
  const categories = {
    midnight: [],
    morning: [],
    afternoon: [],
    evening: [],
  };

  slots.forEach((slot) => {
    const key = getSlotCategoryKey(slot);
    categories[key].push(slot);
  });

  return categories;
};

const createDefault24By7Schedule = () => ({
  Sunday: serializeDayScheduleForStorage({ enabled: true, is24Hours: true }),
  Monday: serializeDayScheduleForStorage({ enabled: true, is24Hours: true }),
  Tuesday: serializeDayScheduleForStorage({ enabled: true, is24Hours: true }),
  Wednesday: serializeDayScheduleForStorage({ enabled: true, is24Hours: true }),
  Thursday: serializeDayScheduleForStorage({ enabled: true, is24Hours: true }),
  Friday: serializeDayScheduleForStorage({ enabled: true, is24Hours: true }),
  Saturday: serializeDayScheduleForStorage({ enabled: true, is24Hours: true }),
});

// Save doctor availability schedule (supports both normal and VIP doctors)
export const saveDoctorAvailability = async (
  doctorId,
  schedule,
  isVipDoctor = false,
) => {
  try {
    // Use same collection for both normal and VIP doctors
    const collectionName = "doctorAvailability";
    const availabilityRef = collection(db, collectionName);

    // Check if doctor already has availability data
    const q = query(availabilityRef, where("doctorId", "==", doctorId));
    const querySnapshot = await getDocs(q);

    const availabilityData = {
      doctorId: doctorId,
      schedule: serializeWeeklyScheduleForStorage(schedule),
      isVipDoctor: isVipDoctor,
      updatedAt: new Date().toISOString(),
    };

    if (!querySnapshot.empty) {
      // Update existing availability
      const docRef = querySnapshot.docs[0].ref;
      await updateDoc(docRef, availabilityData);
      return { success: true, id: docRef.id };
    } else {
      // Create new availability record
      availabilityData.createdAt = new Date().toISOString();
      const docRef = await addDoc(availabilityRef, availabilityData);
      return { success: true, id: docRef.id };
    }
  } catch (error) {
    console.error("Error saving doctor availability:", error);
    return { success: false, error: error.message };
  }
};

// Get doctor availability schedule (supports both normal and VIP doctors)
export const getDoctorAvailability = async (doctorId) => {
  try {
    
    // First try doctorAvailability collection
    const availabilityRef = collection(db, "doctorAvailability");
    const q = query(availabilityRef, where("doctorId", "==", doctorId));
    const querySnapshot = await getDocs(q);

    if (!querySnapshot.empty) {
      const doc = querySnapshot.docs[0];
      const data = doc.data();
      return {
        success: true,
        availability: {
          id: doc.id,
          ...data,
          schedule: normalizeWeeklySchedule(data.schedule || {}),
        },
      };
    }

    // If not found, try checking with capital D in collection name
    const altAvailabilityRef = collection(db, "DoctorAvailability");
    const altQuery = query(
      altAvailabilityRef,
      where("doctorId", "==", doctorId),
    );
    const altQuerySnapshot = await getDocs(altQuery);

    if (!altQuerySnapshot.empty) {
      const doc = altQuerySnapshot.docs[0];
      const data = doc.data();
      return {
        success: true,
        availability: {
          id: doc.id,
          ...data,
          schedule: normalizeWeeklySchedule(data.schedule || {}),
        },
      };
    }

    
    // If no persisted schedule exists, initialize doctor with full 24/7 availability.
    const defaultSchedule = createDefault24By7Schedule();

    
    // Save the default schedule for this doctor
    const saveResult = await saveDoctorAvailability(doctorId, defaultSchedule, false);
    
    if (saveResult.success) {
      return {
        success: true,
        availability: {
          doctorId: doctorId,
          schedule: defaultSchedule,
          isVipDoctor: false,
          createdAt: new Date().toISOString()
        },
      };
    }

    return { success: false, error: "No availability found and could not create default" };
  } catch (error) {
    console.error("Error fetching doctor availability:", error);
    return { success: false, error: error.message };
  }
};

// Helper function to check if a time slot is in the past (Pakistan timezone aware)
const isTimeSlotInPast = (selectedDate, timeSlot) => {
  try {
    // Get current time in Pakistan timezone
    const now = new Date();
    const pakistanNow = new Date(
      now.toLocaleString("en-US", { timeZone: "Asia/Karachi" }),
    );

    // Get today's date in Pakistan timezone
    const pakistanYear = pakistanNow.getFullYear();
    const pakistanMonth = String(pakistanNow.getMonth() + 1).padStart(2, "0");
    const pakistanDay = String(pakistanNow.getDate()).padStart(2, "0");
    const today = `${pakistanYear}-${pakistanMonth}-${pakistanDay}`;


    // Parse the time slot (e.g., "9:00 AM" or "11:00 PM")
    const [time, period] = timeSlot.split(" ");
    let [hours, minutes] = time.split(":").map(Number);

    // Convert to 24-hour format
    if (period === "PM" && hours !== 12) {
      hours += 12;
    } else if (period === "AM" && hours === 12) {
      hours = 0;
    }

    // For overnight schedules, determine the actual date of the slot
    let actualSlotDate = selectedDate;
    
    // If slot is in late evening (PM hours), it might be from previous day
    if (selectedDate === today && period === "PM" && hours >= 20) {
      // Late PM slots (8 PM onwards) on today's date are actually from yesterday
      // since overnight schedules span two dates
      const yesterdayDate = new Date(pakistanNow);
      yesterdayDate.setDate(pakistanNow.getDate() - 1);
      const yesterdayStr = `${yesterdayDate.getFullYear()}-${String(yesterdayDate.getMonth() + 1).padStart(2, "0")}-${String(yesterdayDate.getDate()).padStart(2, "0")}`;
      actualSlotDate = yesterdayStr;
      
    }

    // If the actual slot date is not today, check if it's in the past
    if (actualSlotDate !== today) {
      const [year, month, day] = actualSlotDate.split("-").map(Number);
      const slotDate = new Date(year, month - 1, day);
      const todayDate = new Date(pakistanNow.getFullYear(), pakistanNow.getMonth(), pakistanNow.getDate());
      
      const isDateInPast = slotDate < todayDate;
      return isDateInPast;
    }

    // Create a Date object for the time slot in Pakistan timezone context
    const [year, month, day] = actualSlotDate.split("-").map(Number);
    const slotDateTime = new Date(year, month - 1, day, hours, minutes, 0, 0);


    // Check if the slot time has passed (with 5-minute buffer for booking)
    const bufferTime = 5 * 60 * 1000; // 5 minutes buffer
    const hasPassed =
      pakistanNow.getTime() + bufferTime > slotDateTime.getTime();


    return hasPassed;
  } catch (error) {
    console.error(
      `[PAKISTAN TIME CHECK] Error checking if time slot ${timeSlot} is in past:`,
      error,
    );
    return false;
  }
};

// Generate available time slots for a specific date (enhanced with date-specific availability)
export const generateAvailableSlots = async (doctorId, selectedDate) => {
  try {

    // First check for date-specific availability
    const dateAvailabilityRef = collection(db, "dateSpecificAvailability");
    const dateSpecificQuery = query(
      dateAvailabilityRef,
      where("doctorId", "==", doctorId),
      where("date", "==", selectedDate),
    );
    const dateSpecificSnapshot = await getDocs(dateSpecificQuery);

    let daySchedule = null;
    let scheduleSource = "";

    if (!dateSpecificSnapshot.empty) {
      // Use date-specific schedule
      const dateSpecificData = dateSpecificSnapshot.docs[0].data();
      daySchedule = normalizeDaySchedule(dateSpecificData.schedule, {
        enabled: false,
        is24Hours: false,
      });
      scheduleSource = "date-specific";
    } else {
      // Fall back to weekly template
      const availabilityResult = await getDoctorAvailability(doctorId);

      if (
        !availabilityResult.success ||
        !availabilityResult.availability ||
        !availabilityResult.availability.schedule
      ) {
        return {
          success: true,
          slots: [],
          allSlots: [],
          totalSlots: 0,
          futureSlots: 0,
          bookedSlots: 0,
          scheduleSource: "",
          message: "No schedule configured",
          categorizedSlots: categorizeSlots([]),
          categorizedAllSlots: categorizeSlots([]),
        };
      }

      const schedule = normalizeWeeklySchedule(
        availabilityResult.availability.schedule || {},
      );
      // Fix day of week calculation for Pakistan Standard Time
      // Parse the date string properly to avoid timezone issues
      const dateParts = selectedDate.split("-");
      const year = parseInt(dateParts[0]);
      const month = parseInt(dateParts[1]) - 1; // Month is 0-indexed in Date constructor
      const day = parseInt(dateParts[2]);

      // Create date object directly without timezone complications
      const selectedDateObj = new Date(year, month, day, 12, 0, 0); // Use noon to avoid edge cases
      const dayOfWeek = DAY_NAMES[selectedDateObj.getDay()];


      // Check if doctor is available on this day according to weekly template
      const weeklyDaySchedule = schedule[dayOfWeek];

      if (!weeklyDaySchedule) {
        return {
          success: true,
          slots: [],
          allSlots: [],
          categorizedSlots: categorizeSlots([]),
          categorizedAllSlots: categorizeSlots([]),
        };
      }

      daySchedule = normalizeDaySchedule(weeklyDaySchedule, {
        enabled: false,
        is24Hours: false,
      });
      scheduleSource = "weekly";
    }

    if (!daySchedule || !daySchedule.enabled) {
      return {
        success: true,
        slots: [],
        allSlots: [],
        totalSlots: 0,
        futureSlots: 0,
        bookedSlots: 0,
        scheduleSource,
        categorizedSlots: categorizeSlots([]),
        categorizedAllSlots: categorizeSlots([]),
      };
    }

    const validation = validateDayScheduleWindows(daySchedule, {
      label: "Availability",
    });

    if (!validation.isValid) {
      return {
        success: true,
        slots: [],
        allSlots: [],
        totalSlots: 0,
        futureSlots: 0,
        bookedSlots: 0,
        scheduleSource,
        message: validation.errors[0] || "Invalid availability windows",
        categorizedSlots: categorizeSlots([]),
        categorizedAllSlots: categorizeSlots([]),
      };
    }

    const allSlots = generateSlotsFromDaySchedule(daySchedule);

    if (allSlots.length === 0) {
      return {
        success: true,
        slots: [],
        allSlots: [],
        totalSlots: 0,
        futureSlots: 0,
        bookedSlots: 0,
        scheduleSource,
        categorizedSlots: categorizeSlots([]),
        categorizedAllSlots: categorizeSlots([]),
      };
    }

    // Filter out past time slots if it's today
    const futureSlotList = allSlots.filter(
      (slot) => !isTimeSlotInPast(selectedDate, slot),
    );

    // If no future slots available, return empty
    if (futureSlotList.length === 0) {
      return {
        success: true,
        slots: [],
        allSlots,
        totalSlots: allSlots.length,
        futureSlots: 0,
        bookedSlots: 0,
        scheduleSource,
        message: "No future slots available",
        categorizedSlots: categorizeSlots([]),
        categorizedAllSlots: categorizeSlots(allSlots),
      };
    }

    // Get already booked appointments for this date using simple query
    const bookedSlotList = await getBookedSlotsSimple(
      doctorId,
      selectedDate,
      false,
    ); // We'll enhance this later if needed

    // Filter out booked slots from future slots
    const availableSlots = futureSlotList.filter(
      (slot) => !bookedSlotList.includes(slot),
    );

    return {
      success: true,
      slots: availableSlots,
      allSlots,
      futureSlotList,
      bookedSlotList,
      totalSlots: allSlots.length,
      futureSlots: futureSlotList.length,
      bookedSlots: bookedSlotList.length,
      scheduleSource: scheduleSource,
      categorizedSlots: categorizeSlots(availableSlots),
      categorizedAllSlots: categorizeSlots(allSlots),
    };
  } catch (error) {
    console.error("[SLOT GENERATION] Error generating available slots:", error);
    return { success: false, error: error.message };
  }
};

// Find the doctor's earliest bookable slot across the next N days. Built for
// doctor list/card views: does a fixed, small number of Firestore reads
// (weekly schedule, all date-specific overrides, all appointments) once and
// reuses them for every candidate day, instead of calling
// generateAvailableSlots per day, which would re-fetch the same data
// repeatedly.
export const getNextAvailableSlot = async (doctorId, daysToCheck = 14) => {
  try {
    const [availabilityResult, dateOverridesResult] = await Promise.all([
      getDoctorAvailability(doctorId),
      getDateSpecificAvailability(doctorId),
    ]);

    if (
      !availabilityResult.success ||
      !availabilityResult.availability ||
      !availabilityResult.availability.schedule
    ) {
      return { success: true, date: null, time: null };
    }

    const weeklySchedule = normalizeWeeklySchedule(
      availabilityResult.availability.schedule || {},
    );
    const overrides = dateOverridesResult.success
      ? dateOverridesResult.schedules
      : {};

    // Fetch this doctor's appointments once and index booked times by date,
    // instead of querying per candidate day.
    const appointmentsRef = collection(db, "appointments");
    const apptQuery = query(appointmentsRef, where("doctorId", "==", doctorId));
    const apptSnapshot = await getDocs(apptQuery);
    const bookedByDate = {};
    apptSnapshot.forEach((docSnap) => {
      const appt = docSnap.data();
      if (
        !appt.appointmentDate ||
        !appt.appointmentTime ||
        appt.status === "cancelled"
      ) {
        return;
      }
      if (!bookedByDate[appt.appointmentDate]) {
        bookedByDate[appt.appointmentDate] = new Set();
      }
      bookedByDate[appt.appointmentDate].add(appt.appointmentTime);
    });

    const now = new Date();
    const pakistanNow = new Date(
      now.toLocaleString("en-US", { timeZone: "Asia/Karachi" }),
    );

    for (let i = 0; i < daysToCheck; i++) {
      const candidate = new Date(
        pakistanNow.getFullYear(),
        pakistanNow.getMonth(),
        pakistanNow.getDate() + i,
      );
      const dateString = `${candidate.getFullYear()}-${String(
        candidate.getMonth() + 1,
      ).padStart(2, "0")}-${String(candidate.getDate()).padStart(2, "0")}`;
      const dayOfWeek = DAY_NAMES[candidate.getDay()];

      const rawDaySchedule = overrides[dateString] || weeklySchedule[dayOfWeek];
      if (!rawDaySchedule) continue;

      const daySchedule = normalizeDaySchedule(rawDaySchedule, {
        enabled: false,
        is24Hours: false,
      });
      if (!daySchedule.enabled) continue;

      const validation = validateDayScheduleWindows(daySchedule, {
        label: "Availability",
      });
      if (!validation.isValid) continue;

      let allSlots = generateSlotsFromDaySchedule(daySchedule);
      if (allSlots.length === 0) continue;

      // Only today's slots can be in the past.
      if (i === 0) {
        allSlots = allSlots.filter((slot) => !isTimeSlotInPast(dateString, slot));
      }

      const booked = bookedByDate[dateString];
      const freeSlots = booked
        ? allSlots.filter((slot) => !booked.has(slot))
        : allSlots;

      if (freeSlots.length > 0) {
        const sorted = [...freeSlots].sort(
          (a, b) => convertToMinutes(a) - convertToMinutes(b),
        );
        return {
          success: true,
          date: dateString,
          time: sorted[0],
          isToday: i === 0,
          isTomorrow: i === 1,
        };
      }
    }

    return { success: true, date: null, time: null };
  } catch (error) {
    console.error("Error computing next available slot:", error);
    return { success: false, error: error.message, date: null, time: null };
  }
};

// Check if doctor is available on a specific day
export const isDoctorAvailableOnDay = async (doctorId, selectedDate) => {
  try {
    const availabilityResult = await getDoctorAvailability(doctorId);
    if (!availabilityResult.success) {
      return false;
    }

    const schedule = normalizeWeeklySchedule(
      availabilityResult.availability.schedule || {},
    );
    // Fix day of week calculation for Pakistan Standard Time
    // Parse the date string properly to avoid timezone issues
    const dateParts = selectedDate.split("-");
    const year = parseInt(dateParts[0]);
    const month = parseInt(dateParts[1]) - 1; // Month is 0-indexed in Date constructor
    const day = parseInt(dateParts[2]);

    // Create date object in local timezone but with correct date
    const selectedDateObj = new Date(year, month, day, 12, 0, 0); // Use noon to avoid edge cases
    const dayOfWeek = [
      "Sunday",
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
    ][selectedDateObj.getDay()];

    const daySchedule = normalizeDaySchedule(schedule[dayOfWeek], {
      enabled: false,
      is24Hours: false,
    });

    if (!daySchedule.enabled) {
      return false;
    }

    return generateSlotsFromDaySchedule(daySchedule).length > 0;
  } catch (error) {
    console.error("Error checking doctor availability:", error);
    return false;
  }
};

// Helper function to generate time slots (handles midnight ranges)
const generateTimeSlots = (startTime, endTime, isFullDay = false) => {
  const slots = [];

  if (isFullDay) {
    for (let time = 0; time < 1440; time += SLOT_INTERVAL_MINUTES) {
      slots.push(convertToTimeString(time));
    }
    return slots;
  }

  const start = convertToMinutes(startTime);
  const end = convertToMinutes(endTime);

  if (start === null || end === null || start === end) {
    return slots;
  }

  if (start < end) {
    for (let time = start; time < end; time += SLOT_INTERVAL_MINUTES) {
      slots.push(convertToTimeString(time));
    }
    return slots;
  }

  for (let time = start; time < 1440; time += SLOT_INTERVAL_MINUTES) {
    slots.push(convertToTimeString(time));
  }
  for (let time = 0; time < end; time += SLOT_INTERVAL_MINUTES) {
    slots.push(convertToTimeString(time));
  }

  return slots;
};

// Convert time string to minutes
const convertToMinutes = (timeString) => parseTimeToMinutes(timeString);

// Convert minutes to time string
const convertToTimeString = (minutes) => {
  let hours = Math.floor(minutes / 60);
  const mins = minutes % 60;

  // Determine AM/PM
  const period = hours >= 12 ? "PM" : "AM";

  // Convert to 12-hour format
  if (hours > 12) {
    hours -= 12;
  } else if (hours === 0) {
    hours = 12;
  }

  const timeString = `${hours}:${mins.toString().padStart(2, "0")} ${period}`;

  return timeString;
};

export const generateSlotsFromDaySchedule = (daySchedule = {}) => {
  const normalized = normalizeDaySchedule(daySchedule, {
    enabled: false,
    is24Hours: false,
  });

  if (!normalized.enabled) {
    return [];
  }

  if (normalized.is24Hours) {
    return generateTimeSlots("12:00 AM", "12:00 AM", true);
  }

  const slotSet = new Set();

  normalized.timeWindows.slice(0, MAX_TIME_WINDOWS_PER_DAY).forEach((window) => {
    if (!window.startTime || !window.endTime) {
      return;
    }

    const startTime = `${window.startTime} ${window.startPeriod}`;
    const endTime = `${window.endTime} ${window.endPeriod}`;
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

    const windowSlots = generateTimeSlots(startTime, endTime, false);
    windowSlots.forEach((slot) => slotSet.add(slot));
  });

  return Array.from(slotSet);
};

// Get booked time slots for a specific date using simple queries (supports VIP doctors)
const getBookedSlotsSimple = async (
  doctorId,
  selectedDate,
  isVipDoctor = false,
) => {
  try {
    const appointmentsRef = collection(db, "appointments");

    // Use only doctorId query to avoid composite index requirement
    const q = query(appointmentsRef, where("doctorId", "==", doctorId));
    const querySnapshot = await getDocs(q);

    const bookedSlots = [];

    // Filter client-side to avoid complex Firebase queries
    querySnapshot.forEach((doc) => {
      const appointment = doc.data();
      if (
        appointment.appointmentDate === selectedDate &&
        appointment.status !== "cancelled" &&
        appointment.appointmentTime
      ) {
        bookedSlots.push(appointment.appointmentTime);
        if (isVipDoctor) {
        }
      }
    });

    if (isVipDoctor) {
    }

    return bookedSlots;
  } catch (error) {
    console.error("Error fetching booked slots:", error);
    return [];
  }
};

// Keep the old function for backward compatibility
const getBookedSlots = async (doctorId, selectedDate) => {
  return await getBookedSlotsSimple(doctorId, selectedDate);
};

// Save date-specific availability (supports both normal and VIP doctors)
export const saveDateSpecificAvailability = async (
  doctorId,
  dateString,
  schedule,
  isVipDoctor = false,
) => {
  try {
    // Use same collection for both normal and VIP doctors
    const collectionName = "dateSpecificAvailability";
    const dateAvailabilityRef = collection(db, collectionName);

    // Check if date-specific availability already exists
    const q = query(
      dateAvailabilityRef,
      where("doctorId", "==", doctorId),
      where("date", "==", dateString),
    );
    const querySnapshot = await getDocs(q);

    const availabilityData = {
      doctorId: doctorId,
      date: dateString,
      schedule: serializeDayScheduleForStorage(schedule),
      isVipDoctor: isVipDoctor,
      updatedAt: new Date().toISOString(),
    };

    if (!querySnapshot.empty) {
      // Update existing date-specific availability
      const docRef = querySnapshot.docs[0].ref;
      await updateDoc(docRef, availabilityData);
      return { success: true, id: docRef.id };
    } else {
      // Create new date-specific availability record
      availabilityData.createdAt = new Date().toISOString();
      const docRef = await addDoc(dateAvailabilityRef, availabilityData);
      return { success: true, id: docRef.id };
    }
  } catch (error) {
    console.error("Error saving date-specific availability:", error);
    return { success: false, error: error.message };
  }
};

// Get date-specific availability for a doctor (supports both normal and VIP doctors)
export const getDateSpecificAvailability = async (doctorId) => {
  try {
    const schedules = {};

    // Use existing collection for date-specific availability
    const dateAvailabilityRef = collection(db, "dateSpecificAvailability");
    const q = query(dateAvailabilityRef, where("doctorId", "==", doctorId));
    const querySnapshot = await getDocs(q);

    querySnapshot.forEach((doc) => {
      const data = doc.data();
      schedules[data.date] = normalizeDaySchedule(data.schedule, {
        enabled: false,
        is24Hours: false,
      });
    });

    return {
      success: true,
      schedules: schedules,
    };
  } catch (error) {
    console.error("Error fetching date-specific availability:", error);
    return { success: false, error: error.message };
  }
};

// Delete date-specific availability (supports both normal and VIP doctors)
export const deleteDateSpecificAvailability = async (
  doctorId,
  dateString,
  isVipDoctor = false,
) => {
  try {
    // Use existing collection for deletion
    const dateAvailabilityRef = collection(db, "dateSpecificAvailability");
    const q = query(
      dateAvailabilityRef,
      where("doctorId", "==", doctorId),
      where("date", "==", dateString),
    );
    const querySnapshot = await getDocs(q);

    if (!querySnapshot.empty) {
      const docRef = querySnapshot.docs[0].ref;
      await deleteDoc(docRef);
    }

    return { success: true };
  } catch (error) {
    console.error("Error deleting date-specific availability:", error);
    return { success: false, error: error.message };
  }
};

// Book a time slot with proper locking
export const bookTimeSlot = async (
  doctorId,
  patientEmail,
  selectedDate,
  selectedTime,
  appointmentData,
) => {
  try {
    // First check if the slot is still available
    const availableSlots = await generateAvailableSlots(doctorId, selectedDate);

    if (!availableSlots.success) {
      return { success: false, error: "Failed to check availability" };
    }

    if (!availableSlots.slots.includes(selectedTime)) {
      return { success: false, error: "This time slot is no longer available" };
    }

    // Create the appointment with the booked slot
    const appointmentRef = collection(db, "appointments");
    const appointment = {
      ...appointmentData,
      doctorId: doctorId,
      patientEmail: patientEmail,
      appointmentDate: selectedDate,
      appointmentTime: selectedTime,
      duration: "15 Min", // Set standard 15-minute duration
      status: "confirmed",
      isSlotLocked: true, // Lock the slot
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const docRef = await addDoc(appointmentRef, appointment);


    return {
      success: true,
      appointmentId: docRef.id,
      message: "Time slot successfully booked and locked",
      appointment: appointment,
    };
  } catch (error) {
    console.error("Error booking time slot:", error);
    return { success: false, error: error.message };
  }
};
