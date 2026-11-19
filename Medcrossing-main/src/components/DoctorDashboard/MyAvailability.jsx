"use client";
import React, { useState, useEffect } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faEllipsisV, faCalendarPlus, faEdit, faTrash } from "@fortawesome/free-solid-svg-icons";
import { 
  getDoctorAvailability, 
  getDateSpecificAvailability, 
  saveDoctorAvailability,
  saveDateSpecificAvailability,
  deleteDateSpecificAvailability,
  MAX_TIME_WINDOWS_PER_DAY,
  validateDayScheduleWindows,
} from "../../lib/availability";

// Define the proper order of days for weekly schedule display
const DAYS_ORDER = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const createDefaultTimeWindow = (index = 0, overrides = {}) => ({
  id: overrides.id || `window-${index + 1}`,
  startTime: overrides.startTime || "9:00",
  startPeriod: overrides.startPeriod || "AM",
  endTime: overrides.endTime || "5:00",
  endPeriod: overrides.endPeriod || "PM",
});

const normalizeTimeWindow = (window = {}, index = 0) => ({
  id: window.id || `window-${index + 1}`,
  startTime: window.startTime || "",
  startPeriod: window.startPeriod === "PM" ? "PM" : "AM",
  endTime: window.endTime || "",
  endPeriod: window.endPeriod === "AM" ? "AM" : "PM",
});

const getNormalizedTimeWindows = (daySchedule = {}) => {
  const source = Array.isArray(daySchedule?.timeWindows)
    ? daySchedule.timeWindows
    : [];

  if (source.length > 0) {
    return source
      .map((window, index) => normalizeTimeWindow(window, index))
      .slice(0, MAX_TIME_WINDOWS_PER_DAY);
  }

  if (daySchedule?.startTime || daySchedule?.endTime) {
    return [
      normalizeTimeWindow(
        {
          id: "window-1",
          startTime: daySchedule.startTime,
          startPeriod: daySchedule.startPeriod || "AM",
          endTime: daySchedule.endTime,
          endPeriod: daySchedule.endPeriod || "PM",
        },
        0,
      ),
    ];
  }

  return [createDefaultTimeWindow(0)];
};

const syncDayWithWindows = (daySchedule = {}) => {
  const windows = getNormalizedTimeWindows(daySchedule);
  const primaryWindow = windows[0] || createDefaultTimeWindow(0);

  if (!daySchedule.enabled) {
    return {
      ...daySchedule,
      startTime: "",
      startPeriod: "AM",
      endTime: "",
      endPeriod: "PM",
      enabled: false,
      is24Hours: false,
      timeWindows: windows,
    };
  }

  if (daySchedule.is24Hours) {
    return {
      ...daySchedule,
      startTime: "12:00",
      startPeriod: "AM",
      endTime: "12:00",
      endPeriod: "AM",
      enabled: true,
      is24Hours: true,
      timeWindows: [
        {
          id: "window-1",
          startTime: "12:00",
          startPeriod: "AM",
          endTime: "12:00",
          endPeriod: "AM",
        },
      ],
    };
  }

  return {
    ...daySchedule,
    startTime: primaryWindow.startTime,
    startPeriod: primaryWindow.startPeriod,
    endTime: primaryWindow.endTime,
    endPeriod: primaryWindow.endPeriod,
    enabled: true,
    is24Hours: false,
    timeWindows: windows,
  };
};

const createDefaultDaySchedule = (enabled = true, is24Hours = true) => {
  if (!enabled) {
    return syncDayWithWindows({
      startTime: "",
      startPeriod: "AM",
      endTime: "",
      endPeriod: "PM",
      enabled: false,
      is24Hours: false,
      timeWindows: [createDefaultTimeWindow(0)],
    });
  }

  if (is24Hours) {
    return syncDayWithWindows({
      startTime: "12:00",
      startPeriod: "AM",
      endTime: "12:00",
      endPeriod: "AM",
      enabled: true,
      is24Hours: true,
      timeWindows: [
        {
          id: "window-1",
          startTime: "12:00",
          startPeriod: "AM",
          endTime: "12:00",
          endPeriod: "AM",
        },
      ],
    });
  }

  return syncDayWithWindows({
    startTime: "9:00",
    startPeriod: "AM",
    endTime: "5:00",
    endPeriod: "PM",
    enabled: true,
    is24Hours: false,
    timeWindows: [createDefaultTimeWindow(0)],
  });
};

const createDefaultWeeklySchedule = () => ({
  Monday: createDefaultDaySchedule(true, true),
  Tuesday: createDefaultDaySchedule(true, true),
  Wednesday: createDefaultDaySchedule(true, true),
  Thursday: createDefaultDaySchedule(true, true),
  Friday: createDefaultDaySchedule(true, true),
  Saturday: createDefaultDaySchedule(true, true),
  Sunday: createDefaultDaySchedule(true, true),
});

const normalizeDaySchedule = (daySchedule = {}) => ({
  ...syncDayWithWindows({
    startTime: daySchedule.startTime || "",
    startPeriod: daySchedule.startPeriod || "AM",
    endTime: daySchedule.endTime || "",
    endPeriod: daySchedule.endPeriod || "PM",
    enabled: daySchedule.enabled === true,
    is24Hours: daySchedule.is24Hours === true,
    timeWindows: getNormalizedTimeWindows(daySchedule),
  }),
});

const normalizeWeeklySchedule = (rawSchedule = {}) => {
  const defaults = createDefaultWeeklySchedule();
  const normalized = {};

  DAYS_ORDER.forEach((day) => {
    normalized[day] = {
      ...defaults[day],
      ...normalizeDaySchedule(rawSchedule[day]),
    };
  });

  return normalized;
};

const HALF_HOUR_OPTIONS = Array.from({ length: 24 }, (_, i) => {
  const hour = Math.floor(i / 2) + 1;
  const minute = i % 2 === 0 ? "00" : "30";
  return `${hour}:${minute}`;
});

const formatDateKey = (dateObj) => {
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, "0");
  const day = String(dateObj.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const MyAvailability = ({ styles }) => {
  // State for schedule management
  const [schedule, setSchedule] = useState(createDefaultWeeklySchedule());

  // Calendar state
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(null);
  const [activityFilter, setActivityFilter] = useState("Today");

  // Date-specific schedules state
  const [dateSpecificSchedules, setDateSpecificSchedules] = useState({});
  const [isEditingDate, setIsEditingDate] = useState(false);
  const [selectedDateSchedule, setSelectedDateSchedule] = useState(null);

  // Statistics state
  const [statistics, setStatistics] = useState({
    patients: 212,
    reports: 114,
    consultations: 182,
    experience: 127
  });

  // Check if a date is in the past (doctor's local timezone)
  const isPastDate = (date) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const checkDate = new Date(currentDate.getFullYear(), currentDate.getMonth(), date);
    checkDate.setHours(0, 0, 0, 0);

    return checkDate < today;
  };

  // Check if a date is today (doctor's local timezone)
  const isToday = (date) => {
    const checkDate = new Date(currentDate.getFullYear(), currentDate.getMonth(), date);
    return formatDateKey(checkDate) === formatDateKey(new Date());
  };

  // Get formatted date string
  const getDateString = (date) => {
    const dateObj = new Date(currentDate.getFullYear(), currentDate.getMonth(), date);
    return formatDateKey(dateObj);
  };

  // Get day of week for a specific date in doctor's local timezone
  const getDayOfWeek = (date) => {
    const dateObj = new Date(currentDate.getFullYear(), currentDate.getMonth(), date);
    return dateObj.toLocaleDateString('en-US', { weekday: 'long' });
  };

  // Get schedule for a specific date (date-specific or default weekly)
  const getScheduleForDate = (date) => {
    const dateString = getDateString(date);
    if (dateSpecificSchedules[dateString]) {
      return dateSpecificSchedules[dateString];
    }
    const dayOfWeek = getDayOfWeek(date);
    return schedule[dayOfWeek];
  };

  const getTimeWindows = (daySchedule = {}) =>
    getNormalizedTimeWindows(daySchedule).slice(0, MAX_TIME_WINDOWS_PER_DAY);

  const normalizeDayAfterMutation = (daySchedule = {}) =>
    normalizeDaySchedule(daySchedule);

  // Handle schedule changes for weekly template
  const handleScheduleChange = (day, field, value) => {
    setSchedule(prev => {
      const currentDay = normalizeDaySchedule(prev[day]);
      let updatedDay = {
        ...currentDay,
        [field]: value,
      };

      if (field === 'enabled' && !value) {
        updatedDay = {
          ...updatedDay,
          enabled: false,
          is24Hours: false,
          startTime: "",
          endTime: "",
          timeWindows: getTimeWindows(currentDay),
        };
      }

      if (field === 'enabled' && value) {
        updatedDay = {
          ...updatedDay,
          enabled: true,
          is24Hours: false,
          timeWindows: getTimeWindows(currentDay),
        };
      }

      if (field === 'is24Hours') {
        updatedDay = {
          ...updatedDay,
          enabled: true,
          is24Hours: value,
          timeWindows: value
            ? [
                {
                  id: 'window-1',
                  startTime: '12:00',
                  startPeriod: 'AM',
                  endTime: '12:00',
                  endPeriod: 'AM',
                },
              ]
            : (currentDay.is24Hours
              ? [createDefaultTimeWindow(0)]
              : getTimeWindows(currentDay)),
        };
      }

      return {
        ...prev,
        [day]: normalizeDayAfterMutation(updatedDay),
      };
    });
  };

  const handleWeeklyWindowChange = (day, windowIndex, field, value) => {
    setSchedule((prev) => {
      const currentDay = normalizeDaySchedule(prev[day]);
      const windows = getTimeWindows(currentDay).map((window, index) =>
        index === windowIndex
          ? {
              ...window,
              [field]: value,
            }
          : window,
      );

      return {
        ...prev,
        [day]: normalizeDayAfterMutation({
          ...currentDay,
          enabled: true,
          is24Hours: false,
          timeWindows: windows,
        }),
      };
    });
  };

  const addWeeklyTimeWindow = (day) => {
    setSchedule((prev) => {
      const currentDay = normalizeDaySchedule(prev[day]);
      const windows = getTimeWindows(currentDay);

      if (currentDay.is24Hours || windows.length >= MAX_TIME_WINDOWS_PER_DAY) {
        return prev;
      }

      return {
        ...prev,
        [day]: normalizeDayAfterMutation({
          ...currentDay,
          enabled: true,
          is24Hours: false,
          timeWindows: [...windows, createDefaultTimeWindow(windows.length)],
        }),
      };
    });
  };

  const removeWeeklyTimeWindow = (day, windowIndex) => {
    setSchedule((prev) => {
      const currentDay = normalizeDaySchedule(prev[day]);
      const windows = getTimeWindows(currentDay).filter((_, index) => index !== windowIndex);

      return {
        ...prev,
        [day]: normalizeDayAfterMutation({
          ...currentDay,
          timeWindows: windows.length > 0 ? windows : [createDefaultTimeWindow(0)],
        }),
      };
    });
  };

  // Handle date-specific schedule changes
  const handleDateSpecificScheduleChange = (field, value) => {
    setSelectedDateSchedule(prev => {
      if (!prev) return prev;

      const currentDay = normalizeDaySchedule(prev);
      let updated = {
        ...currentDay,
        [field]: value,
      };

      if (field === 'enabled' && !value) {
        updated = {
          ...updated,
          enabled: false,
          is24Hours: false,
          startTime: "",
          endTime: "",
          timeWindows: getTimeWindows(currentDay),
        };
      }

      if (field === 'enabled' && value) {
        updated = {
          ...updated,
          enabled: true,
          is24Hours: false,
          timeWindows: getTimeWindows(currentDay),
        };
      }

      if (field === 'is24Hours') {
        updated = {
          ...updated,
          enabled: true,
          is24Hours: value,
          timeWindows: value
            ? [
                {
                  id: 'window-1',
                  startTime: '12:00',
                  startPeriod: 'AM',
                  endTime: '12:00',
                  endPeriod: 'AM',
                },
              ]
            : (currentDay.is24Hours
              ? [createDefaultTimeWindow(0)]
              : getTimeWindows(currentDay)),
        };
      }

      return normalizeDayAfterMutation(updated);
    });
  };

  const handleDateSpecificWindowChange = (windowIndex, field, value) => {
    setSelectedDateSchedule((prev) => {
      if (!prev) return prev;

      const currentDay = normalizeDaySchedule(prev);
      const windows = getTimeWindows(currentDay).map((window, index) =>
        index === windowIndex
          ? {
              ...window,
              [field]: value,
            }
          : window,
      );

      return normalizeDayAfterMutation({
        ...currentDay,
        enabled: true,
        is24Hours: false,
        timeWindows: windows,
      });
    });
  };

  const addDateSpecificTimeWindow = () => {
    setSelectedDateSchedule((prev) => {
      if (!prev) return prev;

      const currentDay = normalizeDaySchedule(prev);
      const windows = getTimeWindows(currentDay);

      if (currentDay.is24Hours || windows.length >= MAX_TIME_WINDOWS_PER_DAY) {
        return prev;
      }

      return normalizeDayAfterMutation({
        ...currentDay,
        enabled: true,
        is24Hours: false,
        timeWindows: [...windows, createDefaultTimeWindow(windows.length)],
      });
    });
  };

  const removeDateSpecificTimeWindow = (windowIndex) => {
    setSelectedDateSchedule((prev) => {
      if (!prev) return prev;

      const currentDay = normalizeDaySchedule(prev);
      const windows = getTimeWindows(currentDay).filter((_, index) => index !== windowIndex);

      return normalizeDayAfterMutation({
        ...currentDay,
        timeWindows: windows.length > 0 ? windows : [createDefaultTimeWindow(0)],
      });
    });
  };

  // Handle date selection from calendar
  const handleDateSelection = (date) => {
    if (isPastDate(date)) return; // Don't allow past date selection

    setSelectedDate(date);
    const dateString = getDateString(date);

    // Get existing schedule for this date or create from template
    let scheduleForDate = dateSpecificSchedules[dateString];
    if (!scheduleForDate) {
      const dayOfWeek = getDayOfWeek(date);
      scheduleForDate = normalizeDaySchedule(schedule[dayOfWeek]);
    }

    setSelectedDateSchedule(normalizeDaySchedule(scheduleForDate));
    setIsEditingDate(true);
  };

  // Save date-specific schedule
  const saveDateSpecificSchedule = async () => {
    try {
      if (!selectedDate || !selectedDateSchedule) return;

      const normalizedSchedule = normalizeDaySchedule(selectedDateSchedule);
      const validation = validateDayScheduleWindows(normalizedSchedule, {
        label: "Selected date",
      });

      if (!validation.isValid) {
        alert("Please fix the following issues:\n" + validation.errors.join("\n"));
        return;
      }

      const dateString = getDateString(selectedDate);

      // Save to database first
      const doctorData = localStorage.getItem("userData");
      if (doctorData) {
        const doctor = JSON.parse(doctorData);
        const doctorId = doctor.uid || doctor.id;

        const result = await saveDateSpecificAvailability(
          doctorId,
          dateString,
          normalizedSchedule,
        );

        if (result.success) {
          // Update date-specific schedules (this will trigger useEffect to update weekly view)
          setDateSpecificSchedules(prev => ({
            ...prev,
            [dateString]: normalizedSchedule
          }));

          alert(`Schedule saved for ${new Date(currentDate.getFullYear(), currentDate.getMonth(), selectedDate).toLocaleDateString()}`);
          setIsEditingDate(false);
          setSelectedDate(null);
          setSelectedDateSchedule(null);
        } else {
          alert("Failed to save date-specific schedule: " + result.error);
        }
      }
    } catch (error) {
      console.error("Error saving date-specific schedule:", error);
      alert("Failed to save schedule");
    }
  };

  // Delete date-specific schedule
  const deleteDateSpecificSchedule = async () => {
    if (!selectedDate) return;

    const dateString = getDateString(selectedDate);

    // Remove from database first
    try {
      const doctorData = localStorage.getItem("userData");
      if (doctorData) {
        const doctor = JSON.parse(doctorData);
        const doctorId = doctor.uid || doctor.id;

        await deleteDateSpecificAvailability(doctorId, dateString);

        // Remove from local state (this will trigger useEffect to update weekly view)
        setDateSpecificSchedules(prev => {
          const updated = { ...prev };
          delete updated[dateString];
          return updated;
        });
      }
    } catch (error) {
      console.error("Error deleting date-specific schedule:", error);
    }

    setIsEditingDate(false);
    setSelectedDate(null);
    setSelectedDateSchedule(null);
    alert("Date-specific schedule removed. Default weekly schedule will apply.");
  };

  // Handle weekly schedule save
  const handleSaveSchedule = async () => {
    try {
      // Validate schedule before saving
      const validationErrors = [];
      const normalizedSchedule = {};

      Object.entries(schedule).forEach(([day, settings]) => {
        const normalizedDay = normalizeDaySchedule(settings);
        normalizedSchedule[day] = normalizedDay;

        const validation = validateDayScheduleWindows(normalizedDay, { label: day });
        if (!validation.isValid) {
          validationErrors.push(...validation.errors);
        }
      });

      if (validationErrors.length > 0) {
        alert("Please fix the following issues:\n" + validationErrors.join("\n"));
        return;
      }


      // Get doctor data from localStorage
      const doctorData = localStorage.getItem("userData");
      if (!doctorData) {
        alert("Doctor data not found. Please login again.");
        return;
      }

      const doctor = JSON.parse(doctorData);
      const doctorId = doctor.uid || doctor.id;

      // Save weekly schedule to database
      const result = await saveDoctorAvailability(doctorId, normalizedSchedule);

      if (result.success) {
        setSchedule(normalizeWeeklySchedule(normalizedSchedule));
        // Save schedule to local storage as backup
        localStorage.setItem('doctorSchedule', JSON.stringify({ schedule: normalizedSchedule }));
        alert("Weekly schedule template saved successfully!");
      } else {
        alert("Failed to save schedule: " + result.error);
      }
    } catch (error) {
      console.error("Error saving schedule:", error);
      alert("Failed to save schedule");
    }
  };

  // Get days in current month for calendar
  const getDaysInMonth = () => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();

    // Convert Sunday=0 to Monday=0 format
    let startingDayOfWeek = firstDay.getDay();
    startingDayOfWeek = startingDayOfWeek === 0 ? 6 : startingDayOfWeek - 1;

    const days = [];

    // Add empty cells for days before month starts
    for (let i = 0; i < startingDayOfWeek; i++) {
      days.push(null);
    }

    // Add days of the month
    for (let day = 1; day <= daysInMonth; day++) {
      days.push(day);
    }

    return days;
  };

  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];

  const navigateMonth = (direction) => {
    setCurrentDate(prev => {
      const newDate = new Date(prev);
      newDate.setMonth(prev.getMonth() + direction);
      return newDate;
    });
  };

  const timeOptions = HALF_HOUR_OPTIONS;

  // Get current week's date range based on the displayed calendar month
  const getCurrentWeekDates = () => {
    const currentWeekDates = {};

    // Get the start of the current displayed month
    const startOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
    const endOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0);

    // For each day in the current month, map it to the correct day of week
    for (let day = 1; day <= endOfMonth.getDate(); day++) {
      const date = new Date(currentDate.getFullYear(), currentDate.getMonth(), day);
      const dayName = date.toLocaleDateString('en-US', { weekday: 'long' });
      const dateString = formatDateKey(date);

      // Only include dates that have custom schedules
      if (dateSpecificSchedules[dateString]) {
        currentWeekDates[dayName] = dateString;
      }
    }

    return currentWeekDates;
  };

  // Get effective schedule (combines template with current month's custom schedules)
  const getEffectiveSchedule = (baseSchedule, dateSpecificSchedules) => {
    // Always return the base template schedule for weekly view
    // The weekly template should show the default schedule, not custom schedules
    return { ...baseSchedule };
  };

  // Load data on component mount
  useEffect(() => {
    const loadDoctorAvailability = async () => {
      const doctorData = localStorage.getItem("userData");
      if (doctorData) {
        try {
          const doctor = JSON.parse(doctorData);
          const doctorId = doctor.uid || doctor.id;

          // Load weekly schedule template and date-specific schedules
          const [result, dateSpecificResult] = await Promise.all([
            getDoctorAvailability(doctorId),
            getDateSpecificAvailability(doctorId)
          ]);

          let baseSchedule = createDefaultWeeklySchedule();

          if (result.success && result.availability.schedule) {
            baseSchedule = normalizeWeeklySchedule(result.availability.schedule);
          }

          let currentDateSpecificSchedules = {};
          if (dateSpecificResult.success) {
            currentDateSpecificSchedules = Object.entries(dateSpecificResult.schedules || {}).reduce((acc, [dateKey, daySchedule]) => {
              acc[dateKey] = normalizeDaySchedule(daySchedule);
              return acc;
            }, {});
          }

          // Set date-specific schedules
          setDateSpecificSchedules(currentDateSpecificSchedules);

          // Set effective schedule (template + current week's custom schedules)
          const effectiveSchedule = getEffectiveSchedule(baseSchedule, currentDateSpecificSchedules);
          setSchedule(effectiveSchedule);

        } catch (error) {
          console.error("Error loading doctor availability:", error);
        }
      }
    };

    loadDoctorAvailability();
  }, []);

  // Update schedule when date-specific schedules change
  useEffect(() => {
    const updateEffectiveSchedule = async () => {
      const doctorData = localStorage.getItem("userData");
      if (doctorData) {
        try {
          const doctor = JSON.parse(doctorData);
          const doctorId = doctor.uid || doctor.id;

          const result = await getDoctorAvailability(doctorId);

          let baseSchedule = createDefaultWeeklySchedule();

          if (result.success && result.availability.schedule) {
            baseSchedule = normalizeWeeklySchedule(result.availability.schedule);
          }

          // Update effective schedule
          const effectiveSchedule = getEffectiveSchedule(baseSchedule, dateSpecificSchedules);
          setSchedule(effectiveSchedule);

        } catch (error) {
          console.error("Error updating effective schedule:", error);
        }
      }
    };

    updateEffectiveSchedule();
  }, [dateSpecificSchedules]);

  return (
    <>
      <style jsx>{`
        /* Desktop styles remain unchanged */
        
        /* Global smooth scrolling */
        html {
          scroll-behavior: smooth;
        }
        
        /* Tablet and Mobile Responsive Styles */
        @media (max-width: 992px) {
          .availability-mobile-wrapper {
            padding: 0 !important;
          }
          
          body {
            overflow-x: hidden;
          }
          
          .mobile-schedule-card {
            margin-bottom: 15px;
            padding: 15px;
            background: white;
            border-radius: 12px;
            box-shadow: 0 2px 8px rgba(0,0,0,0.08);
            transition: all 0.3s ease;
          }
          
          .mobile-schedule-card:hover {
            box-shadow: 0 4px 12px rgba(0,0,0,0.12);
          }
          
          .mobile-day-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 12px;
            padding-bottom: 10px;
            border-bottom: 2px solid #f0f0f0;
          }
          
          .mobile-day-name {
            font-size: 16px;
            font-weight: 600;
            color: #333;
          }
          
          .mobile-time-row {
            display: flex;
            gap: 10px;
            margin-top: 10px;
            align-items: center;
            flex-wrap: wrap;
          }
          
          .mobile-time-group {
            flex: 1;
            min-width: 140px;
          }
          
          .mobile-time-label {
            font-size: 12px;
            color: #666;
            margin-bottom: 6px;
            font-weight: 500;
          }
          
          .schedule-table {
            display: none !important;
          }
          
          .mobile-schedule-view {
            display: block !important;
          }
        }
        
        @media (min-width: 993px) {
          .mobile-schedule-view {
            display: none !important;
          }
          
          .mobile-info-banner {
            display: none !important;
          }
        }
        
        .mobile-info-banner {
          display: none;
        }
        
        @media (max-width: 768px) {
          .availability-header {
            flex-direction: column !important;
            gap: 12px !important;
            align-items: flex-start !important;
          }
          
          .availability-header h3 {
            font-size: 18px !important;
          }
          
          .availability-buttons {
            display: flex !important;
            flex-wrap: wrap !important;
            gap: 8px !important;
            width: 100% !important;
          }
          
          .availability-buttons button {
            flex: 1 1 auto !important;
            min-width: 120px !important;
            padding: 10px 16px !important;
            font-size: 13px !important;
            border-radius: 8px !important;
            font-weight: 500 !important;
            transition: all 0.2s ease !important;
          }
          
          .availability-buttons button:active {
            transform: scale(0.98) !important;
          }
          
          .schedule-time-selects {
            display: flex !important;
            gap: 6px !important;
          }
          
          .schedule-time-selects select {
            flex: 1 !important;
            min-width: 60px !important;
            font-size: 13px !important;
            padding: 8px 6px !important;
            border-radius: 6px !important;
            border: 1.5px solid #ddd !important;
            background: white !important;
          }
          
          .calendar-header-title {
            font-size: 16px !important;
          }
          
          .calendar-grid {
            gap: 4px !important;
          }
          
          .calendar-day {
            padding: 10px 6px !important;
            font-size: 12px !important;
            min-height: 38px !important;
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
          }
          
          .legend-text {
            font-size: 11px !important;
          }
          
          .legend-item {
            margin-bottom: 8px !important;
          }
          
          .legend-item span {
            font-size: 11px !important;
          }
          
          .date-editor-grid {
            grid-template-columns: 1fr !important;
            gap: 15px !important;
          }
          
          .date-editor-grid > div {
            background: white;
            padding: 12px;
            border-radius: 8px;
            border: 1px solid #e0e0e0;
          }
          
          .mobile-schedule-card {
            padding: 12px !important;
          }
          
          .mobile-day-name {
            font-size: 15px !important;
          }
          
          .mobile-time-group {
            min-width: 120px !important;
          }
          
          .mobile-info-banner {
            display: block !important;
            background: linear-gradient(135deg, #8C181B 0%, #a52025 100%);
            color: white;
            padding: 10px 15px;
            border-radius: 8px;
            margin-bottom: 15px;
            font-size: 12px;
            text-align: center;
            box-shadow: 0 2px 6px rgba(140, 24, 27, 0.2);
          }
        }
        
        @media (max-width: 576px) {
          .availability-header h3 {
            font-size: 16px !important;
          }
          
          .availability-buttons {
            flex-direction: column !important;
          }
          
          .availability-buttons button {
            width: 100% !important;
            min-width: auto !important;
          }
          
          .mobile-schedule-card {
            padding: 10px !important;
            border-radius: 10px !important;
          }
          
          .mobile-day-name {
            font-size: 14px !important;
          }
          
          .mobile-time-group {
            min-width: 100% !important;
          }
          
          .calendar-day {
            padding: 6px 2px !important;
            font-size: 10px !important;
          }
          
          .legend-item span {
            font-size: 10px !important;
          }
          
          .schedule-time-selects select {
            font-size: 12px !important;
            padding: 7px 4px !important;
          }
          
          .mobile-info-banner {
            font-size: 11px !important;
            padding: 8px 12px !important;
          }
          
          .mobile-info-banner span:first-child {
            font-size: 14px !important;
          }
        }
        
        /* Smooth animations */
        * {
          transition: background-color 0.2s ease, border-color 0.2s ease;
        }
        
        select:focus {
          outline: none !important;
          border-color: #8C181B !important;
          box-shadow: 0 0 0 3px rgba(140, 24, 27, 0.1) !important;
        }
        
        button:hover {
          opacity: 0.9;
        }
        
        .mobile-schedule-view {
          animation: fadeIn 0.3s ease-in;
        }
        
        @keyframes fadeIn {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        
        /* Responsive Calendar Improvements */
        @media (max-width: 768px) {
          .col-lg-4 {
            margin-top: 20px;
          }
          
          .col-lg-8, .col-lg-4 {
            padding-left: 8px !important;
            padding-right: 8px !important;
          }
          
          .doctor-patient-card-mobile {
            padding: 15px !important;
          }
          
          .doctor-appointments-table-mobile {
            padding: 15px !important;
          }
        }
        
        @media (max-width: 576px) {
          .doctor-patient-card-mobile {
            padding: 12px !important;
          }
          
          .calendar-grid > div {
            min-height: 32px;
            display: flex;
            align-items: center;
            justify-content: center;
          }
        }
        
        /* Better mobile touch targets */
        @media (max-width: 768px) {
          input[type="checkbox"] {
            cursor: pointer;
            -webkit-tap-highlight-color: transparent;
          }
          
          select {
            cursor: pointer;
            -webkit-tap-highlight-color: transparent;
          }
          
          button {
            cursor: pointer;
            -webkit-tap-highlight-color: transparent;
          }
        }
      `}</style>
      {/* Availability Content */}
      <div className="row g-3 availability-mobile-wrapper">
        {/* Left Side - Schedule */}
        <div className="col-lg-8">
          <div style={styles.appointmentsTable} className="doctor-appointments-table-mobile">
            {/* Schedule Header */}
            <div
              className="availability-header"
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: "25px",
              }}
            >
              <h3
                style={{
                  fontSize: "20px",
                  fontWeight: "600",
                  color: "#333",
                  margin: 0,
                  ...styles.bold,
                }}
              >
                {isEditingDate ? 
                  `Schedule for ${new Date(currentDate.getFullYear(), currentDate.getMonth(), selectedDate).toLocaleDateString()}` :
                  "Weekly Schedule Template"
                }
              </h3>
              <div style={{ display: "flex", gap: "10px" }}>
                {isEditingDate ? (
                  <>
                    <button
                      onClick={saveDateSpecificSchedule}
                      style={{
                        padding: "8px 15px",
                        backgroundColor: "#28a745",
                        color: "white",
                        border: "none",
                        borderRadius: "4px",
                        cursor: "pointer",
                        fontSize: "14px"
                      }}
                    >
                      Save Date Schedule
                    </button>
                    <button
                      onClick={deleteDateSpecificSchedule}
                      style={{
                        padding: "8px 15px",
                        backgroundColor: "#dc3545",
                        color: "white",
                        border: "none",
                        borderRadius: "4px",
                        cursor: "pointer",
                        fontSize: "14px"
                      }}
                    >
                      Delete
                    </button>
                    <button
                      onClick={() => {
                        setIsEditingDate(false);
                        setSelectedDate(null);
                        setSelectedDateSchedule(null);
                      }}
                      style={{
                        padding: "8px 15px",
                        backgroundColor: "#6c757d",
                        color: "white",
                        border: "none",
                        borderRadius: "4px",
                        cursor: "pointer",
                        fontSize: "14px"
                      }}
                    >
                      Cancel
                    </button>
                  </>
                ) : (
                  <button
                    onClick={handleSaveSchedule}
                    style={{
                      padding: "8px 15px",
                      backgroundColor: "#8C181B",
                      color: "white",
                      border: "none",
                      borderRadius: "4px",
                      cursor: "pointer",
                      fontSize: "14px"
                    }}
                  >
                    Save Weekly Template
                  </button>
                )}
              </div>
            </div>

            {/* Mobile Info Banner */}
            {!isEditingDate && (
              <div className="mobile-info-banner">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '16px' }}>📱</span>
                  <span>Swipe cards to manage your weekly schedule</span>
                </div>
              </div>
            )}

            {/* Schedule Table */}
            <div className="schedule-table-wrapper" style={{ overflowX: "auto" }}>
              {isEditingDate ? (
                // Date-specific schedule editor
                <div style={{ padding: "20px", backgroundColor: "#f8f9fa", borderRadius: "8px" }}>
                  <h5 style={{ marginBottom: "20px", color: "#8C181B" }}>
                    Edit Schedule for {getDayOfWeek(selectedDate)}
                  </h5>

                  <div className="date-editor-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "20px", alignItems: "center" }}>
                    <div>
                      <label style={{ fontWeight: "600", marginBottom: "8px", display: "block" }}>Start Time</label>
                      {selectedDateSchedule?.enabled && !selectedDateSchedule?.is24Hours ? (
                        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                          {getTimeWindows(selectedDateSchedule).map((timeWindow, index) => (
                            <div key={`date-start-${timeWindow.id || index}`} className="schedule-time-selects" style={{ display: "flex", gap: "5px", alignItems: "center" }}>
                              <span style={{ minWidth: "20px", fontSize: "12px", color: "#666" }}>{index + 1}.</span>
                              <select
                                value={timeWindow.startTime}
                                onChange={(e) => handleDateSpecificWindowChange(index, 'startTime', e.target.value)}
                                style={{
                                  border: "1px solid #ddd",
                                  borderRadius: "4px",
                                  padding: "8px",
                                  fontSize: "14px"
                                }}
                              >
                                <option value="">Select</option>
                                {timeOptions.map(time => (
                                  <option key={time} value={time}>{time}</option>
                                ))}
                              </select>
                              <select
                                value={timeWindow.startPeriod}
                                onChange={(e) => handleDateSpecificWindowChange(index, 'startPeriod', e.target.value)}
                                style={{
                                  border: "1px solid #ddd",
                                  borderRadius: "4px",
                                  padding: "8px",
                                  fontSize: "14px"
                                }}
                              >
                                <option value="AM">AM</option>
                                <option value="PM">PM</option>
                              </select>
                            </div>
                          ))}
                        </div>
                      ) : selectedDateSchedule?.enabled && selectedDateSchedule?.is24Hours ? (
                        <span style={{ color: "#28a745", fontWeight: "600" }}>24 Hours (12:00 AM - 11:30 PM)</span>
                      ) : (
                        <span style={{ color: "#999" }}>Not Available</span>
                      )}
                    </div>

                    <div>
                      <label style={{ fontWeight: "600", marginBottom: "8px", display: "block" }}>End Time</label>
                      {selectedDateSchedule?.enabled && !selectedDateSchedule?.is24Hours ? (
                        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                          {getTimeWindows(selectedDateSchedule).map((timeWindow, index) => (
                            <div key={`date-end-${timeWindow.id || index}`} className="schedule-time-selects" style={{ display: "flex", gap: "5px", alignItems: "center" }}>
                              <span style={{ minWidth: "20px", fontSize: "12px", color: "#666" }}>{index + 1}.</span>
                              <select
                                value={timeWindow.endTime}
                                onChange={(e) => handleDateSpecificWindowChange(index, 'endTime', e.target.value)}
                                style={{
                                  border: "1px solid #ddd",
                                  borderRadius: "4px",
                                  padding: "8px",
                                  fontSize: "14px"
                                }}
                              >
                                <option value="">Select</option>
                                {timeOptions.map(time => (
                                  <option key={time} value={time}>{time}</option>
                                ))}
                              </select>
                              <select
                                value={timeWindow.endPeriod}
                                onChange={(e) => handleDateSpecificWindowChange(index, 'endPeriod', e.target.value)}
                                style={{
                                  border: "1px solid #ddd",
                                  borderRadius: "4px",
                                  padding: "8px",
                                  fontSize: "14px"
                                }}
                              >
                                <option value="AM">AM</option>
                                <option value="PM">PM</option>
                              </select>
                            </div>
                          ))}
                        </div>
                      ) : selectedDateSchedule?.enabled && selectedDateSchedule?.is24Hours ? (
                        <span style={{ color: "#28a745", fontWeight: "600" }}>24 Hours (12:00 AM - 11:30 PM)</span>
                      ) : (
                        <span style={{ color: "#999" }}>Not Available</span>
                      )}
                    </div>

                    <div>
                      <label style={{ fontWeight: "600", marginBottom: "8px", display: "block" }}>Status</label>
                      <label style={{ display: "flex", alignItems: "center", cursor: "pointer" }}>
                        <input
                          type="checkbox"
                          checked={selectedDateSchedule?.enabled || false}
                          onChange={(e) => handleDateSpecificScheduleChange('enabled', e.target.checked)}
                          style={{
                            accentColor: "#8C181B",
                            width: "16px",
                            height: "16px",
                            marginRight: "8px"
                          }}
                        />
                        <span>{selectedDateSchedule?.enabled ? "Available" : "Not Available"}</span>
                      </label>
                      <label style={{ display: "flex", alignItems: "center", cursor: "pointer", marginTop: "10px" }}>
                        <input
                          type="checkbox"
                          checked={selectedDateSchedule?.is24Hours || false}
                          onChange={(e) => handleDateSpecificScheduleChange('is24Hours', e.target.checked)}
                          disabled={!selectedDateSchedule?.enabled}
                          style={{
                            accentColor: "#0d6efd",
                            width: "16px",
                            height: "16px",
                            marginRight: "8px"
                          }}
                        />
                        <span style={{ color: selectedDateSchedule?.enabled ? "#333" : "#999" }}>24 Hours</span>
                      </label>
                      {selectedDateSchedule?.enabled && !selectedDateSchedule?.is24Hours && (
                        <div style={{ marginTop: "12px", display: "flex", flexDirection: "column", gap: "8px" }}>
                          <button
                            onClick={addDateSpecificTimeWindow}
                            disabled={getTimeWindows(selectedDateSchedule).length >= MAX_TIME_WINDOWS_PER_DAY}
                            style={{
                              padding: "6px 10px",
                              backgroundColor: "#8C181B",
                              color: "#fff",
                              border: "none",
                              borderRadius: "4px",
                              fontSize: "12px",
                              cursor: getTimeWindows(selectedDateSchedule).length >= MAX_TIME_WINDOWS_PER_DAY ? "not-allowed" : "pointer",
                              opacity: getTimeWindows(selectedDateSchedule).length >= MAX_TIME_WINDOWS_PER_DAY ? 0.6 : 1,
                            }}
                          >
                            + Add Timing
                          </button>
                          {getTimeWindows(selectedDateSchedule).map((timeWindow, index) => (
                            index > 0 ? (
                              <button
                                key={`date-remove-${timeWindow.id || index}`}
                                onClick={() => removeDateSpecificTimeWindow(index)}
                                style={{
                                  padding: "6px 10px",
                                  backgroundColor: "#f8d7da",
                                  color: "#842029",
                                  border: "1px solid #f5c2c7",
                                  borderRadius: "4px",
                                  fontSize: "12px",
                                  cursor: "pointer",
                                  textAlign: "left",
                                }}
                              >
                                Remove Window {index + 1}
                              </button>
                            ) : null
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                // Weekly schedule template table
                <table
                  className="table table-borderless schedule-table"
                  style={{ marginBottom: 0 }}
                >
                  <thead>
                    <tr style={{ borderBottom: "2px solid #f0f0f0" }}>
                      <th
                        style={{
                          fontSize: "14px",
                          fontWeight: "600",
                          color: "#333",
                          padding: "12px 8px",
                          ...styles.bold,
                        }}
                      >
                        Day
                      </th>
                      <th
                        style={{
                          fontSize: "14px",
                          fontWeight: "600",
                          color: "#333",
                          padding: "12px 8px",
                          ...styles.bold,
                        }}
                      >
                        Start Time
                      </th>
                      <th
                        style={{
                          fontSize: "14px",
                          fontWeight: "600",
                          color: "#333",
                          padding: "12px 8px",
                          ...styles.bold,
                        }}
                      >
                        End Time
                      </th>
                      <th
                        style={{
                          fontSize: "14px",
                          fontWeight: "600",
                          color: "#333",
                          padding: "12px 8px",
                          ...styles.bold,
                        }}
                      >
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {DAYS_ORDER.map((day) => {
                      const settings = schedule[day];
                      // Check if this day has any custom schedule in the current month
                      const endOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0);
                      let hasCustomScheduleThisMonth = false;

                      // Check all dates in current month for this specific day of week
                      for (let dayNum = 1; dayNum <= endOfMonth.getDate(); dayNum++) {
                        const date = new Date(currentDate.getFullYear(), currentDate.getMonth(), dayNum);
                        const dayName = date.toLocaleDateString('en-US', { weekday: 'long' });
                        const dateString = formatDateKey(date);

                        if (dayName === day && dateSpecificSchedules[dateString]) {
                          hasCustomScheduleThisMonth = true;
                        }
                      }

                      const displaySchedule = normalizeDaySchedule(settings);
                      const displayWindows = getTimeWindows(displaySchedule);

                      return (
                        <tr key={day} style={{ 
                          borderBottom: "1px solid #f8f8f8",
                          backgroundColor: hasCustomScheduleThisMonth ? "#f0f8ff" : "transparent"
                        }}>
                          <td
                            style={{
                              fontSize: "14px",
                              color: "#333",
                              padding: "15px 8px",
                              ...styles.subheading,
                              position: "relative"
                            }}
                          >
                            {day.substring(0, 3)}
                            {hasCustomScheduleThisMonth && (
                              <>
                                <div
                                  style={{
                                    position: "absolute",
                                    top: "5px",
                                    right: "5px",
                                    width: "8px",
                                    height: "8px",
                                    backgroundColor: "#28a745",
                                    borderRadius: "50%",
                                    title: "Custom schedule active for this day"
                                  }}
                                />
                                <div
                                  style={{
                                    fontSize: "10px",
                                    color: "#28a745",
                                    fontWeight: "600",
                                    marginTop: "2px"
                                  }}
                                >
                                  Custom
                                </div>
                              </>
                            )}
                          </td>
                        <td
                          style={{
                            fontSize: "14px",
                            color: "#333",
                            padding: "15px 8px",
                          }}
                        >
                          {displaySchedule.enabled && !displaySchedule.is24Hours ? (
                            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                              {displayWindows.map((timeWindow, index) => (
                                <div key={`${day}-start-${timeWindow.id || index}`} className="schedule-time-selects" style={{ display: "flex", gap: "5px", alignItems: "center" }}>
                                  <span style={{ minWidth: "20px", fontSize: "12px", color: "#666" }}>{index + 1}.</span>
                                  <select
                                    value={timeWindow.startTime}
                                    onChange={(e) => handleWeeklyWindowChange(day, index, 'startTime', e.target.value)}
                                    style={{
                                      border: "1px solid #ddd",
                                      borderRadius: "4px",
                                      padding: "5px 8px",
                                      fontSize: "14px",
                                      backgroundColor: "#fff",
                                      minWidth: "70px",
                                      ...styles.subheading,
                                    }}
                                  >
                                    <option value="">Select</option>
                                    {timeOptions.map(time => (
                                      <option key={time} value={time}>{time}</option>
                                    ))}
                                  </select>
                                  <select
                                    value={timeWindow.startPeriod}
                                    onChange={(e) => handleWeeklyWindowChange(day, index, 'startPeriod', e.target.value)}
                                    style={{
                                      border: "1px solid #ddd",
                                      borderRadius: "4px",
                                      padding: "5px 8px",
                                      fontSize: "14px",
                                      backgroundColor: "#fff",
                                      minWidth: "60px",
                                      ...styles.subheading,
                                    }}
                                  >
                                    <option value="AM">AM</option>
                                    <option value="PM">PM</option>
                                  </select>
                                </div>
                              ))}
                            </div>
                          ) : displaySchedule.enabled && displaySchedule.is24Hours ? (
                            <div
                              style={{
                                backgroundColor: "#e8f5e8",
                                color: "#1b5e20",
                                padding: "5px 10px",
                                borderRadius: "4px",
                                fontSize: "12px",
                                textAlign: "center",
                                ...styles.subheading,
                              }}
                            >
                              24 Hours
                            </div>
                          ) : (
                            <div
                              style={{
                                backgroundColor: "#fce4ec",
                                color: "#ad1457",
                                padding: "5px 10px",
                                borderRadius: "4px",
                                fontSize: "12px",
                                textAlign: "center",
                                ...styles.subheading,
                              }}
                            >
                              Not Available
                            </div>
                          )}
                        </td>
                        <td
                          style={{
                            fontSize: "14px",
                            color: "#333",
                            padding: "15px 8px",
                          }}
                        >
                          {displaySchedule.enabled && !displaySchedule.is24Hours ? (
                            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                              {displayWindows.map((timeWindow, index) => (
                                <div key={`${day}-end-${timeWindow.id || index}`} className="schedule-time-selects" style={{ display: "flex", gap: "5px", alignItems: "center" }}>
                                  <span style={{ minWidth: "20px", fontSize: "12px", color: "#666" }}>{index + 1}.</span>
                                  <select
                                    value={timeWindow.endTime}
                                    onChange={(e) => handleWeeklyWindowChange(day, index, 'endTime', e.target.value)}
                                    style={{
                                      border: "1px solid #ddd",
                                      borderRadius: "4px",
                                      padding: "5px 8px",
                                      fontSize: "14px",
                                      backgroundColor: "#fff",
                                      minWidth: "70px",
                                      ...styles.subheading,
                                    }}
                                  >
                                    <option value="">Select</option>
                                    {timeOptions.map(time => (
                                      <option key={time} value={time}>{time}</option>
                                    ))}
                                  </select>
                                  <select
                                    value={timeWindow.endPeriod}
                                    onChange={(e) => handleWeeklyWindowChange(day, index, 'endPeriod', e.target.value)}
                                    style={{
                                      border: "1px solid #ddd",
                                      borderRadius: "4px",
                                      padding: "5px 8px",
                                      fontSize: "14px",
                                      backgroundColor: "#fff",
                                      minWidth: "60px",
                                      ...styles.subheading,
                                    }}
                                  >
                                    <option value="AM">AM</option>
                                    <option value="PM">PM</option>
                                  </select>
                                </div>
                              ))}
                            </div>
                          ) : displaySchedule.enabled && displaySchedule.is24Hours ? (
                            <div
                              style={{
                                backgroundColor: "#e8f5e8",
                                color: "#1b5e20",
                                padding: "5px 10px",
                                borderRadius: "4px",
                                fontSize: "12px",
                                textAlign: "center",
                                ...styles.subheading,
                              }}
                            >
                              24 Hours
                            </div>
                          ) : (
                            <div
                              style={{
                                backgroundColor: "#fce4ec",
                                color: "#ad1457",
                                padding: "5px 10px",
                                borderRadius: "4px",
                                fontSize: "12px",
                                textAlign: "center",
                                ...styles.subheading,
                              }}
                            >
                              Not Available
                            </div>
                          )}
                        </td>
                        <td
                          style={{
                            fontSize: "14px",
                            color: "#333",
                            padding: "15px 8px",
                          }}
                        >
                          <label
                            style={{
                              display: "flex",
                              alignItems: "center",
                              cursor: "pointer",
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={displaySchedule.enabled}
                              onChange={(e) => handleScheduleChange(day, 'enabled', e.target.checked)}
                              style={{
                                accentColor: displaySchedule.enabled ? "#8C181B" : "#ccc",
                                width: "16px",
                                height: "16px",
                                marginRight: "8px",
                              }}
                            />
                            <span style={{ 
                              color: displaySchedule.enabled ? "#333" : "#999", 
                              ...styles.subheading 
                            }}>
                              {displaySchedule.enabled ? "Enable" : "Disable"}
                            </span>
                          </label>
                          <label
                            style={{
                              display: "flex",
                              alignItems: "center",
                              cursor: displaySchedule.enabled ? "pointer" : "not-allowed",
                              marginTop: "8px",
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={displaySchedule.is24Hours || false}
                              onChange={(e) => handleScheduleChange(day, 'is24Hours', e.target.checked)}
                              disabled={!displaySchedule.enabled}
                              style={{
                                accentColor: "#0d6efd",
                                width: "16px",
                                height: "16px",
                                marginRight: "8px",
                              }}
                            />
                            <span style={{ color: displaySchedule.enabled ? "#333" : "#999", ...styles.subheading }}>
                              24 Hours
                            </span>
                          </label>
                          {displaySchedule.enabled && !displaySchedule.is24Hours && (
                            <div style={{ marginTop: "10px", display: "flex", flexDirection: "column", gap: "6px" }}>
                              <button
                                onClick={() => addWeeklyTimeWindow(day)}
                                disabled={displayWindows.length >= MAX_TIME_WINDOWS_PER_DAY}
                                style={{
                                  padding: "5px 8px",
                                  backgroundColor: "#8C181B",
                                  color: "#fff",
                                  border: "none",
                                  borderRadius: "4px",
                                  fontSize: "11px",
                                  cursor: displayWindows.length >= MAX_TIME_WINDOWS_PER_DAY ? "not-allowed" : "pointer",
                                  opacity: displayWindows.length >= MAX_TIME_WINDOWS_PER_DAY ? 0.6 : 1,
                                  textAlign: "left",
                                }}
                              >
                                + Add Timing
                              </button>
                              {displayWindows.map((timeWindow, index) => (
                                index > 0 ? (
                                  <button
                                    key={`${day}-remove-${timeWindow.id || index}`}
                                    onClick={() => removeWeeklyTimeWindow(day, index)}
                                    style={{
                                      padding: "5px 8px",
                                      backgroundColor: "#f8d7da",
                                      color: "#842029",
                                      border: "1px solid #f5c2c7",
                                      borderRadius: "4px",
                                      fontSize: "11px",
                                      cursor: "pointer",
                                      textAlign: "left",
                                    }}
                                  >
                                    Remove Window {index + 1}
                                  </button>
                                ) : null
                              ))}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  </tbody>
                </table>
              )}
              
              {/* Mobile Card View - Only visible on mobile/tablet */}
              {!isEditingDate && (
                <div className="mobile-schedule-view" style={{ display: 'none' }}>
                  {DAYS_ORDER.map((day) => {
                    const settings = schedule[day];
                    const endOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0);
                    let hasCustomScheduleThisMonth = false;

                    for (let dayNum = 1; dayNum <= endOfMonth.getDate(); dayNum++) {
                      const date = new Date(currentDate.getFullYear(), currentDate.getMonth(), dayNum);
                      const dayName = date.toLocaleDateString('en-US', { weekday: 'long' });
                      const dateString = formatDateKey(date);

                      if (dayName === day && dateSpecificSchedules[dateString]) {
                        hasCustomScheduleThisMonth = true;
                      }
                    }

                    const displaySchedule = normalizeDaySchedule(settings);
                    const displayWindows = getTimeWindows(displaySchedule);

                    return (
                      <div key={day} className="mobile-schedule-card">
                        <div className="mobile-day-header">
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span className="mobile-day-name">{day}</span>
                            {hasCustomScheduleThisMonth && (
                              <span style={{
                                fontSize: '10px',
                                backgroundColor: '#28a745',
                                color: 'white',
                                padding: '2px 8px',
                                borderRadius: '12px',
                                fontWeight: '500'
                              }}>Custom</span>
                            )}
                          </div>
                          <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer', gap: '6px' }}>
                            <input
                              type="checkbox"
                              checked={displaySchedule.enabled}
                              onChange={(e) => handleScheduleChange(day, 'enabled', e.target.checked)}
                              style={{
                                accentColor: "#8C181B",
                                width: "18px",
                                height: "18px",
                              }}
                            />
                            <span style={{ 
                              fontSize: '13px',
                              color: displaySchedule.enabled ? "#28a745" : "#999",
                              fontWeight: '600'
                            }}>
                              {displaySchedule.enabled ? "Available" : "Off"}
                            </span>
                          </label>
                        </div>

                        {displaySchedule.enabled ? (
                          <div className="mobile-time-row">
                            <div className="mobile-time-group">
                              <div className="mobile-time-label">Start Time</div>
                              {!displaySchedule.is24Hours ? <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                                {displayWindows.map((timeWindow, index) => (
                                  <div key={`${day}-mobile-start-${timeWindow.id || index}`} className="schedule-time-selects" style={{ display: "flex", gap: "5px", alignItems: "center" }}>
                                    <span style={{ minWidth: "16px", fontSize: "11px", color: "#666" }}>{index + 1}.</span>
                                    <select
                                      value={timeWindow.startTime}
                                      onChange={(e) => handleWeeklyWindowChange(day, index, 'startTime', e.target.value)}
                                      style={{
                                        border: "1.5px solid #ddd",
                                        borderRadius: "6px",
                                        padding: "8px",
                                        fontSize: "13px",
                                        backgroundColor: "#fff",
                                        width: '100%'
                                      }}
                                    >
                                      <option value="">Select</option>
                                      {timeOptions.map(time => (
                                        <option key={time} value={time}>{time}</option>
                                      ))}
                                    </select>
                                    <select
                                      value={timeWindow.startPeriod}
                                      onChange={(e) => handleWeeklyWindowChange(day, index, 'startPeriod', e.target.value)}
                                      style={{
                                        border: "1.5px solid #ddd",
                                        borderRadius: "6px",
                                        padding: "8px",
                                        fontSize: "13px",
                                        backgroundColor: "#fff",
                                        width: '70px'
                                      }}
                                    >
                                      <option value="AM">AM</option>
                                      <option value="PM">PM</option>
                                    </select>
                                  </div>
                                ))}
                              </div> : (
                                <div style={{ fontSize: "12px", color: "#1b5e20", fontWeight: "600" }}>24 Hours</div>
                              )}
                            </div>

                            <div className="mobile-time-group">
                              <div className="mobile-time-label">End Time</div>
                              {!displaySchedule.is24Hours ? <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                                {displayWindows.map((timeWindow, index) => (
                                  <div key={`${day}-mobile-end-${timeWindow.id || index}`} className="schedule-time-selects" style={{ display: "flex", gap: "5px", alignItems: "center" }}>
                                    <span style={{ minWidth: "16px", fontSize: "11px", color: "#666" }}>{index + 1}.</span>
                                    <select
                                      value={timeWindow.endTime}
                                      onChange={(e) => handleWeeklyWindowChange(day, index, 'endTime', e.target.value)}
                                      style={{
                                        border: "1.5px solid #ddd",
                                        borderRadius: "6px",
                                        padding: "8px",
                                        fontSize: "13px",
                                        backgroundColor: "#fff",
                                        width: '100%'
                                      }}
                                    >
                                      <option value="">Select</option>
                                      {timeOptions.map(time => (
                                        <option key={time} value={time}>{time}</option>
                                      ))}
                                    </select>
                                    <select
                                      value={timeWindow.endPeriod}
                                      onChange={(e) => handleWeeklyWindowChange(day, index, 'endPeriod', e.target.value)}
                                      style={{
                                        border: "1.5px solid #ddd",
                                        borderRadius: "6px",
                                        padding: "8px",
                                        fontSize: "13px",
                                        backgroundColor: "#fff",
                                        width: '70px'
                                      }}
                                    >
                                      <option value="AM">AM</option>
                                      <option value="PM">PM</option>
                                    </select>
                                  </div>
                                ))}
                              </div> : (
                                <div style={{ fontSize: "12px", color: "#1b5e20", fontWeight: "600" }}>12:00 AM - 11:30 PM</div>
                              )}
                            </div>
                            <div style={{ width: "100%", marginTop: "8px" }}>
                              <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer" }}>
                                <input
                                  type="checkbox"
                                  checked={displaySchedule.is24Hours || false}
                                  onChange={(e) => handleScheduleChange(day, 'is24Hours', e.target.checked)}
                                  style={{ accentColor: "#0d6efd", width: "16px", height: "16px" }}
                                />
                                <span style={{ fontSize: "12px", fontWeight: "600", color: "#333" }}>Enable 24 Hours</span>
                              </label>
                              {!displaySchedule.is24Hours && (
                                <div style={{ marginTop: "8px", display: "flex", flexDirection: "column", gap: "6px" }}>
                                  <button
                                    onClick={() => addWeeklyTimeWindow(day)}
                                    disabled={displayWindows.length >= MAX_TIME_WINDOWS_PER_DAY}
                                    style={{
                                      padding: "6px 10px",
                                      backgroundColor: "#8C181B",
                                      color: "#fff",
                                      border: "none",
                                      borderRadius: "6px",
                                      fontSize: "12px",
                                      cursor: displayWindows.length >= MAX_TIME_WINDOWS_PER_DAY ? "not-allowed" : "pointer",
                                      opacity: displayWindows.length >= MAX_TIME_WINDOWS_PER_DAY ? 0.6 : 1,
                                      textAlign: "left",
                                    }}
                                  >
                                    + Add Timing
                                  </button>
                                  {displayWindows.map((timeWindow, index) => (
                                    index > 0 ? (
                                      <button
                                        key={`${day}-mobile-remove-${timeWindow.id || index}`}
                                        onClick={() => removeWeeklyTimeWindow(day, index)}
                                        style={{
                                          padding: "6px 10px",
                                          backgroundColor: "#f8d7da",
                                          color: "#842029",
                                          border: "1px solid #f5c2c7",
                                          borderRadius: "6px",
                                          fontSize: "12px",
                                          cursor: "pointer",
                                          textAlign: "left",
                                        }}
                                      >
                                        Remove Window {index + 1}
                                      </button>
                                    ) : null
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        ) : (
                          <div style={{
                            backgroundColor: "#fff3f3",
                            color: "#ad1457",
                            padding: "12px",
                            borderRadius: "8px",
                            fontSize: "13px",
                            textAlign: "center",
                            fontWeight: '500',
                            border: '1px dashed #ad1457'
                          }}>
                            Not Available on this day
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Side - Calendar, Activity and Statistics */}
        <div className="col-lg-4">
          <div style={styles.patientCard} className="doctor-patient-card-mobile">
            {/* Calendar Header */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: "20px",
              }}
            >
              <h4
                className="calendar-header-title"
                style={{
                  fontSize: "18px",
                  fontWeight: "600",
                  color: "#8C181B",
                  margin: 0,
                  ...styles.bold,
                }}
              >
                {monthNames[currentDate.getMonth()]} {currentDate.getFullYear()}
              </h4>
              <div style={{ display: "flex", gap: "10px" }}>
                <button
                  onClick={() => navigateMonth(-1)}
                  style={{
                    background: "none",
                    border: "none",
                    fontSize: "16px",
                    color: "#666",
                    cursor: "pointer",
                  }}
                >
                  &#8249;
                </button>
                <button
                  onClick={() => navigateMonth(1)}
                  style={{
                    background: "none",
                    border: "none",
                    fontSize: "16px",
                    color: "#666",
                    cursor: "pointer",
                  }}
                >
                  &#8250;
                </button>
              </div>
            </div>

            {/* Calendar */}
            <div style={{ marginBottom: "30px" }}>
              {/* Calendar Header Days */}
              <div
                className="calendar-grid"
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(7, 1fr)",
                  gap: "5px",
                  marginBottom: "10px",
                }}
              >
                {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((day, index) => (
                  <div
                    key={index}
                    className="calendar-day"
                    style={{
                      padding: "8px",
                      textAlign: "center",
                      fontSize: "12px",
                      fontWeight: "600",
                      color: "#666",
                      ...styles.bold,
                    }}
                  >
                    {day}
                  </div>
                ))}
              </div>

              {/* Calendar Dates */}
              <div
                className="calendar-grid"
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(7, 1fr)",
                  gap: "5px",
                }}
              >
                {getDaysInMonth().map((date, index) => {
                  if (!date) {
                    return <div key={index}></div>;
                  }

                  const isPast = isPastDate(date);
                  const isCurrentDay = isToday(date);
                  const isSelected = selectedDate === date;
                  const hasCustomSchedule = dateSpecificSchedules[getDateString(date)];
                  const daySchedule = getScheduleForDate(date);

                  return (
                    <div
                      key={index}
                      className="calendar-day"
                      style={{
                        padding: "8px",
                        textAlign: "center",
                        fontSize: "14px",
                        borderRadius: "50%",
                        cursor: isPast ? "not-allowed" : "pointer",
                        backgroundColor: isSelected ? "#8C181B" : (isCurrentDay ? "#e3f2fd" : "transparent"),
                        color: isPast ? "#ccc" : (isSelected ? "#fff" : (isCurrentDay ? "#1976d2" : "#333")),
                        fontWeight: isSelected || isCurrentDay ? "600" : "400",
                        position: "relative",
                        border: hasCustomSchedule ? "2px solid #28a745" : (daySchedule?.enabled ? "1px solid #8C181B" : "1px solid transparent"),
                        opacity: isPast ? 0.5 : 1,
                        textDecoration: isPast ? "line-through" : "none",
                        ...styles.subheading,
                      }}
                      onClick={() => !isPast && handleDateSelection(date)}
                      title={
                        isPast ? "Past date - cannot modify" :
                        hasCustomSchedule ? "Custom schedule set" :
                        daySchedule?.enabled ? "Available (using weekly template)" :
                        "Not available"
                      }
                    >
                      {date}
                      {hasCustomSchedule && (
                        <div
                          style={{
                            position: "absolute",
                            top: "-2px",
                            right: "-2px",
                            width: "8px",
                            height: "8px",
                            backgroundColor: "#28a745",
                            borderRadius: "50%",
                          }}
                        />
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Calendar Legend */}
              <div className="legend-text" style={{ marginTop: "15px", fontSize: "12px" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
                  <div className="legend-item" style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <div style={{ width: "12px", height: "12px", backgroundColor: "#8C181B", borderRadius: "50%" }}></div>
                    <span>Selected Date</span>
                  </div>
                  <div className="legend-item" style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <div style={{ width: "12px", height: "12px", border: "2px solid #28a745", borderRadius: "50%" }}></div>
                    <span>Custom Schedule</span>
                  </div>
                  <div className="legend-item" style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <div style={{ width: "12px", height: "12px", border: "1px solid #8C181B", borderRadius: "50%" }}></div>
                    <span>Available (Template)</span>
                  </div>
                  <div className="legend-item" style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <div style={{ width: "12px", height: "12px", backgroundColor: "#ccc", borderRadius: "50%", opacity: 0.5 }}></div>
                    <span>Past Dates</span>
                  </div>
                </div>

                {/* Weekly Schedule Legend */}
                <div style={{ marginTop: "15px", padding: "10px", backgroundColor: "#f8f9fa", borderRadius: "6px" }}>
                  <div style={{ fontWeight: "600", marginBottom: "8px", color: "#333" }}>Weekly Schedule Notes:</div>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "5px" }}>
                    <div style={{ width: "8px", height: "8px", backgroundColor: "#28a745", borderRadius: "50%" }}></div>
                    <span style={{ color: "#666" }}>Custom schedule active (shows custom times)</span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "5px" }}>
                    <div style={{ width: "12px", height: "8px", backgroundColor: "#f0f8ff", border: "1px solid #ccc" }}></div>
                    <span style={{ color: "#666" }}>Row with custom schedule</span>
                  </div>
                  <span style={{ color: "#666", fontSize: "11px" }}>
                    * Weekly template now shows actual custom times when set for specific dates
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default MyAvailability;