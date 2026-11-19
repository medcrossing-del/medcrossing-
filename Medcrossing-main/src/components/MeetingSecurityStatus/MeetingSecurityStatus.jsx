
import React, { useState, useEffect } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faShield, faClock, faLock, faUsers } from "@fortawesome/free-solid-svg-icons";
import { getMeetingSecurityStatus, getMeetingDuration } from "../../lib/meetingRestrictions";

const MeetingSecurityStatus = ({ appointmentId, userType = "patient" }) => {
  const [securityStatus, setSecurityStatus] = useState(null);
  const [timeRemaining, setTimeRemaining] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchSecurityStatus = async () => {
      try {
        const status = await getMeetingSecurityStatus(appointmentId);
        setSecurityStatus(status);
        
        if (status.secure && status.meetingWindow) {
          const now = new Date();
          const endTime = new Date(status.meetingWindow.end);
          const remaining = Math.max(0, Math.floor((endTime - now) / 1000));
          setTimeRemaining(remaining);
        }
      } catch (error) {
        console.error("Error fetching security status:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchSecurityStatus();
    
    // Update timer every second
    const interval = setInterval(() => {
      if (securityStatus?.secure && securityStatus.meetingWindow) {
        const now = new Date();
        const endTime = new Date(securityStatus.meetingWindow.end);
        const remaining = Math.max(0, Math.floor((endTime - now) / 1000));
        setTimeRemaining(remaining);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [appointmentId]);

  const formatTime = (seconds) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
  };

  if (loading) {
    return (
      <div style={{
        padding: "15px",
        backgroundColor: "#f8f9fa",
        borderRadius: "12px",
        border: "1px solid #e9ecef",
        textAlign: "center"
      }}>
        <FontAwesomeIcon icon={faShield} style={{ color: "#6c757d" }} />
        <span style={{ marginLeft: "8px", fontSize: "14px", color: "#6c757d" }}>
          Loading security status...
        </span>
      </div>
    );
  }

  if (!securityStatus?.secure) {
    return (
      <div style={{
        padding: "15px",
        backgroundColor: "#fff5f5",
        borderRadius: "12px",
        border: "1px solid #fed7d7",
        color: "#c53030"
      }}>
        <FontAwesomeIcon icon={faLock} />
        <span style={{ marginLeft: "8px", fontSize: "14px", fontWeight: "600" }}>
          Security check failed
        </span>
      </div>
    );
  }

  return (
    <div style={{
      padding: "15px",
      backgroundColor: "#f0f8ff",
      borderRadius: "12px",
      border: "1px solid #bee3f8",
      display: "flex",
      flexWrap: "wrap",
      gap: "15px",
      alignItems: "center",
      justifyContent: "space-between"
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
        <FontAwesomeIcon icon={faShield} style={{ color: "#2b6cb0" }} />
        <span style={{ fontSize: "14px", fontWeight: "600", color: "#2b6cb0" }}>
          Secure Meeting
        </span>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
        <FontAwesomeIcon icon={faClock} style={{ color: "#2b6cb0" }} />
        <span style={{ fontSize: "14px", color: "#2b6cb0" }}>
          Duration: {getMeetingDuration()} min
        </span>
      </div>

      {timeRemaining !== null && timeRemaining > 0 && (
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <FontAwesomeIcon icon={faClock} style={{ color: "#e53e3e" }} />
          <span style={{ 
            fontSize: "14px", 
            fontWeight: "700", 
            color: "#e53e3e",
            fontFamily: "monospace"
          }}>
            {formatTime(timeRemaining)} remaining
          </span>
        </div>
      )}

      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
        <FontAwesomeIcon icon={faUsers} style={{ color: "#2b6cb0" }} />
        <span style={{ fontSize: "12px", color: "#2b6cb0" }}>
          Doctor & Patient Only
        </span>
      </div>
    </div>
  );
};

export default MeetingSecurityStatus;
