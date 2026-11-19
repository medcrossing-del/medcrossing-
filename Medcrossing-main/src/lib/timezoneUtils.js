
// Timezone utility functions using moment-timezone for accurate conversions
import moment from "moment-timezone";

// Helper function to get user's timezone (can be enhanced later)
export const getUserTimezone = () => {
  // For now, return Pakistan timezone as default
  // Later you can detect this from user profile or browser
  return "Asia/Karachi";
};

// Convert appointment time to UTC for storage
export const convertAppointmentToUTC = (appointmentDate, appointmentTime, timezone = "Asia/Karachi") => {
  try {
    // Create moment object in the specified timezone
    const appointmentMoment = moment.tz(`${appointmentDate} ${appointmentTime}`, "YYYY-MM-DD h:mm A", timezone);
    
    // Convert to UTC
    const utcMoment = appointmentMoment.clone().utc();
    
    
    return {
      utcDateTime: utcMoment.toISOString(),
      utcDate: utcMoment.format('YYYY-MM-DD'),
      utcTime: utcMoment.format('HH:mm'),
      originalTimezone: timezone,
      originalDate: appointmentDate,
      originalTime: appointmentTime
    };
  } catch (error) {
    console.error("Error converting appointment to UTC:", error);
    return null;
  }
};

// Convert UTC datetime to user's local timezone for display
export const convertUTCToUserTimezone = (utcDateTimeString, userTimezone = "Asia/Karachi") => {
  try {
    // Create moment object from UTC
    const utcMoment = moment.utc(utcDateTimeString);
    
    // Convert to user's timezone
    const localMoment = utcMoment.clone().tz(userTimezone);
    
    return {
      date: localMoment.format('MMM D, YYYY'),
      time: localMoment.format('h:mm A'),
      fullDateTime: localMoment.format(),
      displayNote: getTimezoneDisplayName(userTimezone)
    };
  } catch (error) {
    console.error("Error converting UTC to user timezone:", error);
    return {
      date: "Unknown",
      time: "Unknown",
      displayNote: "Error"
    };
  }
};

// Check if appointment is expired using UTC comparison
export const isAppointmentExpiredUTC = (utcDateTimeString, durationMinutes = 15) => {
  try {
    const appointmentUTC = moment.utc(utcDateTimeString);
    const expiryUTC = appointmentUTC.clone().add(durationMinutes, 'minutes');
    const nowUTC = moment.utc();
    
    const isExpired = nowUTC.isAfter(expiryUTC);
    
    
    return isExpired;
  } catch (error) {
    console.error("Error checking UTC expiry:", error);
    return false;
  }
};

// Check if appointment is currently active using UTC comparison
export const isAppointmentActiveUTC = (utcDateTimeString, durationMinutes = 15) => {
  try {
    const appointmentUTC = moment.utc(utcDateTimeString);
    const expiryUTC = appointmentUTC.clone().add(durationMinutes, 'minutes');
    const nowUTC = moment.utc();
    
    const isActive = nowUTC.isBetween(appointmentUTC, expiryUTC, null, '[]'); // inclusive
    
    
    return isActive;
  } catch (error) {
    console.error("Error checking UTC active status:", error);
    return false;
  }
};

// Get display name for timezone
const getTimezoneDisplayName = (timezone) => {
  const timezoneNames = {
    "Asia/Karachi": "PKT (Pakistan Time)",
    "America/New_York": "EST/EDT (US Eastern)",
    "America/Los_Angeles": "PST/PDT (US Pacific)",
    "Europe/London": "GMT/BST (UK Time)",
    "UTC": "UTC"
  };
  
  return timezoneNames[timezone] || timezone;
};

// Legacy support: Convert old appointment format to new UTC format
export const migrateAppointmentToUTC = (appointmentData) => {
  try {
    // If already has UTC data, return as-is
    if (appointmentData.appointmentDateTimeUTC) {
      return appointmentData;
    }
    
    // Convert old format to UTC
    const utcData = convertAppointmentToUTC(
      appointmentData.appointmentDate,
      appointmentData.appointmentTime,
      appointmentData.originalTimezone || "Asia/Karachi"
    );
    
    if (utcData) {
      return {
        ...appointmentData,
        appointmentDateTimeUTC: utcData.utcDateTime,
        appointmentDateUTC: utcData.utcDate,
        appointmentTimeUTC: utcData.utcTime,
        originalTimezone: utcData.originalTimezone
      };
    }
    
    return appointmentData;
  } catch (error) {
    console.error("Error migrating appointment to UTC:", error);
    return appointmentData;
  }
};
