// Utility functions for managing expired meetings with proper timezone handling
import { collection, query, where, getDocs, updateDoc, doc } from "firebase/firestore";
import { db } from "./firebase";
import { convertAppointmentToUTC, isAppointmentExpiredUTC, isAppointmentActiveUTC, migrateAppointmentToUTC } from "./timezoneUtils";

const resolveTerminalOutcomeFromParticipation = (appointmentData = {}) => {
  const doctorJoined = Boolean(appointmentData?.doctorJoinedAt);
  const patientJoined = Boolean(appointmentData?.patientJoinedAt);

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

// Check if a meeting is expired based on appointment time and duration (UTC comparison)
export const isMeetingExpired = (appointmentDate, appointmentTime, duration = "15 Min", appointmentData = null) => {
  try {
    if (!appointmentDate || !appointmentTime || appointmentDate === "unknown" || appointmentTime === "unknown") {
      return false;
    }

    // Extract duration in minutes
    const durationInMinutes = parseInt(duration.match(/\d+/)?.[0] || "15");

    // Check if we have UTC data available (new format)
    if (appointmentData?.appointmentDateTimeUTC) {
      return isAppointmentExpiredUTC(appointmentData.appointmentDateTimeUTC, durationInMinutes);
    }

    // Legacy support: convert to UTC first
    const utcData = convertAppointmentToUTC(appointmentDate, appointmentTime, "Asia/Karachi");

    if (utcData) {
      return isAppointmentExpiredUTC(utcData.utcDateTime, durationInMinutes);
    }

    console.error("Failed to convert appointment to UTC for expiry check");
    return false;
  } catch (error) {
    console.error("Error checking if meeting is expired:", error);
    return false;
  }
};

// Check if a meeting is currently active (within the appointment time window) - UTC comparison
export const isMeetingActive = (appointmentDate, appointmentTime, duration = "15 Min", appointmentData = null) => {
  try {
    if (!appointmentDate || !appointmentTime || appointmentDate === "unknown" || appointmentTime === "unknown") {
      return false;
    }

    // Extract duration in minutes
    const durationInMinutes = parseInt(duration.match(/\d+/)?.[0] || "15");

    // Check if we have UTC data available (new format)
    if (appointmentData?.appointmentDateTimeUTC) {
      return isAppointmentActiveUTC(appointmentData.appointmentDateTimeUTC, durationInMinutes);
    }

    // Legacy support: convert to UTC first
    const utcData = convertAppointmentToUTC(appointmentDate, appointmentTime, "Asia/Karachi");

    if (utcData) {
      return isAppointmentActiveUTC(utcData.utcDateTime, durationInMinutes);
    }

    console.error("Failed to convert appointment to UTC for active check");
    return false;
  } catch (error) {
    console.error("Error checking if meeting is active:", error);
    return false;
  }
};

// Helper function to convert local time to UTC (legacy support)
export const convertToUTC = (appointmentDate, appointmentTime, timezone = "Asia/Karachi") => {
  const utcData = convertAppointmentToUTC(appointmentDate, appointmentTime, timezone);
  return utcData ? new Date(utcData.utcDateTime) : null;
};

// Helper function to convert UTC to local timezone for display (legacy support)
export const convertUTCToLocal = (utcDateTime, timezone = "Asia/Karachi") => {
  try {
    const { convertUTCToUserTimezone } = require('./timezoneUtils');
    const displayData = convertUTCToUserTimezone(utcDateTime.toISOString(), timezone);

    // Convert back to Date object for backward compatibility
    const localDate = new Date(utcDateTime);
    if (timezone === "Asia/Karachi") {
      // Add 5 hours for Pakistan time
      localDate.setHours(localDate.getHours() + 5);
    }

    return localDate;
  } catch (error) {
    console.error("Error converting UTC to local:", error);
    return utcDateTime;
  }
};

// Update expired meetings in the database
export const updateExpiredMeetings = async (patientEmail) => {
  try {

    const appointmentsRef = collection(db, "appointments");
    const q = query(
      appointmentsRef,
      where("patientEmail", "==", patientEmail),
      where("status", "in", ["confirmed", "scheduled", "in-progress"])
    );

    const querySnapshot = await getDocs(q);
    const terminalUpdates = [];

    for (const docSnapshot of querySnapshot.docs) {
      const appointmentData = docSnapshot.data();

      // Only check meetings that have meetLink or eventUrl (actual meetings)
      if ((appointmentData.meetLink || appointmentData.eventUrl)) {

        // Migrate old format to include UTC data if needed
        const migratedData = migrateAppointmentToUTC(appointmentData);

        // Check if expired using UTC logic
        const isExpired = isMeetingExpired(
          appointmentData.appointmentDate,
          appointmentData.appointmentTime,
          appointmentData.duration,
          migratedData
        );

        if (isExpired) {
          const terminalOutcome = resolveTerminalOutcomeFromParticipation(appointmentData);
          const terminalStatus = terminalOutcome.terminalStatus;

          // Calculate exact expiry time for record keeping (in UTC)
          let exactExpiryTime;
          try {
            const durationInMinutes = parseInt(appointmentData.duration?.match(/\d+/)?.[0] || "15");
            const sourceUtcDateTime =
              migratedData.appointmentDateTimeUTC ||
              convertAppointmentToUTC(appointmentData.appointmentDate, appointmentData.appointmentTime)?.utcDateTime;

            if (sourceUtcDateTime) {
              exactExpiryTime = new Date(
                new Date(sourceUtcDateTime).getTime() + durationInMinutes * 60 * 1000,
              );
            } else {
              exactExpiryTime = new Date();
            }
          } catch (error) {
            exactExpiryTime = new Date();
          }

          const terminalTimestamp = exactExpiryTime.toISOString();

          // Update meeting terminal status (completed if joined by any participant, else expired)
          const appointmentRef = doc(db, "appointments", docSnapshot.id);
          await updateDoc(appointmentRef, {
            status: terminalStatus,
            meetingStatus: "ended",
            participationOutcome: terminalOutcome.participationOutcome,
            doctorNoShow: terminalOutcome.doctorNoShow,
            patientNoShow: terminalOutcome.patientNoShow,
            bothAbsent: terminalOutcome.bothAbsent,
            rescheduleEligible: terminalOutcome.rescheduleEligible,
            refundPolicy: terminalOutcome.refundPolicy,
            patientNotice: terminalOutcome.patientNotice,
            doctorNotice: terminalOutcome.doctorNotice,
            endedAt: terminalTimestamp,
            endedBy: "system",
            autoEnded: true,
            meetingExpiredAt: terminalTimestamp,
            actualExpiryTime: terminalTimestamp,
            updatedAt: new Date().toISOString(),
            ...(terminalOutcome.participationOutcome === "patient_no_show"
              ? { expiredReason: "Patient did not join the meeting" }
              : terminalOutcome.participationOutcome === "doctor_no_show"
                ? { completedReason: "Doctor missed the meeting; free reschedule available" }
                : terminalStatus === "expired"
              ? { expiredReason: "Meeting duration completed without participation" }
              : { completedReason: "Meeting duration completed after participant joined" }),
            // Add UTC data if not present
            ...(migratedData.appointmentDateTimeUTC && !appointmentData.appointmentDateTimeUTC ? {
              appointmentDateTimeUTC: migratedData.appointmentDateTimeUTC,
              appointmentDateUTC: migratedData.appointmentDateUTC,
              appointmentTimeUTC: migratedData.appointmentTimeUTC,
              originalTimezone: migratedData.originalTimezone
            } : {})
          });

          terminalUpdates.push({
            id: docSnapshot.id,
            appointmentDate: appointmentData.appointmentDate,
            appointmentTime: appointmentData.appointmentTime,
            duration: appointmentData.duration,
            terminalStatus,
            participationOutcome: terminalOutcome.participationOutcome,
            expiredAt: terminalTimestamp,
          });
        }
      }
    }

    return {
      success: true,
      expiredCount: terminalUpdates.length,
      expiredMeetings: terminalUpdates,
      updatedCount: terminalUpdates.length,
    };

  } catch (error) {
    console.error("❌ Error updating expired meetings:", error);
    return { success: false, error: error.message };
  }
};

// Get expired meetings for a patient
export const getExpiredMeetings = async (patientEmail) => {
  try {
    const appointmentsRef = collection(db, "appointments");
    const q = query(
      appointmentsRef,
      where("patientEmail", "==", patientEmail),
      where("status", "==", "expired")
    );

    const querySnapshot = await getDocs(q);
    const expiredMeetings = [];

    querySnapshot.forEach((doc) => {
      const data = doc.data();
      // Only include meetings that have meetLink or eventUrl (actual meetings)
      if (data.meetLink || data.eventUrl) {
        expiredMeetings.push({
          id: doc.id,
          ...data
        });
      }
    });

    // Sort by appointment date (most recent first)
    expiredMeetings.sort((a, b) => {
      const dateA = new Date(a.appointmentDateTimeUTC || a.appointmentDate || a.createdAt);
      const dateB = new Date(b.appointmentDateTimeUTC || b.appointmentDate || b.createdAt);
      return dateB - dateA;
    });

    return { success: true, meetings: expiredMeetings };

  } catch (error) {
    console.error("❌ Error fetching expired meetings:", error);
    return { success: false, error: error.message };
  }
};

// Batch update all expired meetings in the system (admin function)
export const updateAllExpiredMeetings = async () => {
  try {

    const appointmentsRef = collection(db, "appointments");
    const q = query(
      appointmentsRef,
      where("status", "in", ["confirmed", "scheduled", "in-progress"])
    );

    const querySnapshot = await getDocs(q);
    const updates = [];

    for (const docSnapshot of querySnapshot.docs) {
      const appointmentData = docSnapshot.data();

      // Only check meetings that have meetLink or eventUrl
      if ((appointmentData.meetLink || appointmentData.eventUrl)) {

        // Migrate and check expiry
        const migratedData = migrateAppointmentToUTC(appointmentData);
        const isExpired = isMeetingExpired(
          appointmentData.appointmentDate,
          appointmentData.appointmentTime,
          appointmentData.duration,
          migratedData
        );

        if (isExpired) {
          const terminalOutcome = resolveTerminalOutcomeFromParticipation(appointmentData);
          const terminalStatus = terminalOutcome.terminalStatus;
          const terminalTimestamp = new Date().toISOString();
          const appointmentRef = doc(db, "appointments", docSnapshot.id);
          updates.push(
            updateDoc(appointmentRef, {
              status: terminalStatus,
              meetingStatus: "ended",
              participationOutcome: terminalOutcome.participationOutcome,
              doctorNoShow: terminalOutcome.doctorNoShow,
              patientNoShow: terminalOutcome.patientNoShow,
              bothAbsent: terminalOutcome.bothAbsent,
              rescheduleEligible: terminalOutcome.rescheduleEligible,
              refundPolicy: terminalOutcome.refundPolicy,
              patientNotice: terminalOutcome.patientNotice,
              doctorNotice: terminalOutcome.doctorNotice,
              endedAt: terminalTimestamp,
              endedBy: "system",
              autoEnded: true,
              meetingExpiredAt: terminalTimestamp,
              updatedAt: new Date().toISOString(),
              ...(terminalOutcome.participationOutcome === "patient_no_show"
                ? { expiredReason: "Patient did not join the meeting" }
                : terminalOutcome.participationOutcome === "doctor_no_show"
                  ? { completedReason: "Doctor missed the meeting; free reschedule available" }
                  : terminalStatus === "expired"
                ? { expiredReason: "Meeting duration completed without participation" }
                : { completedReason: "Meeting duration completed after participant joined" }),
              // Add UTC data if not present
              ...(migratedData.appointmentDateTimeUTC && !appointmentData.appointmentDateTimeUTC ? {
                appointmentDateTimeUTC: migratedData.appointmentDateTimeUTC,
                appointmentDateUTC: migratedData.appointmentDateUTC,
                appointmentTimeUTC: migratedData.appointmentTimeUTC,
                originalTimezone: migratedData.originalTimezone
              } : {})
            })
          );
        }
      }
    }

    // Execute all updates
    await Promise.all(updates);

    return { success: true, updatedCount: updates.length };

  } catch (error) {
    console.error("❌ Error in batch update of expired meetings:", error);
    return { success: false, error: error.message };
  }
};