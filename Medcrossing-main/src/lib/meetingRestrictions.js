
// Meeting restrictions and security utilities
import { doc, getDoc } from "firebase/firestore";
import { db } from "./firebase";

const MEETING_DURATION_MINUTES = 15;
const ENDING_WARNING_SECONDS = 180;

const safeJsonParse = async (response) => {
  try {
    return await response.json();
  } catch (error) {
    return null;
  }
};

const parseDurationToMinutes = (durationValue) => {
  if (typeof durationValue === "number" && durationValue > 0) {
    return durationValue;
  }
  const parsed = parseInt(String(durationValue || "").replace(/[^\d]/g, ""), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : MEETING_DURATION_MINUTES;
};

// Generate secure meeting access token
export const generateMeetingAccessToken = (appointmentId, userEmail, userType) => {
  // Legacy no-op retained for compatibility. Real signed tokens are issued by /api/meetings/authorize.
  return btoa(
    JSON.stringify({
      appointmentId,
      userEmail,
      userType,
      issuedBy: "legacy-client",
      timestamp: Date.now(),
    }),
  );
};

// Validate meeting access token
export const validateMeetingAccessToken = (token, appointmentId, userEmail) => {
  try {
    const tokenData = JSON.parse(atob(token));
    const now = Date.now();
    
    // Check if token is expired
    if (now > tokenData.expiresAt) {
      return { valid: false, reason: "Token expired" };
    }
    
    // Check if token matches appointment and user
    if (tokenData.appointmentId !== appointmentId || tokenData.userEmail !== userEmail) {
      return { valid: false, reason: "Invalid access credentials" };
    }
    
    return { valid: true, userType: tokenData.userType };
  } catch (error) {
    return { valid: false, reason: "Invalid token format" };
  }
};

// Check if user is authorized to join meeting (server-authoritative)
export const checkMeetingAuthorization = async (
  appointmentId,
  userEmail,
  userType = "patient",
) => {
  try {
    const response = await fetch("/api/meetings/authorize", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ appointmentId, actorEmail: userEmail, actorType: userType }),
    });

    const payload = await safeJsonParse(response);
    if (!response.ok) {
      return {
        authorized: false,
        reason: payload?.reason || "Authorization failed",
      };
    }

    return payload || { authorized: false, reason: "Authorization failed" };
  } catch (error) {
    console.error("❌ Error checking meeting authorization:", error);
    return { authorized: false, reason: "Error verifying authorization" };
  }
};

export const getMeetingRuntimeStatus = async (
  appointmentId,
  userEmail,
  userType,
  action = "heartbeat",
) => {
  try {
    const response = await fetch("/api/meetings/status", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ appointmentId, actorEmail: userEmail, actorType: userType, action }),
    });

    const payload = await safeJsonParse(response);
    if (!response.ok) {
      return { ok: false, reason: payload?.reason || "Status check failed" };
    }

    return payload || { ok: false, reason: "Invalid status response" };
  } catch (error) {
    console.error("❌ Error checking meeting runtime status:", error);
    return { ok: false, reason: "Error checking meeting status" };
  }
};

// Create secure meeting URL with restrictions
export const createSecureMeetingUrl = (meetLink, appointmentId, userEmail, userType) => {
  if (!meetLink) return null;
  
  const accessToken = generateMeetingAccessToken(appointmentId, userEmail, userType);
  const secureUrl = new URL(meetLink);
  secureUrl.searchParams.set('token', accessToken);
  secureUrl.searchParams.set('appointmentId', appointmentId);
  secureUrl.searchParams.set('userEmail', userEmail);
  
  return secureUrl.toString();
};

export const getMeetingDuration = () => {
  return MEETING_DURATION_MINUTES;
};

export const getMeetingWarningThresholdSeconds = () => ENDING_WARNING_SECONDS;

export const formatRemainingMeetingTime = (remainingSeconds) => {
  const seconds = Math.max(0, Number(remainingSeconds || 0));
  const minutesPart = Math.floor(seconds / 60)
    .toString()
    .padStart(2, "0");
  const secondsPart = Math.floor(seconds % 60)
    .toString()
    .padStart(2, "0");
  return `${minutesPart}:${secondsPart}`;
};

// Check if meeting is within active window
export const isMeetingActive = (appointmentDate, appointmentTime, allowEarlyJoin = 5) => {
  try {
    if (!appointmentDate || !appointmentTime || appointmentDate === "unknown" || appointmentTime === "unknown") {
      return false;
    }
    
    const meetingStart = new Date(`${appointmentDate} ${appointmentTime}`);
    const meetingEnd = new Date(meetingStart.getTime() + (getMeetingDuration() * 60 * 1000));
    const earlyJoinTime = new Date(meetingStart.getTime() - (allowEarlyJoin * 60 * 1000));
    const currentTime = new Date();
    
    
    return currentTime >= earlyJoinTime && currentTime <= meetingEnd;
  } catch (error) {
    console.error("Error checking meeting active status:", error);
    return false;
  }
};

// Auto-terminate meeting after duration via server endpoint
export const initiateMeetingAutoTermination = (
  appointmentId,
  duration = 15,
  userEmail,
  userType = "patient",
  meetingEndsAt = null,
) => {
  const parsedMeetingEnd = meetingEndsAt ? new Date(meetingEndsAt) : null;
  const hasValidMeetingEnd = parsedMeetingEnd && !Number.isNaN(parsedMeetingEnd.getTime());
  const terminationTime = hasValidMeetingEnd
    ? Math.max(0, parsedMeetingEnd.getTime() - Date.now())
    : parseDurationToMinutes(duration) * 60 * 1000;

  return setTimeout(async () => {
    try {
      await getMeetingRuntimeStatus(
        appointmentId,
        userEmail,
        userType,
        "complete",
      );
    } catch (error) {
      console.error(`❌ Error auto-terminating meeting ${appointmentId}:`, error);
    }
  }, terminationTime);
};

// Meeting access log for security
export const logMeetingAccess = async (appointmentId, userEmail, userType, action) => {
  try {
    const logData = {
      appointmentId,
      userEmail,
      userType,
      action, // 'join', 'leave', 'unauthorized_attempt'
      timestamp: new Date().toISOString(),
      ipAddress: typeof window !== 'undefined' ? window.location.origin : 'unknown'
    };
    
    
    // In a production environment, you might want to store this in a separate security logs collection
    // For now, we'll just console log it
    
  } catch (error) {
    console.error("❌ Error logging meeting access:", error);
  }
};

// Get meeting security status
export const getMeetingSecurityStatus = async (appointmentId) => {
  try {
    const appointmentRef = doc(db, "appointments", appointmentId);
    const appointmentDoc = await getDoc(appointmentRef);
    
    if (!appointmentDoc.exists()) {
      return { secure: false, reason: "Meeting not found" };
    }
    
    const data = appointmentDoc.data();
    
    return {
      secure: true,
      duration: getMeetingDuration(),
      allowedParticipants: [data.doctorEmail, data.patientEmail],
      meetingWindow: {
        start: new Date(`${data.appointmentDate} ${data.appointmentTime}`),
        end: new Date(new Date(`${data.appointmentDate} ${data.appointmentTime}`).getTime() + (getMeetingDuration() * 60 * 1000))
      },
      status: data.status
    };
    
  } catch (error) {
    console.error("❌ Error getting meeting security status:", error);
    return { secure: false, reason: "Error checking security status" };
  }
};
