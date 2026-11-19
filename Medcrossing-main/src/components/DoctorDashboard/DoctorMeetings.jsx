"use client";
import React, { useState, useEffect } from "react";
import Image from "next/image";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faCalendar,
  faClock,
  faPlayCircle,
  faUser,
  faDollarSign,
  faCalendarTimes,
  faCalendarCheck,
  faEnvelope, // Added missing icon
  faVideo // Added missing icon
} from "@fortawesome/free-solid-svg-icons";
import { getAppointmentsByDoctor, getPatientByEmail } from "../../lib/appointments";
import { updateExpiredMeetings, getExpiredMeetings, isMeetingActive, isMeetingExpired } from "../../lib/expiredMeetings";
import {
  checkMeetingAuthorization,
  getMeetingRuntimeStatus,
  formatRemainingMeetingTime,
  getMeetingWarningThresholdSeconds,
  getMeetingDuration,
} from "../../lib/meetingRestrictions";

const PROFESSIONAL_PATIENT_AVATAR = "/images/patient-avatar-professional.svg";

function resolvePatientAvatarUrl(candidateUrl) {
  const normalized = String(candidateUrl || "").trim();
  if (!normalized) {
    return PROFESSIONAL_PATIENT_AVATAR;
  }

  const lowered = normalized.toLowerCase();
  if (
    lowered.endsWith("/images/profileavatar.svg") ||
    lowered.endsWith("profileavatar.svg")
  ) {
    return PROFESSIONAL_PATIENT_AVATAR;
  }

  return normalized;
}

function resolveMeetingOutcome(appointment) {
  const explicitOutcome = String(appointment?.participationOutcome || "").trim().toLowerCase();
  if (explicitOutcome) return explicitOutcome;

  const normalizedStatus = String(appointment?.status || "").trim().toLowerCase();
  if (normalizedStatus === "doctor_no_show") return "doctor_no_show";
  if (Boolean(appointment?.patientNoShow)) return "patient_no_show";
  if (Boolean(appointment?.doctorNoShow) && !Boolean(appointment?.patientNoShow)) return "doctor_no_show";

  return "";
}

function getDoctorOutcomeNotice(meeting) {
  if (meeting?.meetingOutcome === "doctor_no_show") {
    return {
      badgeText: "YOU MISSED",
      badgeColor: "#9c4221",
      badgeBg: "#fff7ed",
      badgeBorder: "#fed7aa",
      title: "Doctor No-Show",
      message:
        "You did not join this appointment. The patient can reschedule without additional payment.",
      cardBorder: "#fed7aa",
      cardBg: "#fffaf0",
    };
  }

  if (meeting?.meetingOutcome === "patient_no_show") {
    return {
      badgeText: "PATIENT NO-SHOW",
      badgeColor: "#9b2c2c",
      badgeBg: "#fff1f3",
      badgeBorder: "#fecdd3",
      title: "Patient No-Show",
      message:
        "Patient did not join this session. Appointment ended and no refund is applicable to the patient.",
      cardBorder: "#fecdd3",
      cardBg: "#fff5f7",
    };
  }

  return {
    badgeText: "EXPIRED",
    badgeColor: "#6c757d",
    badgeBg: "#f8f9fa",
    badgeBorder: "#e9ecef",
    title: "Meeting Expired",
    message: "This meeting ended without a completed consultation.",
    cardBorder: "#dee2e6",
    cardBg: "#f8f9fa",
  };
}

const DoctorMeetings = ({ userData, styles = {} }) => {
  const [appointments, setAppointments] = useState([]);
  const [expiredMeetings, setExpiredMeetings] = useState([]);
  const [activeTab, setActiveTab] = useState("active"); // "active" or "expired"
  const [loading, setLoading] = useState(true);
  const [mounted, setMounted] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [isTablet, setIsTablet] = useState(false);
  const [meetingRuntime, setMeetingRuntime] = useState({});
  const runtimeIntervalsRef = React.useRef({});

  const clearMeetingRuntime = React.useCallback((appointmentId) => {
    const runtime = runtimeIntervalsRef.current[appointmentId];
    if (runtime?.countdown) clearInterval(runtime.countdown);
    if (runtime?.heartbeat) clearInterval(runtime.heartbeat);
    delete runtimeIntervalsRef.current[appointmentId];
  }, []);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    return () => {
      Object.keys(runtimeIntervalsRef.current).forEach((appointmentId) => {
        clearMeetingRuntime(appointmentId);
      });
    };
  }, [clearMeetingRuntime]);

  // Check screen size
  useEffect(() => {
    const checkScreenSize = () => {
      const width = window.innerWidth;
      setIsMobile(width < 768);
      setIsTablet(width >= 768 && width < 1024);
    };

    checkScreenSize();
    window.addEventListener("resize", checkScreenSize);
    return () => window.removeEventListener("resize", checkScreenSize);
  }, []);

  const fetchDoctorMeetings = async () => {
    try {
      if (typeof window === "undefined") {
        setLoading(false);
        return;
      }

      const doctorData = localStorage.getItem("userData");
      if (!doctorData) {
        setLoading(false);
        return;
      }

      const doctor = JSON.parse(doctorData);
      const doctorId = doctor.uid || doctor.id;

      const appointmentsResult = await getAppointmentsByDoctor(doctorId);

      if (appointmentsResult.success) {
        // Filter only appointments that have Google Meet links
        const meetingsWithLinks = appointmentsResult.appointments.filter(appointment =>
          appointment.meetLink || appointment.eventUrl
        );


        // Enhanced duplicate removal
        const uniqueAppointments = [];
        const seenAppointments = new Set();

        meetingsWithLinks.forEach((appointment) => {
          const identifiers = [
            appointment.id,
            appointment.paymentIntentId,
            appointment.appointmentId,
            `${appointment.patientEmail}_${appointment.appointmentDate}_${appointment.appointmentTime}_${appointment.doctorId}`,
            `doc_${appointment.patientEmail}_${appointment.doctorId}_${appointment.appointmentDate}_${appointment.appointmentTime}`
          ].filter(Boolean);

          const isDuplicate = identifiers.some(id => seenAppointments.has(id));

          if (!isDuplicate) {
            identifiers.forEach(id => seenAppointments.add(id));
            uniqueAppointments.push(appointment);
          }
        });

        const formattedAppointments = await Promise.all(
          uniqueAppointments.map(async (appointment, index) => {
            const appointmentDate = new Date(
              appointment.appointmentDate || appointment.createdAt,
            );
            const formattedDate = appointmentDate.toLocaleDateString("en-US", {
              day: "numeric",
              month: "short",
              year: "numeric",
            });

            let patientDetails = null;
            if (appointment.patientEmail) {
              try {
                const patientResult = await getPatientByEmail(
                  appointment.patientEmail,
                );
                if (patientResult.success) {
                  patientDetails = patientResult.patient;
                }
              } catch (error) {
                console.error("Error fetching patient details:", error);
              }
            }

            const meetingOutcome = resolveMeetingOutcome(appointment);
            const normalizedStatus = String(appointment?.status || "").trim().toLowerCase();
            const hasExpired = isMeetingExpired(
              appointment.appointmentDate,
              appointment.appointmentTime,
              appointment.duration || "15 Min",
              appointment,
            );
            const hasTerminalNoShow =
              meetingOutcome === "doctor_no_show" ||
              meetingOutcome === "patient_no_show";
            const isActiveNow =
              !hasExpired &&
              !hasTerminalNoShow &&
              isMeetingActive(
                appointment.appointmentDate,
                appointment.appointmentTime,
                appointment.duration || "15 Min",
                appointment,
              );

            let status = "scheduled";
            if (
              hasExpired ||
              hasTerminalNoShow ||
              normalizedStatus === "expired" ||
              normalizedStatus === "doctor_no_show"
            ) {
              status = "expired";
            } else if (isActiveNow) {
              status = "active";
            }

            return {
              id: appointment.id,
              firstName:
                patientDetails?.firstName ||
                appointment.patientFirstName ||
                appointment.firstName ||
                "Patient",
              lastName:
                patientDetails?.lastName ||
                appointment.patientLastName ||
                appointment.lastName ||
                "Name",
              patientName: `${patientDetails?.firstName || appointment.patientFirstName || appointment.firstName || "Patient"} ${patientDetails?.lastName || appointment.patientLastName || appointment.lastName || "Name"}`,
              patientEmail: appointment.patientEmail,
              image: resolvePatientAvatarUrl(
                patientDetails?.profilePicture ||
                  patientDetails?.profileImage ||
                  appointment.profilePicture ||
                  appointment.profileImage,
              ),
              startsAt: appointment.appointmentTime || "3:00 pm",
              status: status, // Use the determined status
              date: formattedDate,
              rawStatus: normalizedStatus,
              meetingOutcome,
              doctorNoShow: Boolean(appointment?.doctorNoShow || meetingOutcome === "doctor_no_show"),
              patientNoShow: Boolean(appointment?.patientNoShow || meetingOutcome === "patient_no_show"),
              doctorNotice: String(appointment?.doctorNotice || ""),
              patientNotice: String(appointment?.patientNotice || ""),
              refundPolicy: String(appointment?.refundPolicy || "").trim().toLowerCase(),
              rescheduleEligible: Boolean(appointment?.rescheduleEligible),
              appointmentData: appointment,
              patientDetails: patientDetails,
              appointmentDate: appointment.appointmentDate, // Store original date for expiration check
              appointmentDateTime: appointmentDate,
              meetLink: appointment.meetLink,
              eventUrl: appointment.eventUrl,
              eventId: appointment.eventId,
              duration: appointment.duration || "15 Min",
              amount: appointment.amount || 5000,
              currency: appointment.currency || "usd",
              // Enhanced patient profile information
              age: patientDetails?.age || appointment.patientAge || "N/A",
              gender: patientDetails?.gender || appointment.patientGender || "N/A",
              phoneNumber: patientDetails?.phoneNumber || appointment.patientPhone || "N/A",
              address: patientDetails?.address || appointment.patientAddress || "N/A",
              dateOfBirth: patientDetails?.dateOfBirth || appointment.patientDOB || "N/A",
              emergencyContact: patientDetails?.emergencyContact || "N/A",
              bloodType: patientDetails?.bloodType || "N/A",
              allergies: patientDetails?.allergies || "N/A",
              medicalHistory: patientDetails?.medicalHistory || "N/A"
            };
          }),
        );

        // Separate active and expired meetings based on the determined status
        setAppointments(formattedAppointments.filter(app => app.status !== 'expired'));
        setExpiredMeetings(formattedAppointments.filter(app => app.status === 'expired'));

      } else {
        console.error(
          "Failed to fetch doctor meetings:",
          appointmentsResult.error,
        );
        setAppointments([]);
        setExpiredMeetings([]);
      }
    } catch (error) {
      console.error("Error in fetchDoctorMeetings:", error);
      setAppointments([]);
      setExpiredMeetings([]);
    }

    setLoading(false);
  };

  // Helper function to parse time string to 24-hour format
  const parseTimeToMinutes = (timeStr) => {
    if (!timeStr) return 0;

    const [time, period] = timeStr.split(' ');
    const [hours, minutes] = time.split(':').map(Number);

    let hour24 = hours;
    if (period === 'PM' && hours !== 12) {
      hour24 += 12;
    } else if (period === 'AM' && hours === 12) {
      hour24 = 0;
    }

    return hour24 * 60 + minutes;
  };

  // Enhanced function to check if a meeting is expired
  // Use the centralized expired meeting check function
  const isExpiredMeeting = (
    appointmentDate,
    appointmentTime,
    duration = "15 Min",
    appointmentData = null,
  ) => {
    return isMeetingExpired(appointmentDate, appointmentTime, duration, appointmentData);
  };

  // Check for expired meetings and move them - run on mount and every 30 seconds
  useEffect(() => {
    if (mounted) {
      const checkAndMoveExpiredMeetings = () => {
        let needsStateUpdate = false;
        let updatedAppointments = [...appointments];
        let updatedExpiredMeetings = [...expiredMeetings];

        // Check each appointment for expiration
        appointments.forEach(app => {
          if (
            app.status !== "expired" &&
            isExpiredMeeting(
              app.appointmentDate,
              app.startsAt || app.appointmentTime,
              app.duration,
              app.appointmentData || app,
            )
          ) {

            // Remove from active meetings
            updatedAppointments = updatedAppointments.filter(a => a.id !== app.id);

            // Add to expired meetings with updated status
            const expiredMeeting = { ...app, status: 'expired', expiredAt: new Date().toISOString() };

            // Check if not already in expired meetings
            if (!updatedExpiredMeetings.some(e => e.id === app.id)) {
              updatedExpiredMeetings.push(expiredMeeting);
            }

            needsStateUpdate = true;
          }
        });

        if (needsStateUpdate) {
          setAppointments(updatedAppointments);
          setExpiredMeetings(updatedExpiredMeetings);
        }
      };

      // Run immediately
      checkAndMoveExpiredMeetings();

      // Then run every 30 seconds
      const intervalId = setInterval(checkAndMoveExpiredMeetings, 30000);

      return () => clearInterval(intervalId);
    }
  }, [appointments, expiredMeetings, mounted]); // Depend on appointments and expiredMeetings


  useEffect(() => {
    if (mounted) {
      fetchDoctorMeetings();
    }
  }, [mounted]);

  const handleStartMeeting = async (meetLink, eventUrl, patientName, meetingId) => {
    try {
      const userDataString = localStorage.getItem("userData");
      const doctorData = userDataString ? JSON.parse(userDataString) : null;
      const doctorEmail = String(doctorData?.email || "").trim().toLowerCase();

      if (!doctorEmail) {
        alert("Unable to validate doctor identity for meeting start.");
        return;
      }

      const authResult = await checkMeetingAuthorization(meetingId, doctorEmail, "doctor");
      if (!authResult.authorized) {
        alert(authResult.reason || "Meeting start not allowed.");
        return;
      }

      const meetingUrl = authResult.secureMeetingUrl || meetLink || eventUrl;
      if (!meetingUrl) {
        alert("Meeting link is not available.");
        return;
      }

      window.open(meetingUrl, "_blank", "noopener,noreferrer,width=1200,height=800");

      clearMeetingRuntime(meetingId);
      const warningThreshold = getMeetingWarningThresholdSeconds();
      let remainingSeconds = Number(
        authResult.remainingSeconds || getMeetingDuration() * 60,
      );

      setMeetingRuntime((prev) => ({
        ...prev,
        [meetingId]: {
          remainingSeconds,
          isEndingSoon: remainingSeconds <= warningThreshold,
          ended: false,
        },
      }));

      const countdown = setInterval(() => {
        remainingSeconds = Math.max(0, remainingSeconds - 1);
        setMeetingRuntime((prev) => ({
          ...prev,
          [meetingId]: {
            remainingSeconds,
            isEndingSoon: remainingSeconds <= warningThreshold,
            ended: remainingSeconds <= 0,
          },
        }));

        if (remainingSeconds <= 0) {
          clearMeetingRuntime(meetingId);
        }
      }, 1000);

      const heartbeat = setInterval(async () => {
        const status = await getMeetingRuntimeStatus(
          meetingId,
          doctorEmail,
          "doctor",
          "heartbeat",
        );

        if (!status.ok) {
          return;
        }

        if (status.ended || !status.active) {
          clearMeetingRuntime(meetingId);
          setMeetingRuntime((prev) => ({
            ...prev,
            [meetingId]: {
              remainingSeconds: 0,
              isEndingSoon: true,
              ended: true,
            },
          }));
        }
      }, 30000);

      runtimeIntervalsRef.current[meetingId] = { countdown, heartbeat };
    } catch (error) {
      console.error("Error starting secure meeting:", error);
      alert("Unable to start meeting right now. Please try again.");
    }
  };

  const formatAmount = (amount, currency) => {
    // Assuming amount is in cents, convert to dollars
    const actualAmount = amount / 100;
    return `$${actualAmount.toFixed(2)}`;
  };

  const renderMeetings = (meetingList) => {
    if (meetingList.length === 0) {
      return (
        <div
          style={{
            padding: isMobile ? "60px 30px" : "80px 50px",
            textAlign: "center",
            backgroundColor: "#f8f9fa",
            borderRadius: "0px 0px 16px 16px"
          }}
        >
          <div
            style={{
              width: isMobile ? "80px" : "100px",
              height: isMobile ? "80px" : "100px",
              borderRadius: "50%",
              backgroundColor: "#fff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              margin: "0 auto 25px auto",
              boxShadow: "0 8px 24px rgba(0,0,0,0.1)"
            }}
          >
            <FontAwesomeIcon
              icon={faVideo} // Using faVideo as a general icon for meetings
              style={{
                fontSize: isMobile ? "36px" : "48px",
                color: "#8C181B"
              }}
            />
          </div>
          <h3 style={{
            fontSize: isMobile ? "20px" : "24px",
            marginBottom: "15px",
            fontWeight: "700",
            fontFamily: "Gilroy-Bold, sans-serif",
            color: "#2c3e50"
          }}>
            No meetings scheduled
          </h3>
          <p style={{
            fontSize: isMobile ? "16px" : "18px",
            color: "#7f8c8d",
            fontFamily: "Gilroy-Medium, sans-serif",
            lineHeight: "1.6"
          }}>
            {activeTab === "active" ? "Your upcoming meetings will appear here." : "Expired meetings will be listed here."}
          </p>
        </div>
      );
    }

    return isMobile ? (
      // Mobile Card Layout
      <div style={{ padding: "25px" }}>
        {meetingList.map((meeting, index) => (
          <div
            key={meeting.id}
            style={{
              backgroundColor: "#ffffff",
              border: meeting.status === 'expired' ? "1px solid #e9ecef" : "1px solid #e9ecef",
              borderRadius: "20px",
              padding: "25px",
              marginBottom: "20px",
              position: "relative",
              boxShadow: meeting.status === 'expired' 
                ? "0 6px 20px rgba(0,0,0,0.06)" 
                : "0 8px 25px rgba(140, 24, 27, 0.08)",
              transition: "all 0.3s ease",
              overflow: "hidden",
              borderLeft: meeting.status === 'expired' 
                ? `4px solid ${getDoctorOutcomeNotice(meeting).badgeColor}` 
                : "4px solid #8C181B",
            }}
          >
            {/* Status Indicator */}
            <div
              style={{
                position: "absolute",
                top: "20px",
                right: "20px",
                padding: "6px 12px",
                borderRadius: "20px",
                fontSize: "12px",
                fontWeight: "600",
                fontFamily: "Gilroy-Bold, sans-serif",
                backgroundColor: meeting.status === 'expired' ? getDoctorOutcomeNotice(meeting).badgeBg : "#e8f5e8",
                color: meeting.status === 'expired' ? getDoctorOutcomeNotice(meeting).badgeColor : "#2e7d2e",
                border: meeting.status === 'expired' ? `1px solid ${getDoctorOutcomeNotice(meeting).badgeBorder}` : "1px solid #c3e6cb",
              }}
            >
              {meeting.status === 'expired' ? getDoctorOutcomeNotice(meeting).badgeText : 'ACTIVE'}
            </div>

            {/* Patient Info Header */}
            <div style={{
              display: "flex",
              alignItems: "flex-start",
              gap: "20px",
              marginBottom: "25px",
              paddingBottom: "20px",
              borderBottom: "1px solid #f1f3f4"
            }}>
              {/* Patient Avatar */}
              <div
                style={{
                  width: "75px",
                  height: "75px",
                  borderRadius: "18px",
                  overflow: "hidden",
                  border: `3px solid ${meeting.status === 'expired' ? '#dee2e6' : '#8C181B'}`,
                  boxShadow: meeting.status === 'expired' 
                    ? "0 4px 12px rgba(0,0,0,0.08)" 
                    : "0 6px 18px rgba(140, 24, 27, 0.2)",
                  flexShrink: 0,
                  position: "relative",
                }}
              >
                <Image
                  src={meeting.image}
                  alt={meeting.patientName}
                  width={75}
                  height={75}
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                  }}
                />
                {/* Online status indicator */}
                <div
                  style={{
                    position: "absolute",
                    bottom: "4px",
                    right: "4px",
                    width: "16px",
                    height: "16px",
                    borderRadius: "50%",
                    backgroundColor: meeting.status === 'expired' ? "#6c757d" : "#28a745",
                    border: "2px solid #ffffff",
                  }}
                />
              </div>

              <div style={{ flex: 1, paddingTop: "8px" }}>
                <h4 style={{
                  fontSize: "18px",
                  fontWeight: "700",
                  color: meeting.status === 'expired' ? "#6c757d" : "#2c3e50",
                  margin: "0 0 8px 0",
                  fontFamily: "Gilroy-Bold, sans-serif",
                }}>
                  {meeting.firstName} {meeting.lastName}
                </h4>

                {/* Patient Basic Info */}
                <div style={{
                  display: "grid",
                  gridTemplateColumns: "1fr",
                  gap: "8px",
                  fontSize: "14px",
                  fontFamily: "Gilroy-Medium, sans-serif"
                }}>
                  <div style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    color: "#7f8c8d"
                  }}>
                    <FontAwesomeIcon icon={faEnvelope} style={{ color: meeting.status === 'expired' ? "#6c757d" : "#8C181B", fontSize: "12px" }} />
                    <span>{meeting.patientEmail}</span>
                  </div>

                  {meeting.age !== "N/A" && (
                    <div style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                      color: "#7f8c8d"
                    }}>
                      <FontAwesomeIcon icon={faUser} style={{ color: meeting.status === 'expired' ? "#6c757d" : "#8C181B", fontSize: "12px" }} />
                      <span>Age: {meeting.age} {meeting.gender !== "N/A" && `• ${meeting.gender}`}</span>
                    </div>
                  )}

                  {meeting.phoneNumber !== "N/A" && (
                    <div style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                      color: "#7f8c8d"
                    }}>
                      <FontAwesomeIcon icon={faClock} style={{ color: meeting.status === 'expired' ? "#6c757d" : "#8C181B", fontSize: "12px" }} />
                      <span>{meeting.phoneNumber}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Removed Fee Display */}
            </div>

            {/* Enhanced Patient Profile Section */}
            {(meeting.bloodType !== "N/A" || meeting.allergies !== "N/A" || meeting.address !== "N/A") && (
              <div style={{
                backgroundColor: "#fafbfc",
                borderRadius: "16px",
                padding: "20px",
                marginBottom: "20px",
                border: "1px solid #e9ecef",
                boxShadow: "0 2px 8px rgba(0,0,0,0.04)"
              }}>
                <h5 style={{
                  fontSize: "16px",
                  fontWeight: "700",
                  color: "#2c3e50",
                  marginBottom: "15px",
                  fontFamily: "Gilroy-Bold, sans-serif",
                  display: "flex",
                  alignItems: "center",
                  gap: "8px"
                }}>
                  <div style={{
                    width: "32px",
                    height: "32px",
                    borderRadius: "8px",
                    backgroundColor: "#8C181B",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center"
                  }}>
                    <FontAwesomeIcon icon={faUser} style={{ color: "#ffffff", fontSize: "14px" }} />
                  </div>
                  Patient Profile
                </h5>

                <div style={{
                  display: "grid",
                  gridTemplateColumns: "1fr",
                  gap: "12px",
                  fontSize: "14px",
                  fontFamily: "Gilroy-Medium, sans-serif"
                }}>
                  {meeting.bloodType !== "N/A" && (
                    <div style={{
                      backgroundColor: "#fff",
                      padding: "12px",
                      borderRadius: "12px",
                      border: "1px solid #dee2e6"
                    }}>
                      <strong style={{ color: "#8C181B" }}>Blood Type:</strong> {meeting.bloodType}
                    </div>
                  )}

                  {meeting.allergies !== "N/A" && (
                    <div style={{
                      backgroundColor: "#fff",
                      padding: "12px",
                      borderRadius: "12px",
                      border: "1px solid #dee2e6"
                    }}>
                      <strong style={{ color: "#8C181B" }}>Allergies:</strong> {meeting.allergies}
                    </div>
                  )}

                  {meeting.address !== "N/A" && (
                    <div style={{
                      backgroundColor: "#fff",
                      padding: "12px",
                      borderRadius: "12px",
                      border: "1px solid #dee2e6"
                    }}>
                      <strong style={{ color: "#8C181B" }}>Address:</strong> {meeting.address}
                    </div>
                  )}

                  {meeting.emergencyContact !== "N/A" && (
                    <div style={{
                      backgroundColor: "#fff",
                      padding: "12px",
                      borderRadius: "12px",
                      border: "1px solid #dee2e6"
                    }}>
                      <strong style={{ color: "#8C181B" }}>Emergency Contact:</strong> {meeting.emergencyContact}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Meeting Details */}
            <div style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "15px",
              marginBottom: "25px"
            }}>
              <div style={{
                background: meeting.status === 'expired' 
                  ? "linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%)"
                  : "linear-gradient(135deg, #fff5f5 0%, #fed7d7 100%)",
                padding: "18px",
                borderRadius: "16px",
                textAlign: "center",
                border: "1px solid #e9ecef",
                transition: "all 0.3s ease",
                position: "relative",
                overflow: "hidden"
              }}>
                <div style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  height: "3px",
                  backgroundColor: meeting.status === 'expired' ? "#6c757d" : "#8C181B"
                }} />
                <FontAwesomeIcon icon={meeting.status === 'expired' ? faCalendarTimes : faCalendar} style={{
                  color: meeting.status === 'expired' ? "#6c757d" : "#8C181B",
                  marginBottom: "8px",
                  fontSize: "18px"
                }} />
                <div style={{
                  fontSize: "11px",
                  color: "#7f8c8d",
                  marginBottom: "6px",
                  fontFamily: "Gilroy-Medium, sans-serif",
                  textTransform: "uppercase",
                  letterSpacing: "0.8px"
                }}>Date</div>
                <div style={{
                  fontSize: "14px",
                  fontWeight: "700",
                  color: meeting.status === 'expired' ? "#6c757d" : "#2c3e50",
                  fontFamily: "Gilroy-Bold, sans-serif"
                }}>{meeting.date}</div>
              </div>

              <div style={{
                background: meeting.status === 'expired' 
                  ? "linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%)"
                  : "linear-gradient(135deg, #fff5f5 0%, #fed7d7 100%)",
                padding: "18px",
                borderRadius: "16px",
                textAlign: "center",
                border: "1px solid #e9ecef",
                transition: "all 0.3s ease",
                position: "relative",
                overflow: "hidden"
              }}>
                <div style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  height: "3px",
                  backgroundColor: meeting.status === 'expired' ? "#6c757d" : "#8C181B"
                }} />
                <FontAwesomeIcon icon={faClock} style={{
                  color: meeting.status === 'expired' ? "#6c757d" : "#8C181B",
                  marginBottom: "8px",
                  fontSize: "18px"
                }} />
                <div style={{
                  fontSize: "11px",
                  color: "#7f8c8d",
                  marginBottom: "6px",
                  fontFamily: "Gilroy-Medium, sans-serif",
                  textTransform: "uppercase",
                  letterSpacing: "0.8px"
                }}>Time</div>
                <div style={{
                  fontSize: "14px",
                  fontWeight: "700",
                  color: meeting.status === 'expired' ? "#6c757d" : "#2c3e50",
                  fontFamily: "Gilroy-Bold, sans-serif"
                }}>{meeting.startsAt}</div>
              </div>
            </div>

            {meeting.status === 'expired' && (
              <div
                style={{
                  marginBottom: "18px",
                  borderRadius: "12px",
                  border: `1px solid ${getDoctorOutcomeNotice(meeting).cardBorder}`,
                  backgroundColor: getDoctorOutcomeNotice(meeting).cardBg,
                  padding: "12px 14px",
                }}
              >
                <div
                  style={{
                    fontSize: "13px",
                    fontWeight: "700",
                    color: getDoctorOutcomeNotice(meeting).badgeColor,
                    marginBottom: "5px",
                    fontFamily: "Gilroy-Bold, sans-serif",
                    textTransform: "uppercase",
                    letterSpacing: "0.4px",
                  }}
                >
                  {getDoctorOutcomeNotice(meeting).title}
                </div>
                <div
                  style={{
                    fontSize: "13px",
                    color: "#4b5563",
                    lineHeight: "1.45",
                    fontFamily: "Gilroy-Medium, sans-serif",
                  }}
                >
                  {meeting.doctorNotice || getDoctorOutcomeNotice(meeting).message}
                </div>
              </div>
            )}

            {/* Duration and Start Meeting */}
            <div style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              paddingTop: "20px",
              borderTop: "1px solid #f1f3f4"
            }}>
              <div style={{
                background: meeting.status === 'expired' 
                  ? "linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%)"
                  : "linear-gradient(135deg, #e8f5e8 0%, #d4edda 100%)",
                padding: "12px 18px",
                borderRadius: "12px",
                border: meeting.status === 'expired' ? "1px solid #dee2e6" : "1px solid #c3e6cb",
                boxShadow: "0 2px 6px rgba(0,0,0,0.04)"
              }}>
                <span style={{
                  fontSize: "14px",
                  color: meeting.status === 'expired' ? "#6c757d" : "#155724",
                  fontWeight: "600",
                  fontFamily: "Gilroy-Bold, sans-serif",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px"
                }}>
                  <FontAwesomeIcon icon={faClock} style={{ fontSize: "12px" }} />
                  {meetingRuntime[meeting.id]?.ended
                    ? "Ended"
                    : meetingRuntime[meeting.id]?.remainingSeconds > 0
                      ? formatRemainingMeetingTime(meetingRuntime[meeting.id].remainingSeconds)
                      : meeting.duration}
                </span>
                {meetingRuntime[meeting.id]?.isEndingSoon && !meetingRuntime[meeting.id]?.ended && (
                  <div style={{ fontSize: "11px", color: "#8C181B", marginTop: "6px", fontWeight: "700" }}>
                    Meeting ending soon
                  </div>
                )}
              </div>

              <button
                onClick={() => handleStartMeeting(meeting.meetLink, meeting.eventUrl, meeting.patientName, meeting.id)}
                disabled={(!meeting.meetLink && !meeting.eventUrl) || meeting.status === 'expired' || meetingRuntime[meeting.id]?.ended}
                style={{
                  background: (meeting.meetLink || meeting.eventUrl) && meeting.status !== 'expired'
                    ? "linear-gradient(135deg, #8C181B 0%, #B5616C 100%)"
                    : meeting.status === 'expired'
                    ? "linear-gradient(135deg, #6c757d 0%, #adb5bd 100%)"
                    : "linear-gradient(135deg, #dee2e6 0%, #ced4da 100%)",
                  color: "white",
                  border: "none",
                  borderRadius: "16px",
                  padding: "15px 25px",
                  fontSize: "14px",
                  fontWeight: "700",
                  fontFamily: "Gilroy-Bold, sans-serif",
                  cursor: (meeting.meetLink || meeting.eventUrl) && meeting.status !== 'expired' ? "pointer" : "not-allowed",
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  boxShadow: (meeting.meetLink || meeting.eventUrl) && meeting.status !== 'expired'
                    ? "0 6px 16px rgba(140, 24, 27, 0.3)"
                    : "0 2px 6px rgba(0,0,0,0.08)",
                  transition: "all 0.3s ease",
                  transform: (meeting.meetLink || meeting.eventUrl) && meeting.status !== 'expired' ? "translateY(0)" : "none",
                }}
                onMouseEnter={(e) => {
                  if ((meeting.meetLink || meeting.eventUrl) && meeting.status !== 'expired') {
                    e.target.style.transform = "translateY(-2px)";
                    e.target.style.boxShadow = "0 8px 20px rgba(140, 24, 27, 0.4)";
                  }
                }}
                onMouseLeave={(e) => {
                  if ((meeting.meetLink || meeting.eventUrl) && meeting.status !== 'expired') {
                    e.target.style.transform = "translateY(0)";
                    e.target.style.boxShadow = "0 6px 16px rgba(140, 24, 27, 0.3)";
                  }
                }}
              >
                <FontAwesomeIcon icon={meeting.status === 'expired' ? faCalendarCheck : faPlayCircle} />
                {meetingRuntime[meeting.id]?.ended
                  ? "Session Ended"
                  : (meeting.meetLink || meeting.eventUrl) && meeting.status !== 'expired'
                    ? "Start Meeting"
                    : meeting.status === 'expired'
                      ? "Expired"
                      : "Link Pending"}
              </button>
            </div>
          </div>
        ))}
      </div>
    ) : (
      // Desktop Table Layout
      <div style={{ overflow: "auto" }}>
        <table style={{
          width: "100%",
          borderCollapse: "separate",
          borderSpacing: 0,
          backgroundColor: "#fff"
        }}>
          <thead>
            <tr style={{
              backgroundColor: "#f8f9fa",
              borderBottom: "2px solid #e9ecef",
            }}>
              <th style={{
                padding: isTablet ? "15px 20px" : "20px 25px",
                fontSize: isTablet ? "14px" : "16px",
                fontWeight: 700,
                fontFamily: "Gilroy-Bold, sans-serif",
                textTransform: "uppercase",
                color: "#2c3e50",
                borderRight: "1px solid #e9ecef",
                textAlign: "left",
                letterSpacing: "0.5px"
              }}>Patient Info</th>
              <th style={{
                padding: isTablet ? "15px 20px" : "20px 25px",
                fontSize: isTablet ? "14px" : "16px",
                fontWeight: 700,
                fontFamily: "Gilroy-Bold, sans-serif",
                textTransform: "uppercase",
                color: "#2c3e50",
                borderRight: "1px solid #e9ecef",
                textAlign: "left",
                letterSpacing: "0.5px"
              }}>Contact</th>
              <th style={{
                padding: isTablet ? "15px 20px" : "20px 25px",
                fontSize: isTablet ? "14px" : "16px",
                fontWeight: 700,
                fontFamily: "Gilroy-Bold, sans-serif",
                textTransform: "uppercase",
                color: "#2c3e50",
                borderRight: "1px solid #e9ecef",
                textAlign: "center",
                letterSpacing: "0.5px"
              }}>Schedule</th>
              <th style={{
                padding: isTablet ? "15px 20px" : "20px 25px",
                fontSize: isTablet ? "14px" : "16px",
                fontWeight: 700,
                fontFamily: "Gilroy-Bold, sans-serif",
                textTransform: "uppercase",
                color: "#2c3e50",
                borderRight: "1px solid #e9ecef",
                textAlign: "center",
                letterSpacing: "0.5px"
              }}>Amount</th>
              <th style={{
                padding: isTablet ? "15px 20px" : "20px 25px",
                fontSize: isTablet ? "14px" : "16px",
                fontWeight: 700,
                fontFamily: "Gilroy-Bold, sans-serif",
                textTransform: "uppercase",
                color: "#2c3e50",
                textAlign: "center",
                letterSpacing: "0.5px"
              }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {meetingList.map((meeting, index) => (
              <tr
                key={meeting.id}
                style={{
                  backgroundColor: index % 2 === 0 ? "#ffffff" : "#f8f9fa",
                  borderBottom: "1px solid #e9ecef",
                  transition: "all 0.3s ease",
                  opacity: meeting.status === 'expired' ? 0.6 : 1,
                  filter: meeting.status === 'expired' ? 'grayscale(50%)' : 'none',
                }}
              >
                <td style={{
                  padding: isTablet ? "15px 20px" : "20px 25px",
                  borderRight: "1px solid #e9ecef"
                }}>
                  <div style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "15px"
                  }}>
                    <div
                      style={{
                        width: isTablet ? "50px" : "65px",
                        height: isTablet ? "50px" : "65px",
                        borderRadius: "16px",
                        overflow: "hidden",
                        border: `3px solid ${meeting.status === 'expired' ? '#6c757d' : '#8C181B'}`,
                        boxShadow: `0 4px 12px rgba(${meeting.status === 'expired' ? '108, 117, 125' : '140, 24, 27'}, 0.25)`,
                        flexShrink: 0,
                      }}
                    >
                      <Image
                        src={meeting.image}
                        alt={meeting.patientName}
                        width={65}
                        height={65}
                        style={{
                          width: "100%",
                          height: "100%",
                          objectFit: "cover",
                        }}
                      />
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{
                        fontSize: isTablet ? "15px" : "17px",
                        color: meeting.status === 'expired' ? "#6c757d" : "#2c3e50",
                        fontWeight: "700",
                        fontFamily: "Gilroy-Bold, sans-serif",
                        marginBottom: "6px"
                      }}>
                        {meeting.firstName} {meeting.lastName}
                      </div>

                      {/* Enhanced patient info */}
                      <div style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "3px"
                      }}>
                        <div style={{
                          fontSize: isTablet ? "11px" : "12px",
                          color: meeting.status === 'expired' ? "#6c757d" : "#8C181B",
                          fontFamily: "Gilroy-Medium, sans-serif",
                          fontWeight: "600"
                        }}>
                          Patient {meeting.age !== "N/A" && `• Age: ${meeting.age}`}
                        </div>

                        {meeting.bloodType !== "N/A" && (
                          <div style={{
                            fontSize: "10px",
                            color: "#7f8c8d",
                            fontFamily: "Gilroy-Medium, sans-serif"
                          }}>
                            Blood Type: {meeting.bloodType}
                          </div>
                        )}

                        {meeting.phoneNumber !== "N/A" && (
                          <div style={{
                            fontSize: "10px",
                            color: "#7f8c8d",
                            fontFamily: "Gilroy-Medium, sans-serif"
                          }}>
                            {meeting.phoneNumber}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </td>
                <td style={{
                  fontSize: isTablet ? "12px" : "14px",
                  color: meeting.status === 'expired' ? "#6c757d" : "#7f8c8d",
                  padding: isTablet ? "15px 20px" : "20px 25px",
                  borderRight: "1px solid #e9ecef",
                  fontFamily: "Gilroy-Medium, sans-serif"
                }}>
                  <div style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "8px"
                  }}>
                    <div style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "8px"
                    }}>
                      <FontAwesomeIcon icon={faEnvelope} style={{ color: meeting.status === 'expired' ? "#6c757d" : "#8C181B", fontSize: "12px" }} />
                      <span style={{ fontSize: isTablet ? "11px" : "13px" }}>{meeting.patientEmail}</span>
                    </div>

                    {meeting.gender !== "N/A" && (
                      <div style={{
                        fontSize: isTablet ? "10px" : "11px",
                        color: meeting.status === 'expired' ? "#6c757d" : "#8C181B",
                        fontWeight: "600"
                      }}>
                        Gender: {meeting.gender}
                      </div>
                    )}

                    {meeting.allergies !== "N/A" && (
                      <div style={{
                        fontSize: isTablet ? "10px" : "11px",
                        color: "#dc3545",
                        fontWeight: "600",
                        backgroundColor: "#fff5f5",
                        padding: "4px 8px",
                        borderRadius: "8px",
                        border: "1px solid #f8d7da"
                      }}>
                        Allergies: {meeting.allergies.length > 20 ? meeting.allergies.substring(0, 20) + "..." : meeting.allergies}
                      </div>
                    )}
                  </div>
                </td>
                <td style={{
                  padding: isTablet ? "15px 20px" : "20px 25px",
                  borderRight: "1px solid #e9ecef",
                  textAlign: "center"
                }}>
                  <div style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "5px"
                  }}>
                    <FontAwesomeIcon icon={meeting.status === 'expired' ? faCalendarTimes : faCalendar} style={{
                      color: meeting.status === 'expired' ? "#6c757d" : "#8C181B",
                      fontSize: isTablet ? "12px" : "14px",
                    }} />
                    <div style={{
                      fontSize: isTablet ? "13px" : "14px",
                      color: meeting.status === 'expired' ? "#6c757d" : "#2c3e50",
                      fontWeight: "600",
                      fontFamily: "Gilroy-Bold, sans-serif",
                    }}>
                      {meeting.date}
                    </div>
                  </div>
                  <div style={{
                    fontSize: isTablet ? "11px" : "12px",
                    color: meeting.status === 'expired' ? "#6c757d" : "#8C181B",
                    fontWeight: "600",
                    fontFamily: "Gilroy-Medium, sans-serif"
                  }}>
                    {meeting.startsAt}
                  </div>
                </td>
                <td style={{
                  fontSize: isTablet ? "14px" : "16px",
                  color: meeting.status === 'expired' ? "#6c757d" : "#8C181B",
                  padding: isTablet ? "15px 20px" : "20px 25px",
                  borderRight: "1px solid #e9ecef",
                  textAlign: "center",
                  fontWeight: "700",
                  fontFamily: "Gilroy-Bold, sans-serif"
                }}>
                  {formatAmount(meeting.amount, meeting.currency)}
                </td>
                <td style={{
                  padding: isTablet ? "15px 20px" : "20px 25px",
                  textAlign: "center",
                }}>
                  {meeting.status === 'expired' && (
                    <div
                      style={{
                        marginBottom: "8px",
                        fontSize: isTablet ? "10px" : "11px",
                        lineHeight: "1.35",
                        color: getDoctorOutcomeNotice(meeting).badgeColor,
                        fontWeight: "700",
                        fontFamily: "Gilroy-Bold, sans-serif",
                      }}
                    >
                      {getDoctorOutcomeNotice(meeting).badgeText}
                    </div>
                  )}
                  {meeting.status === 'expired' && (
                    <div
                      style={{
                        marginBottom: "10px",
                        fontSize: isTablet ? "10px" : "11px",
                        lineHeight: "1.35",
                        color: "#5f6b7a",
                        fontFamily: "Gilroy-Medium, sans-serif",
                      }}
                    >
                      {meeting.doctorNotice || getDoctorOutcomeNotice(meeting).message}
                    </div>
                  )}
                  <button
                    onClick={() => handleStartMeeting(meeting.meetLink, meeting.eventUrl, meeting.patientName, meeting.id)}
                    disabled={(!meeting.meetLink && !meeting.eventUrl) || meeting.status === 'expired' || meetingRuntime[meeting.id]?.ended}
                    style={{
                      backgroundColor: (meeting.meetLink || meeting.eventUrl) && meeting.status !== 'expired' ? "#28a745" : "#ccc",
                      background: (meeting.meetLink || meeting.eventUrl) && meeting.status !== 'expired'
                        ? "linear-gradient(135deg, #28a745 0%, #20c997 100%)"
                        : "#ccc",
                      color: "white",
                      border: "none",
                      borderRadius: "12px",
                      padding: isTablet ? "10px 16px" : "12px 20px",
                      fontSize: isTablet ? "12px" : "14px",
                      fontWeight: "600",
                      fontFamily: "Gilroy-Bold, sans-serif",
                      cursor: (meeting.meetLink || meeting.eventUrl) && meeting.status !== 'expired' ? "pointer" : "not-allowed",
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                      margin: "0 auto",
                      boxShadow: (meeting.meetLink || meeting.eventUrl) && meeting.status !== 'expired'
                        ? "0 4px 12px rgba(40, 167, 69, 0.3)"
                        : "none",
                      transition: "all 0.3s ease"
                    }}
                  >
                    <FontAwesomeIcon icon={meeting.status === 'expired' ? faCalendarCheck : faPlayCircle} />
                    {meetingRuntime[meeting.id]?.ended
                      ? "Ended"
                      : (meeting.meetLink || meeting.eventUrl) && meeting.status !== 'expired'
                        ? "Start"
                        : meeting.status === 'expired'
                          ? "Expired"
                          : "Pending"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  };

  const handleTabChange = (tab) => {
    setActiveTab(tab);
  };

  if (!mounted || loading) {
    return (
      <div className={`container-fluid ${isMobile ? "doctor-meetings-mobile" : ""}`}>
        <div className="row">
          <div className="col-12">
            <div
              style={{
                backgroundColor: "#8C181B",
                color: "white",
                padding: isMobile ? "20px 15px" : "20px 25px",
                marginBottom: "0px",
                borderRadius: "16px",
                width: "100%",
                maxWidth: "100%",
                textAlign: "center",
                fontSize: isMobile ? "16px" : "20px",
                fontWeight: "700",
                fontFamily: "Gilroy-Bold, sans-serif",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "12px",
                boxShadow: "0 8px 24px rgba(140, 24, 27, 0.3)"
              }}
            >
              <FontAwesomeIcon icon={faVideo} style={{ fontSize: "20px" }} />
              Loading Doctor Meetings...
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`container-fluid ${isMobile ? "doctor-meetings-mobile" : ""}`}>
      <div className="row">
        <div className="col-12" style={{ padding: isMobile ? "15px" : "25px 0" }}>
          {/* Header Section */}
          <div
            style={{
              marginBottom: isMobile ? "25px" : "35px",
              background: "linear-gradient(135deg, #8C181B 0%, #B5616C 100%)",
              padding: isMobile ? "25px 20px" : "35px 30px",
              borderRadius: "20px",
              boxShadow: "0 10px 30px rgba(140, 24, 27, 0.15)",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: isMobile ? "15px" : "25px",
              }}
            >
              <div
                style={{
                  width: isMobile ? "50px" : "60px",
                  height: isMobile ? "50px" : "60px",
                  backgroundColor: "rgba(255, 255, 255, 0.2)",
                  borderRadius: "16px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  backdropFilter: "blur(10px)",
                }}
              >
                <FontAwesomeIcon 
                  icon={faVideo} 
                  style={{ 
                    fontSize: isMobile ? "24px" : "28px", 
                    color: "#fff" 
                  }} 
                />
              </div>
              <div style={{ flex: 1 }}>
                <h2
                  style={{
                    fontSize: isMobile ? "22px" : "32px",
                    fontFamily: "Gilroy-Bold, sans-serif",
                    fontWeight: "800",
                    color: "#ffffff",
                    margin: 0,
                    textShadow: "0 2px 4px rgba(0,0,0,0.2)"
                  }}
                >
                  Dr. {userData ? `${userData.firstName}` : "Doctor"}'s Meeting Sessions
                </h2>
                <p
                  style={{
                    fontSize: isMobile ? "14px" : "16px",
                    color: "rgba(255, 255, 255, 0.9)",
                    margin: "8px 0 0 0",
                    fontFamily: "Gilroy-Medium, sans-serif"
                  }}
                >
                  Manage your Google Meet sessions with patients
                </p>
              </div>
            </div>
          </div>

          {/* Tabs for Active and Expired Meetings */}
          <div
            style={{
              display: "flex",
              gap: "5px",
              marginBottom: "25px",
              backgroundColor: "#f8f9fa",
              padding: "6px",
              borderRadius: "15px",
              border: "1px solid #e9ecef",
              boxShadow: "0 2px 10px rgba(0,0,0,0.05)",
            }}
          >
            <button
              onClick={() => handleTabChange("active")}
              style={{
                fontSize: isMobile ? "14px" : "16px",
                fontWeight: "600",
                color: activeTab === "active" ? "#ffffff" : "#6c757d",
                backgroundColor: activeTab === "active" ? "#8C181B" : "transparent",
                border: "none",
                padding: isMobile ? "12px 20px" : "15px 30px",
                cursor: "pointer",
                fontFamily: "Gilroy-Bold, sans-serif",
                borderRadius: "12px",
                transition: "all 0.3s ease",
                boxShadow: activeTab === "active" ? "0 4px 15px rgba(140, 24, 27, 0.3)" : "none",
                flex: 1,
              }}
            >
              <FontAwesomeIcon icon={faCalendarCheck} style={{ marginRight: "8px" }} />
              Active ({appointments.length})
            </button>
            <button
              onClick={() => handleTabChange("expired")}
              style={{
                fontSize: isMobile ? "14px" : "16px",
                fontWeight: "600",
                color: activeTab === "expired" ? "#ffffff" : "#6c757d",
                backgroundColor: activeTab === "expired" ? "#8C181B" : "transparent",
                border: "none",
                padding: isMobile ? "12px 20px" : "15px 30px",
                cursor: "pointer",
                fontFamily: "Gilroy-Bold, sans-serif",
                borderRadius: "12px",
                transition: "all 0.3s ease",
                boxShadow: activeTab === "expired" ? "0 4px 15px rgba(140, 24, 27, 0.3)" : "none",
                flex: 1,
              }}
            >
              <FontAwesomeIcon icon={faCalendarTimes} style={{ marginRight: "8px" }} />
              Expired ({expiredMeetings.length})
            </button>
          </div>

          {/* Meetings Content Area */}
          <div
            style={{
              backgroundColor: "#ffffff",
              borderRadius: "20px",
              border: "1px solid #e9ecef",
              width: "100%",
              maxWidth: "100%",
              overflow: "hidden",
              minHeight: "400px",
              boxShadow: "0 10px 40px rgba(0,0,0,0.08)",
            }}
          >
            {activeTab === "active" ? (
              renderMeetings(appointments)
            ) : (
              renderMeetings(expiredMeetings)
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default DoctorMeetings;