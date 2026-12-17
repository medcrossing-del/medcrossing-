import React, { useState, useEffect } from "react";
import Image from "next/image";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faEllipsisH, faCalendarTimes, faCalendarCheck } from "@fortawesome/free-solid-svg-icons";
import { getAppointmentsByPatient, getDoctorById, updateAppointmentStatus } from "../../lib/firestore";
import { auth } from "../../lib/firebase";
import { useNotifications } from "../../contexts/NotificationContext";
import { updateExpiredAppointments, getExpiredAppointments } from "../../lib/expiredAppointments";
import moment from "moment-timezone";
import DoctorAppointmentBooking from "../DoctorProfile/DoctorAppointmentBooking";

// Helper functions for status styling (assuming these are defined elsewhere or globally)
const getStatusColor = (status) => {
  switch (status) {
    case 'confirmed':
      return '#28a745'; // Green
    case 'cancelled':
      return '#dc3545'; // Red
    case 'completed':
      return '#007bff'; // Blue
    default:
      return '#6c757d'; // Gray
  }
};

const getStatusBgColor = (status) => {
  switch (status) {
    case 'confirmed':
      return '#28a74520'; // Light Green
    case 'cancelled':
      return '#dc354520'; // Light Red
    case 'completed':
      return '#007bff20'; // Light Blue
    default:
      return '#6c757d20'; // Light Gray
  }
};


// Helper function to get doctor initials for placeholder
const getDoctorInitials = (doctorName, firstName, lastName) => {
  if (firstName && lastName) {
    return (firstName.charAt(0) + lastName.charAt(0)).toUpperCase();
  }
  if (doctorName) {
    // Remove "Dr." prefix if present
    const cleanName = doctorName.replace(/^Dr\.?\s*/i, "");
    const parts = cleanName.split(" ").filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
    }
    return (parts[0]?.charAt(0) || "D").toUpperCase() + "R";
  }
  return "DR";
};

// Helper function to check if profile image is valid (not a dummy/stock image)
const isValidProfileImage = (imageUrl) => {
  if (!imageUrl || imageUrl.trim() === "") return false;
  const dummyImagePatterns = [
    "randomuser.me", "placeholder.com", "placehold.it", "via.placeholder",
    "picsum.photos", "unsplash.com/photos", "images.unsplash.com", "pravatar.cc",
    "ui-avatars.com", "robohash.org", "cloudflare-ipfs.com",
    "/images/doctor.svg", "/images/doctor1.svg", "/images/doctor2.svg",
    "/images/doctor3.svg", "/images/doctor4.svg", "/images/doctor5.svg",
    "/images/doctor6.svg", "/images/doctor7.svg",
    "default-doctor", "dummy", "placeholder", "stock-photo", "sample-doctor",
  ];
  const lowerUrl = imageUrl.toLowerCase();
  return !dummyImagePatterns.some(pattern => lowerUrl.includes(pattern));
};

// Professional placeholder component for doctor image
const DoctorImagePlaceholder = ({ name, firstName, lastName, size = 60 }) => (
  <div
    style={{
      width: `${size}px`,
      height: `${size}px`,
      borderRadius: size > 80 ? "12px" : "50%",
      background: "linear-gradient(135deg, #912427 0%, #B22222 100%)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      flexShrink: 0,
    }}
  >
    <span
      style={{
        fontSize: `${Math.floor(size / 2.5)}px`,
        fontWeight: "bold",
        color: "#ffffff",
        fontFamily: "Gilroy-Bold, sans-serif",
        textShadow: "0 1px 2px rgba(0,0,0,0.2)",
      }}
    >
      {getDoctorInitials(name, firstName, lastName)}
    </span>
  </div>
);

const PatientAppointments = ({ styles }) => {
  const [appointments, setAppointments] = useState([]);
  const [expiredAppointments, setExpiredAppointments] = useState([]);
  const [activeTab, setActiveTab] = useState("active"); // "active", "expired", or "completed"
  const [loading, setLoading] = useState(true);
  const [mounted, setMounted] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [isTablet, setIsTablet] = useState(false);
  const [dropdownIndex, setDropdownIndex] = useState(null);
  const [rescheduleModal, setRescheduleModal] = useState({
    open: false,
    appointmentId: "",
    doctorName: "",
    doctorId: "",
    doctorData: null,
    isVipDoctor: false,
    originalTimezone: "Asia/Karachi",
    date: "",
    time: "",
  });
  const [rescheduleSubmitting, setRescheduleSubmitting] = useState(false);
  const { showSuccess, showError, showWarning } = useNotifications();

  const normalizeStatus = (status) => String(status || "").trim().toLowerCase();

  const toInputTime = (timeValue) => {
    const raw = String(timeValue || "").trim().toUpperCase();
    if (!raw) return "";

    if (/^\d{2}:\d{2}$/.test(raw)) {
      return raw;
    }

    const match = raw.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/);
    if (!match) return "";

    let hours = Number(match[1]);
    const minutes = match[2];
    const period = match[3];

    if (period === "PM" && hours !== 12) hours += 12;
    if (period === "AM" && hours === 12) hours = 0;

    return `${String(hours).padStart(2, "0")}:${minutes}`;
  };

  const toTwelveHourTime = (timeValue) => {
    const raw = String(timeValue || "").trim();
    if (!raw) return "";

    const match24 = raw.match(/^(\d{1,2}):(\d{2})$/);
    if (!match24) return raw.toUpperCase();

    let hours = Number(match24[1]);
    const minutes = match24[2];
    const period = hours >= 12 ? "PM" : "AM";
    hours = hours % 12;
    if (hours === 0) hours = 12;
    return `${hours}:${minutes} ${period}`;
  };

  const resolveAppointmentOutcomeType = (appointment) => {
    const explicitOutcome = String(appointment?.participationOutcome || "").trim().toLowerCase();
    if (explicitOutcome) return explicitOutcome;

    const rawStatus = normalizeStatus(appointment?.status);
    if (rawStatus === "doctor_no_show") return "doctor_no_show";
    if (Boolean(appointment?.patientNoShow)) return "patient_no_show";
    if (Boolean(appointment?.doctorNoShow) && !Boolean(appointment?.patientNoShow)) return "doctor_no_show";
    return "";
  };

  const decorateAppointmentRecord = (appointment) => {
    const rawStatus = normalizeStatus(appointment?.status || "pending");
    const meetingOutcome = resolveAppointmentOutcomeType(appointment);
    const uiStatus = rawStatus === "doctor_no_show" ? "expired" : rawStatus;

    const defaultPatientNotice =
      meetingOutcome === "doctor_no_show"
        ? "Doctor did not join this session. You can reschedule without extra payment."
        : meetingOutcome === "patient_no_show"
          ? "You did not join this appointment. This expired session is not eligible for refund."
          : uiStatus === "expired"
            ? "This appointment has expired."
            : "";

    const shouldTreatAsExpired =
      uiStatus === "expired" || meetingOutcome === "doctor_no_show" || meetingOutcome === "patient_no_show";

    return {
      ...appointment,
      status: uiStatus,
      rawStatus,
      meetingOutcome,
      isExpired: Boolean(appointment?.isExpired || shouldTreatAsExpired),
      rescheduleEligible: Boolean(appointment?.rescheduleEligible || meetingOutcome === "doctor_no_show"),
      refundPolicy: String(appointment?.refundPolicy || "").trim().toLowerCase(),
      patientNotice: String(appointment?.patientNotice || defaultPatientNotice),
      doctorNoShow: Boolean(appointment?.doctorNoShow || meetingOutcome === "doctor_no_show"),
      patientNoShow: Boolean(appointment?.patientNoShow || meetingOutcome === "patient_no_show"),
    };
  };

  const resolveDoctorRescheduleContext = (appointment) => {
    const appointmentData = appointment?.appointmentData || {};
    const doctorId = String(appointmentData?.doctorId || appointment?.doctorId || "").trim();
    const normalizedDoctorName = String(
      appointment?.doctorName || appointmentData?.doctorName || "",
    )
      .replace(/^Dr\.?\s*/i, "")
      .trim();
    const doctorNameParts = normalizedDoctorName.split(" ").filter(Boolean);

    const firstName =
      String(
        appointment?.doctorFirstName ||
          appointmentData?.doctorFirstName ||
          doctorNameParts[0] ||
          "Doctor",
      ).trim() || "Doctor";
    const lastName =
      String(
        appointment?.doctorLastName ||
          appointmentData?.doctorLastName ||
          doctorNameParts.slice(1).join(" ") ||
          "",
      ).trim();

    const displayName = normalizedDoctorName
      ? `Dr. ${normalizedDoctorName}`
      : `Dr. ${firstName}${lastName ? ` ${lastName}` : ""}`;

    return {
      doctorId,
      doctorData: {
        id: doctorId,
        firstName,
        lastName,
        fullName: displayName,
        specialityDisplay:
          appointmentData?.specialty ||
          appointmentData?.specialityDisplay ||
          appointmentData?.specialization ||
          "",
      },
      isVipDoctor: Boolean(
        appointmentData?.isVipDoctor ||
          appointmentData?.vipDoctor ||
          appointmentData?.doctorType === "vip",
      ),
      originalTimezone:
        String(appointmentData?.originalTimezone || "").trim() ||
        "Asia/Karachi",
    };
  };

  const handleRescheduleSlotSelected = (slotData) => {
    const selectedDate = String(
      slotData?.selectedDate || slotData?.appointmentDate || "",
    ).trim();
    const selectedTime = String(
      slotData?.selectedTime || slotData?.appointmentTime || "",
    ).trim();

    setRescheduleModal((prev) => ({
      ...prev,
      date: selectedDate || prev.date,
      time: selectedTime ? toInputTime(selectedTime) : prev.time,
    }));
  };

  const openFreeRescheduleModal = (appointment) => {
    if (!appointment?.rescheduleEligible && appointment?.meetingOutcome !== "doctor_no_show") {
      showWarning(
        "Reschedule Not Available",
        "Free reschedule is only available when doctor missed the meeting.",
      );
      return;
    }

    const rescheduleContext = resolveDoctorRescheduleContext(appointment);
    if (!rescheduleContext.doctorId) {
      showError(
        "Doctor Availability Missing",
        "Unable to load doctor slots for this appointment. Please contact support.",
      );
      return;
    }

    setRescheduleModal({
      open: true,
      appointmentId: appointment.id,
      doctorName: appointment.doctorName || "Doctor",
      doctorId: rescheduleContext.doctorId,
      doctorData: rescheduleContext.doctorData,
      isVipDoctor: rescheduleContext.isVipDoctor,
      originalTimezone: rescheduleContext.originalTimezone,
      date: String(appointment.appointmentData?.appointmentDate || ""),
      time: toInputTime(appointment.appointmentData?.appointmentTime || appointment.time),
    });
  };

  const closeRescheduleModal = () => {
    if (rescheduleSubmitting) return;
    setRescheduleModal({
      open: false,
      appointmentId: "",
      doctorName: "",
      doctorId: "",
      doctorData: null,
      isVipDoctor: false,
      originalTimezone: "Asia/Karachi",
      date: "",
      time: "",
    });
  };

  const submitFreeReschedule = async () => {
    if (!rescheduleModal.doctorId) {
      showError(
        "Doctor Availability Missing",
        "Unable to verify doctor schedule for this reschedule request.",
      );
      return;
    }

    if (!rescheduleModal.appointmentId || !rescheduleModal.date || !rescheduleModal.time) {
      showWarning("Missing Details", "Please select both date and time.");
      return;
    }

    const userData = localStorage.getItem("userData");
    if (!userData) {
      showError("Authentication Error", "Please login again to continue.");
      return;
    }

    const selectedDateTime = new Date(`${rescheduleModal.date}T${rescheduleModal.time}:00`);
    if (Number.isNaN(selectedDateTime.getTime())) {
      showError("Invalid Schedule", "Please choose a valid date and time.");
      return;
    }

    setRescheduleSubmitting(true);

    try {
      const user = JSON.parse(userData);

      const response = await fetch("/api/appointments/reschedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          appointmentId: rescheduleModal.appointmentId,
          actorEmail: user.email,
          actorType: "patient",
          newAppointmentDate: rescheduleModal.date,
          newAppointmentTime: toTwelveHourTime(rescheduleModal.time),
          originalTimezone: rescheduleModal.originalTimezone || "Asia/Karachi",
        }),
      });

      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload?.ok) {
        showError(
          "Reschedule Failed",
          payload?.reason || "Unable to reschedule appointment right now.",
        );
        return;
      }

      showSuccess(
        "Rescheduled Successfully",
        `Your appointment with ${rescheduleModal.doctorName} has been moved without additional payment.`,
      );

      closeRescheduleModal();
      await fetchPatientAppointments();
    } catch (error) {
      console.error("Free reschedule error:", error);
      showError("Reschedule Failed", "Something went wrong while rescheduling.");
    } finally {
      setRescheduleSubmitting(false);
    }
  };

  const isExpiredAppointment = (appointment) =>
    normalizeStatus(appointment?.status) === "expired" || !!appointment?.isExpired;
  const isCompletedAppointment = (appointment) =>
    normalizeStatus(appointment?.status) === "completed";
  const isCancelledAppointment = (appointment) =>
    normalizeStatus(appointment?.status) === "cancelled";
  const isActiveAppointment = (appointment) =>
    !isExpiredAppointment(appointment) &&
    !isCompletedAppointment(appointment) &&
    !isCancelledAppointment(appointment);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Handle appointment actions
  const handleAppointmentAction = async (appointmentId, action) => {
    try {
      let newStatus;

      switch (action) {
        case 'cancel':
          newStatus = 'cancelled';
          break;
        case 'reschedule':
          {
            const selectedAppointment = appointments.find((apt) => apt.id === appointmentId);
            if (!selectedAppointment) {
              showError('Appointment Not Found', 'Unable to locate this appointment.');
              setDropdownIndex(null);
              return;
            }

            if (selectedAppointment.meetingOutcome === 'doctor_no_show' || selectedAppointment.rescheduleEligible) {
              openFreeRescheduleModal(selectedAppointment);
              setDropdownIndex(null);
              return;
            }

            if (selectedAppointment.meetingOutcome === 'patient_no_show') {
              showWarning(
                'No Refund Policy',
                selectedAppointment.patientNotice || 'You did not join this appointment. It is not eligible for refund or free reschedule.',
              );
              setDropdownIndex(null);
              return;
            }

            showWarning(
              'Reschedule Unavailable',
              'This appointment is not eligible for free reschedule. Please contact support for further help.',
            );
          }
          setDropdownIndex(null);
          return;
        default:
          return;
      }

      // Update appointment status
      let result;
      if (action === "cancel") {
        const currentUser = auth.currentUser;
        if (!currentUser) {
          throw new Error("Please sign in again before cancelling this appointment.");
        }

        const token = await currentUser.getIdToken();
        const response = await fetch("/api/appointments/cancel", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ appointmentId }),
        });
        const payload = await response.json();
        if (!response.ok || !payload.success) {
          throw new Error(payload.error || "Unable to cancel appointment.");
        }
        result = payload;
      } else {
        result = await updateAppointmentStatus(appointmentId, newStatus);
      }

      if (result.success) {
        // Update local state
        setAppointments(prev => 
          prev.map(apt => 
            apt.id === appointmentId 
              ? { ...apt, status: newStatus }
              : apt
          )
        );

        if (action === "cancel" && result.refundEmailError) {
          showError("Appointment Cancelled", result.refundEmailError);
        } else if (action === "cancel" && result.refundNotApplicable) {
          showSuccess(
            "Appointment Cancelled",
            "The appointment was cancelled. No payment was recorded, so no refund email was needed.",
          );
        } else {
          showSuccess(
            action === "cancel" ? "Appointment Cancelled" : "Appointment Updated",
            action === "cancel"
              ? "Your cancellation is recorded. The refund email includes the expected refund amount and processing time."
              : "Appointment updated successfully!",
          );
        }
      } else {
        showError(
          'Update Failed',
          `Failed to ${action} appointment. Please try again.`
        );
      }
    } catch (error) {
      console.error(`Error ${action}ing appointment:`, error);
      showError(
        'Update Failed',
        `Failed to ${action} appointment. Please try again.`
      );
    }

    setDropdownIndex(null);
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownIndex !== null && !event.target.closest('.dropdown-container')) {
        setDropdownIndex(null);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [dropdownIndex]);

  // Check screen size
  useEffect(() => {
    const checkScreenSize = () => {
      const width = window.innerWidth;
      setIsMobile(width < 768);
      setIsTablet(width >= 768 && width < 1024);
    };

    checkScreenSize();
    window.addEventListener('resize', checkScreenSize);
    return () => window.removeEventListener('resize', checkScreenSize);
  }, []);

  // Fetch patient appointments
  const fetchPatientAppointments = async () => {
    try {
      if (typeof window === "undefined") {
        setLoading(false);
        return;
      }

      const patientData = localStorage.getItem("userData");
      if (!patientData) {
        setLoading(false);
        return;
      }

      const patient = JSON.parse(patientData);
      const patientEmail = patient.email;
      const patientUserId = patient.uid || patient.userId || patient.id || null;

      const appointmentsResult = await getAppointmentsByPatient(patientEmail, patientUserId);

      if (appointmentsResult.success) {

        // Process each appointment to get doctor details and format data
        const processedAppointments = await Promise.all(
          appointmentsResult.appointments.map(async (appointment) => {
            const formattedDate = appointment.appointmentDate
              ? new Date(appointment.appointmentDate).toLocaleDateString(
                  "en-US",
                  {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  },
                )
              : "Unknown Date";

            // Get doctor details
            let doctorImage = null; // No default dummy image
            let doctorName = appointment.doctorName || "Dr. " + appointment.doctorFirstName;
            let doctorFirstName = appointment.doctorFirstName || "";
            let doctorLastName = appointment.doctorLastName || "";
            let location = "Online";

            if (appointment.doctorId) {
              try {
                const doctorResult = await getDoctorById(appointment.doctorId);
                if (doctorResult.success && doctorResult.doctor) {
                  const doctor = doctorResult.doctor;
                  doctorImage = doctor.profileImage || null;
                  doctorFirstName = doctor.firstName || "";
                  doctorLastName = doctor.lastName || "";
                  doctorName = doctor.fullName || 
                              (doctor.firstName && doctor.lastName
                                ? `Dr. ${doctor.firstName} ${doctor.lastName}`
                                : doctor.name || doctorName);
                  location = doctor.location || "Online";
                }
              } catch (error) {
                console.error("Error fetching doctor details:", error);
              }
            }

            // Check if appointment is expired using UTC-based logic
            let isExpired = false;
            if (appointment.appointmentDate && appointment.appointmentTime && appointment.status !== "completed" && appointment.status !== "cancelled" && appointment.status !== "expired") {
              // Use UTC-based expiry check for all appointments
              const { isMeetingExpired } = require('../../lib/expiredMeetings');
              isExpired = isMeetingExpired(
                appointment.appointmentDate, 
                appointment.appointmentTime, 
                appointment.duration || "15 Min"
              );
              
            }

            return decorateAppointmentRecord({
              id: appointment.id,
              doctorId: appointment.doctorId || "",
              doctorName: doctorName,
              doctorFirstName: doctorFirstName,
              doctorLastName: doctorLastName,
              image: doctorImage,
              location: location,
              appointmentType: appointment.appointmentType || "Online",
              date: formattedDate,
              time: appointment.appointmentTime || "3:00 pm",
              duration: appointment.duration || "15 Min",
              status: isExpired ? "expired" : (appointment.status || "pending"),
              appointmentData: appointment,
              isExpired: isExpired,
              expiredAt: isExpired ? new Date().toISOString() : null,
              participationOutcome: appointment.participationOutcome,
              doctorNoShow: appointment.doctorNoShow,
              patientNoShow: appointment.patientNoShow,
              rescheduleEligible: appointment.rescheduleEligible,
              refundPolicy: appointment.refundPolicy,
              patientNotice: appointment.patientNotice,
            });
          }),
        );

        setAppointments(processedAppointments);
      } else {
        console.error(
          "Failed to fetch patient appointments:",
          appointmentsResult.error,
        );
        setAppointments([]);
      }
    } catch (error) {
      console.error("Error in fetchPatientAppointments:", error);
      setAppointments([]);
    }

    setLoading(false);
  };


  useEffect(() => {
    if (mounted) {
      fetchPatientAppointments();
    }
  }, [mounted]);

  // Check for expired appointments every 30 seconds
  useEffect(() => {
    if (!mounted) return;

    const checkAndUpdateExpiredAppointments = () => {
      if (appointments.length === 0) return;

      let needsStateUpdate = false;
      const updatedAppointments = [...appointments];

      const { isMeetingExpired } = require('../../lib/expiredMeetings');

      appointments.forEach((appointment, index) => {
        if (appointment.status !== 'expired' && !appointment.isExpired && 
            appointment.status !== 'completed' && appointment.status !== 'cancelled') {
          
          let shouldExpire = false;

          // Use a single UTC-aware expiry calculation for both meeting and regular appointments.
          shouldExpire = isMeetingExpired(
            appointment.appointmentData?.appointmentDate,
            appointment.appointmentData?.appointmentTime,
            appointment.appointmentData?.duration || appointment.duration || "15 Min",
            appointment.appointmentData
          );

          if (shouldExpire) {
            needsStateUpdate = true;
            
            // Mark appointment as expired
            updatedAppointments[index] = {
              ...appointment,
              status: 'expired',
              isExpired: true,
              expiredAt: moment().utc().toISOString()
            };
          }
        }
      });

      if (needsStateUpdate) {
        setAppointments(updatedAppointments);
      }
    };

    // Run immediately
    checkAndUpdateExpiredAppointments();

    // Set up interval for periodic checks
    const intervalId = setInterval(checkAndUpdateExpiredAppointments, 30000);
    return () => clearInterval(intervalId);
  }, [mounted, appointments.length]);


  if (!mounted || loading) {
    return (
      <div style={{
        backgroundColor: "#ffffff",
        borderRadius: "12px",
        padding: "30px",
        boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
        textAlign: "center"
      }}>
        <h2
          style={{
            fontSize: "24px",
            fontWeight: "600",
            color: "#333",
            marginBottom: "30px",
            ...(styles?.bold || {}),
          }}
        >
          Appointments
        </h2>
        <p style={{ color: "#666", ...(styles?.subheading || {}) }}>Loading appointments...</p>
      </div>
    );
  }

  const activeAppointments = appointments.filter(isActiveAppointment);
  const completedAppointments = appointments.filter(isCompletedAppointment);
  const expiredAppointmentsList = appointments.filter(isExpiredAppointment);



  return (
    <div style={{
      backgroundColor: "#ffffff",
      borderRadius: "12px",
      padding: isMobile ? "15px" : isTablet ? "20px" : "30px",
      boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
      width: "100%",
      maxWidth: "100%",
      overflow: "hidden"
    }}>
      <div style={{
        display: "flex",
        flexDirection: isMobile ? "column" : "row",
        justifyContent: "space-between",
        alignItems: isMobile ? "flex-start" : "center",
        marginBottom: isMobile ? "20px" : "30px",
        gap: isMobile ? "15px" : "0"
      }}>
        <h2
          style={{
            fontSize: isMobile ? "18px" : isTablet ? "20px" : "24px",
            fontWeight: "600",
            color: "#333",
            margin: 0,
            ...(styles?.bold || {}),
          }}
        >
          Appointments
        </h2>

        {/* Tab Navigation */}
        <div style={{
          display: "flex",
          backgroundColor: "#f8f9fa",
          borderRadius: "12px",
          padding: "4px",
          gap: "4px",
          flexWrap: "wrap"
        }}>
          <button
            onClick={() => setActiveTab("active")}
            style={{
              padding: isMobile ? "8px 12px" : "10px 16px",
              borderRadius: "8px",
              border: "none",
              fontSize: isMobile ? "12px" : "14px",
              fontWeight: "600",
              cursor: "pointer",
              backgroundColor: activeTab === "active" ? "#8C181B" : "transparent",
              color: activeTab === "active" ? "white" : "#666",
              transition: "all 0.3s ease",
              display: "flex",
              alignItems: "center",
              gap: "6px"
            }}
          >
            <FontAwesomeIcon icon={faCalendarCheck} />
            Active ({activeAppointments.length})
          </button>
          <button
            onClick={() => setActiveTab("completed")}
            style={{
              padding: isMobile ? "8px 12px" : "10px 16px",
              borderRadius: "8px",
              border: "none",
              fontSize: isMobile ? "12px" : "14px",
              fontWeight: "600",
              cursor: "pointer",
              backgroundColor: activeTab === "completed" ? "#8C181B" : "transparent",
              color: activeTab === "completed" ? "white" : "#666",
              transition: "all 0.3s ease",
              display: "flex",
              alignItems: "center",
              gap: "6px"
            }}
          >
            <FontAwesomeIcon icon={faCalendarCheck} />
            Completed ({completedAppointments.length})
          </button>
          <button
            onClick={() => setActiveTab("expired")}
            style={{
              padding: isMobile ? "8px 12px" : "10px 16px",
              borderRadius: "8px",
              border: "none",
              fontSize: isMobile ? "12px" : "14px",
              fontWeight: "600",
              cursor: "pointer",
              backgroundColor: activeTab === "expired" ? "#8C181B" : "transparent",
              color: activeTab === "expired" ? "white" : "#666",
              transition: "all 0.3s ease",
              display: "flex",
              alignItems: "center",
              gap: "6px"
            }}
          >
            <FontAwesomeIcon icon={faCalendarTimes} />
            Expired ({expiredAppointmentsList.length})
          </button>
        </div>
      </div>

      {/* Show active, completed, or expired appointments based on active tab */}
      {activeTab === "active" ? (
        activeAppointments.length === 0 ? (
          <div style={{
            textAlign: "center",
            padding: isMobile ? "30px 15px" : "40px 20px"
          }}>
            <FontAwesomeIcon icon={faCalendarCheck} style={{ fontSize: "48px", color: "#ddd", marginBottom: "15px" }} />
            <p style={{
              color: "#666",
              fontSize: isMobile ? "14px" : "16px",
              marginBottom: "10px",
              ...(styles?.subheading || {})
            }}>
              No active appointments found
            </p>
            <p style={{
              color: "#999",
              fontSize: isMobile ? "12px" : "14px",
              ...(styles?.subheading || {})
            }}>
              Book an appointment with a doctor to see it here
            </p>
          </div>
        ) : (
          <div style={{
            display: "flex",
            flexDirection: "column",
            gap: isMobile ? "15px" : "20px",
            width: "100%"
          }}>
            {activeAppointments.map((appointment, index) => (
          <div
            key={appointment.id}
            style={{
              display: "flex",
              flexDirection: isMobile ? "column" : "row",
              alignItems: isMobile ? "flex-start" : "center",
              padding: isMobile ? "15px" : isTablet ? "18px" : "20px",
              backgroundColor: "#f8f9fa",
              borderRadius: "12px",
              gap: isMobile ? "12px" : isTablet ? "15px" : "20px",
              transition: "all 0.3s ease",
              cursor: "pointer",
              width: "100%",
              boxSizing: "border-box"
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = "#f1f3f4";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = "#f8f9fa";
            }}
          >
            {/* Mobile Layout */}
            {isMobile ? (
              <div style={{
                display: "flex",
                flexDirection: "column",
                width: "100%",
                gap: "0px"
              }}>
                {/* Header Section with Doctor Info */}
                <div style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "15px",
                  marginBottom: "15px",
                  paddingBottom: "12px",
                  borderBottom: "2px solid #f1f3f4"
                }}>
                  <div
                    style={{
                      width: "60px",
                      height: "60px",
                      borderRadius: "15px",
                      overflow: "hidden",
                      flexShrink: 0,
                      border: "3px solid #8C181B20"
                    }}
                  >
                    {isValidProfileImage(appointment.image) ? (
                      <Image
                        src={appointment.image}
                        alt={appointment.doctorName}
                        width={60}
                        height={60}
                        style={{
                          width: "100%",
                          height: "100%",
                          objectFit: "cover"
                        }}
                      />
                    ) : (
                      <DoctorImagePlaceholder 
                        name={appointment.doctorName}
                        firstName={appointment.doctorFirstName}
                        lastName={appointment.doctorLastName}
                        size={60}
                      />
                    )}
                  </div>

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <h4
                      style={{
                        fontSize: "16px",
                        fontWeight: "700",
                        color: "#2c3e50",
                        margin: "0 0 6px 0",
                        lineHeight: "1.2",
                        wordBreak: "break-word",
                        ...(styles?.bold || {})
                      }}
                    >
                      {appointment.doctorName}
                    </h4>
                    <div style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                      marginBottom: "4px"
                    }}>
                      <div style={{
                        width: "8px",
                        height: "8px",
                        borderRadius: "50%",
                        backgroundColor: "#28a745"
                      }}></div>
                      <p
                        style={{
                          fontSize: "13px",
                          color: "#6c757d",
                          margin: 0,
                          fontWeight: "500",
                          ...(styles?.subheading || {})
                        }}
                      >
                        {appointment.location}
                      </p>
                    </div>
                    <span style={{
                      fontSize: "11px",
                      color: "#8C181B",
                      backgroundColor: "#8C181B15",
                      padding: "2px 8px",
                      borderRadius: "10px",
                      fontWeight: "600",
                      ...(styles?.subheading || {})
                    }}>
                      Confirmed
                    </span>
                  </div>

                  <div 
                    className="dropdown-container"
                    style={{
                      flexShrink: 0,
                      padding: "8px",
                      borderRadius: "8px",
                      backgroundColor: "#f8f9fa",
                      position: "relative"
                    }}
                  >
                    <FontAwesomeIcon
                      icon={faEllipsisH}
                      style={{
                        color: "#6c757d",
                        cursor: "pointer",
                        fontSize: "16px"
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        setDropdownIndex(dropdownIndex === index ? null : index);
                      }}
                    />
                    {dropdownIndex === index && (
                      <div
                        style={{
                          position: "absolute",
                          right: "0px",
                          top: "100%",
                          zIndex: 9999,
                          minWidth: "180px",
                          backgroundColor: "#fff",
                          border: "1px solid #ddd",
                          borderRadius: "8px",
                          boxShadow: "0 5px 15px rgba(0,0,0,0.1)",
                          padding: "5px 0",
                          marginTop: "5px"
                        }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        {appointment.status !== 'cancelled' && appointment.status !== 'completed' && (
                          <>
                            <button
                              style={{
                                display: "block",
                                width: "100%",
                                padding: "8px 15px",
                                border: "none",
                                background: "none",
                                textAlign: "left",
                                cursor: "pointer",
                                fontSize: "14px",
                                color: "#333",
                              }}
                              onMouseEnter={(e) =>
                                (e.target.style.backgroundColor = "#f8f9fa")
                              }
                              onMouseLeave={(e) =>
                                (e.target.style.backgroundColor = "transparent")
                              }
                              onClick={() =>
                                handleAppointmentAction(
                                  appointment.id,
                                  "reschedule"
                                )
                              }
                            >
                              Reschedule
                            </button>
                            <button
                              style={{
                                display: "block",
                                width: "100%",
                                padding: "8px 15px",
                                border: "none",
                                background: "none",
                                textAlign: "left",
                                cursor: "pointer",
                                fontSize: "14px",
                                color: "#dc3545",
                              }}
                              onMouseEnter={(e) =>
                                (e.target.style.backgroundColor = "#f8f9fa")
                              }
                              onMouseLeave={(e) =>
                                (e.target.style.backgroundColor = "transparent")
                              }
                              onClick={() =>
                                handleAppointmentAction(
                                  appointment.id,
                                  "cancel"
                                )
                              }
                            >
                              Cancel Appointment
                            </button>
                          </>
                        )}
                        {(appointment.status === 'cancelled' || appointment.status === 'completed') && (
                          <div style={{
                            padding: "8px 15px",
                            fontSize: "14px",
                            color: "#6c757d",
                            textAlign: "center"
                          }}>
                            No actions available
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Appointment Details Grid */}
                <div style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: "15px",
                  width: "100%"
                }}>
                  {/* Date Card */}
                  <div style={{
                    backgroundColor: "#f8f9fa",
                    padding: "12px",
                    borderRadius: "12px",
                    textAlign: "center",
                    border: "1px solid #e9ecef"
                  }}>
                    <div style={{
                      fontSize: "10px",
                      color: "#6c757d",
                      fontWeight: "600",
                      marginBottom: "4px",
                      textTransform: "uppercase",
                      letterSpacing: "0.5px",
                      ...(styles?.subheading || {})
                    }}>
                      📅 Date
                    </div>
                    <div style={{
                      fontSize: "14px",
                      color: "#2c3e50",
                      fontWeight: "700",
                      lineHeight: "1.2",
                      ...(styles?.bold || {})
                    }}>
                      {appointment.date}
                    </div>
                  </div>

                  {/* Time Card */}
                  <div style={{
                    backgroundColor: "#f8f9fa",
                    padding: "12px",
                    borderRadius: "12px",
                    textAlign: "center",
                    border: "1px solid #e9ecef"
                  }}>
                    <div style={{
                      fontSize: "10px",
                      color: "#6c757d",
                      fontWeight: "600",
                      marginBottom: "4px",
                      textTransform: "uppercase",
                      letterSpacing: "0.5px",
                      ...(styles?.subheading || {})
                    }}>
                      ⏰ Time
                    </div>
                    <div style={{
                      fontSize: "14px",
                      color: "#2c3e50",
                      fontWeight: "700",
                      lineHeight: "1.2",
                      ...(styles?.bold || {})
                    }}>
                      {appointment.time}
                    </div>
                  </div>
                </div>

                {/* Duration & Action Row */}
                <div style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginTop: "15px",
                  paddingTop: "12px",
                  borderTop: "1px solid #e9ecef"
                }}>
                  <div style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px"
                  }}>
                    <div style={{
                      width: "24px",
                      height: "24px",
                      borderRadius: "6px",
                      backgroundColor: "#8C181B15",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center"
                    }}>
                      <span style={{ fontSize: "12px" }}>⏱️</span>
                    </div>
                    <div>
                      <div style={{
                        fontSize: "10px",
                        color: "#6c757d",
                        fontWeight: "500",
                        ...(styles?.subheading || {})
                      }}>
                        Duration
                      </div>
                      <div style={{
                        fontSize: "13px",
                        color: "#8C181B",
                        fontWeight: "700",
                        ...(styles?.bold || {})
                      }}>
                        {appointment.duration}
                      </div>
                    </div>
                  </div>

                  <button style={{
                    backgroundColor: "#8C181B",
                    color: "white",
                    border: "none",
                    borderRadius: "8px",
                    padding: "8px 16px",
                    fontSize: "12px",
                    fontWeight: "600",
                    cursor: "pointer",
                    transition: "all 0.3s ease"
                  }}>
                    View Details
                  </button>
                </div>
              </div>
            ) : (
              /* Desktop/Tablet Layout */
              <>
                {/* Doctor Image */}
                <div
                  style={{
                    width: isTablet ? "60px" : "70px",
                    height: isTablet ? "60px" : "70px",
                    borderRadius: "12px",
                    overflow: "hidden",
                    flexShrink: 0
                  }}
                >
                  {isValidProfileImage(appointment.image) ? (
                    <Image
                      src={appointment.image}
                      alt={appointment.doctorName}
                      width={isTablet ? 60 : 70}
                      height={isTablet ? 60 : 70}
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "cover"
                      }}
                    />
                  ) : (
                    <DoctorImagePlaceholder 
                      name={appointment.doctorName}
                      firstName={appointment.doctorFirstName}
                      lastName={appointment.doctorLastName}
                      size={isTablet ? 60 : 70}
                    />
                  )}
                </div>

                {/* Doctor Name */}
                <div style={{
                  flex: isTablet ? "2" : "1",
                  minWidth: isTablet ? "120px" : "150px"
                }}>
                  <h4
                    style={{
                      fontSize: isTablet ? "15px" : "16px",
                      fontWeight: "600",
                      color: "#333",
                      margin: 0,
                      wordBreak: "break-word",
                      ...(styles?.bold || {})
                    }}
                  >
                    {appointment.doctorName}
                  </h4>
                </div>

                {/* Location */}
                <div style={{
                  flex: "1",
                  minWidth: isTablet ? "80px" : "100px",
                  display: isTablet ? "none" : "block"
                }}>
                  <p
                    style={{
                      fontSize: "14px",
                      color: "#666",
                      margin: 0,
                      wordBreak: "break-word"
                    }}
                  >
                    {appointment.location}
                  </p>
                </div>

                {/* Date */}
                <div style={{
                  flex: "1",
                  minWidth: isTablet ? "90px" : "120px"
                }}>
                  <p
                    style={{
                      fontSize: isTablet ? "13px" : "14px",
                      color: "#666",
                      margin: 0,
                      wordBreak: "break-word"
                    }}
                  >
                    {appointment.date}
                  </p>
                </div>

                {/* Time */}
                <div style={{
                  flex: "1",
                  minWidth: isTablet ? "70px" : "100px"
                }}>
                  <p
                    style={{
                      fontSize: isTablet ? "13px" : "14px",
                      color: "#666",
                      margin: 0,
                      ...(styles?.subheading || {})
                    }}
                  >
                    {appointment.time}
                  </p>
                </div>

                {/* Duration */}
                <div style={{
                  flex: "1",
                  minWidth: isTablet ? "60px" : "80px"
                }}>
                  <p
                    style={{
                      fontSize: isTablet ? "13px" : "14px",
                      color: "#8C181B",
                      margin: 0,
                      fontWeight: "500",
                      ...(styles?.subheading || {})
                    }}
                  >
                    {appointment.duration}
                  </p>
                </div>

                {/* Options */}
                <div 
                  className="dropdown-container"
                  style={{ 
                    flexShrink: 0,
                    position: "relative"
                  }}
                >
                  <FontAwesomeIcon
                    icon={faEllipsisH}
                    style={{
                      color: "#666",
                      cursor: "pointer",
                      fontSize: isTablet ? "14px" : "16px"
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      setDropdownIndex(dropdownIndex === index ? null : index);
                    }}
                  />
                  {dropdownIndex === index && (
                    <div
                      style={{
                        position: "absolute",
                        right: "0px",
                        top: "100%",
                        zIndex: 9999,
                        minWidth: "180px",
                        backgroundColor: "#fff",
                        border: "1px solid #ddd",
                        borderRadius: "8px",
                        boxShadow: "0 5px 15px rgba(0,0,0,0.1)",
                        padding: "5px 0",
                        marginTop: "5px"
                      }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      {appointment.status !== 'cancelled' && appointment.status !== 'completed' && (
                        <>
                          <button
                            style={{
                              display: "block",
                              width: "100%",
                              padding: "8px 15px",
                              border: "none",
                              background: "none",
                              textAlign: "left",
                              cursor: "pointer",
                              fontSize: "14px",
                              color: "#333",
                            }}
                            onMouseEnter={(e) =>
                              (e.target.style.backgroundColor = "#f8f9fa")
                            }
                            onMouseLeave={(e) =>
                              (e.target.style.backgroundColor = "transparent")
                            }
                            onClick={() =>
                              handleAppointmentAction(
                                appointment.id,
                                "reschedule"
                              )
                            }
                          >
                            Reschedule
                          </button>
                          <button
                            style={{
                              display: "block",
                              width: "100%",
                              padding: "8px 15px",
                              border: "none",
                              background: "none",
                              textAlign: "left",
                              cursor: "pointer",
                              fontSize: "14px",
                              color: "#dc3545",
                            }}
                            onMouseEnter={(e) =>
                              (e.target.style.backgroundColor = "#f8f9fa")
                            }
                            onMouseLeave={(e) =>
                              (e.target.style.backgroundColor = "transparent")
                            }
                            onClick={() =>
                              handleAppointmentAction(
                                appointment.id,
                                "cancel"
                              )
                            }
                          >
                            Cancel Appointment
                          </button>
                        </>
                      )}
                      {(appointment.status === 'cancelled' || appointment.status === 'completed') && (
                        <div style={{
                          padding: "8px 15px",
                          fontSize: "14px",
                          color: "#6c757d",
                          textAlign: "center"
                        }}>
                          No actions available
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        ))}
          </div>
        )
      ) : activeTab === "completed" ? (
        /* Completed Appointments Tab */
        completedAppointments.length === 0 ? (
          <div style={{
            textAlign: "center",
            padding: isMobile ? "30px 15px" : "40px 20px"
          }}>
            <FontAwesomeIcon icon={faCalendarCheck} style={{ fontSize: "48px", color: "#ddd", marginBottom: "15px" }} />
            <p style={{
              color: "#666",
              fontSize: isMobile ? "14px" : "16px",
              marginBottom: "10px",
              ...(styles?.subheading || {})
            }}>
              No completed appointments found
            </p>
            <p style={{
              color: "#999",
              fontSize: isMobile ? "12px" : "14px",
              ...(styles?.subheading || {})
            }}>
              Completed appointments will appear here
            </p>
          </div>
        ) : (
          <div style={{
            display: "flex",
            flexDirection: "column",
            gap: isMobile ? "15px" : "20px",
            width: "100%"
          }}>
            {completedAppointments.map((appointment, index) => (
              <div
                key={appointment.id}
                style={{
                  display: "flex",
                  flexDirection: isMobile ? "column" : "row",
                  alignItems: isMobile ? "flex-start" : "center",
                  padding: isMobile ? "15px" : isTablet ? "18px" : "20px",
                  backgroundColor: "#f0f8f0", // Light green background for completed
                  borderRadius: "12px",
                  gap: isMobile ? "12px" : isTablet ? "15px" : "20px",
                  border: "1px solid #c8e6c9",
                  width: "100%",
                  boxSizing: "border-box"
                }}
              >
                {/* Mobile Layout for Completed */}
                {isMobile ? (
                  <div style={{
                    display: "flex",
                    flexDirection: "column",
                    width: "100%",
                    gap: "0px"
                  }}>
                    {/* Header Section with Doctor Info */}
                    <div style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "15px",
                      marginBottom: "15px",
                      paddingBottom: "12px",
                      borderBottom: "2px solid #c8e6c9"
                    }}>
                      <div
                        style={{
                          width: "60px",
                          height: "60px",
                          borderRadius: "15px",
                          overflow: "hidden",
                          flexShrink: 0,
                          border: "3px solid #4caf50"
                        }}
                      >
                        {isValidProfileImage(appointment.image) ? (
                          <Image
                            src={appointment.image}
                            alt={appointment.doctorName}
                            width={60}
                            height={60}
                            style={{
                              width: "100%",
                              height: "100%",
                              objectFit: "cover"
                            }}
                          />
                        ) : (
                          <DoctorImagePlaceholder 
                            name={appointment.doctorName}
                            firstName={appointment.doctorFirstName}
                            lastName={appointment.doctorLastName}
                            size={60}
                          />
                        )}
                      </div>

                      <div style={{ flex: 1, minWidth: 0 }}>
                        <h4
                          style={{
                            fontSize: "16px",
                            fontWeight: "700",
                            color: "#2c3e50",
                            margin: "0 0 6px 0",
                            lineHeight: "1.2",
                            wordBreak: "break-word",
                            ...(styles?.bold || {})
                          }}
                        >
                          {appointment.doctorName}
                        </h4>
                        <div style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                          marginBottom: "4px"
                        }}>
                          <div style={{
                            width: "8px",
                            height: "8px",
                            borderRadius: "50%",
                            backgroundColor: "#4caf50"
                          }}></div>
                          <p
                            style={{
                              fontSize: "13px",
                              color: "#6c757d",
                              margin: 0,
                              fontWeight: "500",
                              ...(styles?.subheading || {})
                            }}
                          >
                            {appointment.location}
                          </p>
                        </div>
                        <span style={{
                          fontSize: "11px",
                          color: "#4caf50",
                          backgroundColor: "#c8e6c9",
                          padding: "2px 8px",
                          borderRadius: "10px",
                          fontWeight: "600",
                          ...(styles?.subheading || {})
                        }}>
                          Completed
                        </span>
                      </div>
                    </div>

                    {/* Appointment Details Grid */}
                    <div style={{
                      display: "grid",
                      gridTemplateColumns: "1fr 1fr",
                      gap: "15px",
                      width: "100%"
                    }}>
                      {/* Date Card */}
                      <div style={{
                        backgroundColor: "#c8e6c9",
                        padding: "12px",
                        borderRadius: "12px",
                        textAlign: "center",
                        border: "1px solid #a5d6a7"
                      }}>
                        <div style={{
                          fontSize: "10px",
                          color: "#2e7d32",
                          fontWeight: "600",
                          marginBottom: "4px",
                          textTransform: "uppercase",
                          letterSpacing: "0.5px",
                          ...(styles?.subheading || {})
                        }}>
                          📅 Date
                        </div>
                        <div style={{
                          fontSize: "14px",
                          color: "#2c3e50",
                          fontWeight: "700",
                          lineHeight: "1.2",
                          ...(styles?.bold || {})
                        }}>
                          {appointment.date}
                        </div>
                      </div>

                      {/* Time Card */}
                      <div style={{
                        backgroundColor: "#c8e6c9",
                        padding: "12px",
                        borderRadius: "12px",
                        textAlign: "center",
                        border: "1px solid #a5d6a7"
                      }}>
                        <div style={{
                          fontSize: "10px",
                          color: "#2e7d32",
                          fontWeight: "600",
                          marginBottom: "4px",
                          textTransform: "uppercase",
                          letterSpacing: "0.5px",
                          ...(styles?.subheading || {})
                        }}>
                          ⏰ Time
                        </div>
                        <div style={{
                          fontSize: "14px",
                          color: "#2c3e50",
                          fontWeight: "700",
                          lineHeight: "1.2",
                          ...(styles?.bold || {})
                        }}>
                          {appointment.time}
                        </div>
                      </div>
                    </div>

                    {/* Duration & Status Row */}
                    <div style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginTop: "15px",
                      paddingTop: "12px",
                      borderTop: "1px solid #a5d6a7"
                    }}>
                      <div style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px"
                      }}>
                        <div style={{
                          width: "24px",
                          height: "24px",
                          borderRadius: "6px",
                          backgroundColor: "#c8e6c9",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center"
                        }}>
                          <span style={{ fontSize: "12px" }}>⏱️</span>
                        </div>
                        <div>
                          <div style={{
                            fontSize: "10px",
                            color: "#2e7d32",
                            fontWeight: "500",
                            ...(styles?.subheading || {})
                          }}>
                            Duration
                          </div>
                          <div style={{
                            fontSize: "13px",
                            color: "#4caf50",
                            fontWeight: "700",
                            ...(styles?.bold || {})
                          }}>
                            {appointment.duration}
                          </div>
                        </div>
                      </div>

                      <div style={{
                        fontSize: "12px",
                        color: "#4caf50",
                        fontWeight: "600",
                        backgroundColor: "#c8e6c9",
                        padding: "6px 12px",
                        borderRadius: "8px"
                      }}>
                        ✅ Completed
                      </div>
                    </div>
                  </div>
                ) : (
                  /* Desktop/Tablet Layout for Completed */
                  <>
                    {/* Doctor Image */}
                    <div
                      style={{
                        width: isTablet ? "60px" : "70px",
                        height: isTablet ? "60px" : "70px",
                        borderRadius: "12px",
                        overflow: "hidden",
                        flexShrink: 0,
                        border: "2px solid #4caf50"
                      }}
                    >
                      {isValidProfileImage(appointment.image) ? (
                        <Image
                          src={appointment.image}
                          alt={appointment.doctorName}
                          width={isTablet ? 60 : 70}
                          height={isTablet ? 60 : 70}
                          style={{
                            width: "100%",
                            height: "100%",
                            objectFit: "cover"
                          }}
                        />
                      ) : (
                        <DoctorImagePlaceholder 
                          name={appointment.doctorName}
                          firstName={appointment.doctorFirstName}
                          lastName={appointment.doctorLastName}
                          size={isTablet ? 60 : 70}
                        />
                      )}
                    </div>

                    {/* Doctor Name */}
                    <div style={{
                      flex: isTablet ? "2" : "1",
                      minWidth: isTablet ? "120px" : "150px"
                    }}>
                      <h4
                        style={{
                          fontSize: isTablet ? "15px" : "16px",
                          fontWeight: "600",
                          color: "#333",
                          margin: 0,
                          wordBreak: "break-word",
                          ...(styles?.bold || {})
                        }}
                      >
                        {appointment.doctorName}
                      </h4>
                    </div>

                    {/* Location */}
                    <div style={{
                      flex: "1",
                      minWidth: isTablet ? "80px" : "100px",
                      display: isTablet ? "none" : "block"
                    }}>
                      <p
                        style={{
                          fontSize: "14px",
                          color: "#666",
                          margin: 0,
                          wordBreak: "break-word"
                        }}
                      >
                        {appointment.location}
                      </p>
                    </div>

                    {/* Date */}
                    <div style={{
                      flex: "1",
                      minWidth: isTablet ? "90px" : "120px"
                    }}>
                      <p
                        style={{
                          fontSize: isTablet ? "13px" : "14px",
                          color: "#666",
                          margin: 0,
                          wordBreak: "break-word"
                        }}
                      >
                        {appointment.date}
                      </p>
                    </div>

                    {/* Time */}
                    <div style={{
                      flex: "1",
                      minWidth: isTablet ? "70px" : "100px"
                    }}>
                      <p
                        style={{
                          fontSize: isTablet ? "13px" : "14px",
                          color: "#666",
                          margin: 0,
                          ...(styles?.subheading || {})
                        }}
                      >
                        {appointment.time}
                      </p>
                    </div>

                    {/* Duration */}
                    <div style={{
                      flex: "1",
                      minWidth: isTablet ? "60px" : "80px"
                    }}>
                      <p
                        style={{
                          fontSize: isTablet ? "13px" : "14px",
                          color: "#4caf50",
                          margin: 0,
                          fontWeight: "500",
                          ...(styles?.subheading || {})
                        }}
                      >
                        {appointment.duration}
                      </p>
                    </div>

                    {/* Status */}
                    <div style={{ 
                      flexShrink: 0,
                      fontSize: isTablet ? "12px" : "14px",
                      color: "#4caf50",
                      fontWeight: "600",
                      backgroundColor: "#c8e6c9",
                      padding: "6px 12px",
                      borderRadius: "8px"
                    }}>
                      ✅ Completed
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        )
      ) : (
        /* Expired Appointments Tab */
        expiredAppointmentsList.length === 0 ? (
          <div style={{
            textAlign: "center",
            padding: isMobile ? "30px 15px" : "40px 20px"
          }}>
            <FontAwesomeIcon icon={faCalendarTimes} style={{ fontSize: "48px", color: "#ddd", marginBottom: "15px" }} />
            <p style={{
              color: "#666",
              fontSize: isMobile ? "14px" : "16px",
              marginBottom: "10px",
              ...(styles?.subheading || {})
            }}>
              No expired appointments found
            </p>
            <p style={{
              color: "#999",
              fontSize: isMobile ? "12px" : "14px",
              ...(styles?.subheading || {})
            }}>
              Expired appointments will appear here automatically
            </p>
          </div>
        ) : (
          <div style={{
            display: "flex",
            flexDirection: "column",
            gap: isMobile ? "15px" : "20px",
            width: "100%"
          }}>
            {expiredAppointmentsList.map((appointment, index) => (
              <div
                key={appointment.id}
                style={{
                  display: "flex",
                  flexDirection: isMobile ? "column" : "row",
                  alignItems: isMobile ? "flex-start" : "center",
                  padding: isMobile ? "15px" : isTablet ? "18px" : "20px",
                  backgroundColor: appointment.meetingOutcome === "doctor_no_show" ? "#f5fcff" : appointment.meetingOutcome === "patient_no_show" ? "#fff1f3" : "#fdf2f2",
                  borderRadius: "12px",
                  gap: isMobile ? "12px" : isTablet ? "15px" : "20px",
                  border: appointment.meetingOutcome === "doctor_no_show" ? "1px solid #bee3f8" : appointment.meetingOutcome === "patient_no_show" ? "1px solid #fecdd3" : "1px solid #fed7d7",
                  opacity: "0.8", // Slightly faded
                  width: "100%",
                  boxSizing: "border-box"
                }}
              >
                {/* Mobile Layout for Expired */}
                {isMobile ? (
                  <div style={{
                    display: "flex",
                    flexDirection: "column",
                    width: "100%",
                    gap: "0px"
                  }}>
                    {/* Header Section with Doctor Info */}
                    <div style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "15px",
                      marginBottom: "15px",
                      paddingBottom: "12px",
                      borderBottom: "2px solid #fed7d7"
                    }}>
                      <div
                        style={{
                          width: "60px",
                          height: "60px",
                          borderRadius: "15px",
                          overflow: "hidden",
                          flexShrink: 0,
                          border: "3px solid #fed7d7",
                          filter: "grayscale(50%)"
                        }}
                      >
                        {isValidProfileImage(appointment.image) ? (
                          <Image
                            src={appointment.image}
                            alt={appointment.doctorName}
                            width={60}
                            height={60}
                            style={{
                              width: "100%",
                              height: "100%",
                              objectFit: "cover"
                            }}
                          />
                        ) : (
                          <DoctorImagePlaceholder 
                            name={appointment.doctorName}
                            firstName={appointment.doctorFirstName}
                            lastName={appointment.doctorLastName}
                            size={60}
                          />
                        )}
                      </div>

                      <div style={{ flex: 1, minWidth: 0 }}>
                        <h4
                          style={{
                            fontSize: "16px",
                            fontWeight: "700",
                            color: "#2c3e50",
                            margin: "0 0 6px 0",
                            lineHeight: "1.2",
                            wordBreak: "break-word",
                            ...(styles?.bold || {})
                          }}
                        >
                          {appointment.doctorName}
                        </h4>
                        <div style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                          marginBottom: "4px"
                        }}>
                          <div style={{
                            width: "8px",
                            height: "8px",
                            borderRadius: "50%",
                            backgroundColor: appointment.meetingOutcome === "doctor_no_show" ? "#1f7a8c" : appointment.meetingOutcome === "patient_no_show" ? "#e11d48" : "#e53e3e"
                          }}></div>
                          <p
                            style={{
                              fontSize: "13px",
                              color: "#6c757d",
                              margin: 0,
                              fontWeight: "500",
                              ...(styles?.subheading || {})
                            }}
                          >
                            {appointment.location}
                          </p>
                        </div>
                        <span style={{
                          fontSize: "11px",
                          color: appointment.meetingOutcome === "doctor_no_show" ? "#1f7a8c" : appointment.meetingOutcome === "patient_no_show" ? "#be123c" : "#e53e3e",
                          backgroundColor: appointment.meetingOutcome === "doctor_no_show" ? "#e0f2ff" : appointment.meetingOutcome === "patient_no_show" ? "#ffe4e6" : "#fed7d7",
                          padding: "2px 8px",
                          borderRadius: "10px",
                          fontWeight: "600",
                          ...(styles?.subheading || {})
                        }}>
                          {appointment.meetingOutcome === "doctor_no_show"
                            ? "Doctor No-Show"
                            : appointment.meetingOutcome === "patient_no_show"
                              ? "Patient No-Show"
                              : "Expired"}
                        </span>
                      </div>
                    </div>

                    {/* Appointment Details Grid */}
                    <div style={{
                      display: "grid",
                      gridTemplateColumns: "1fr 1fr",
                      gap: "15px",
                      width: "100%"
                    }}>
                      {/* Date Card */}
                      <div style={{
                        backgroundColor: "#fed7d7",
                        padding: "12px",
                        borderRadius: "12px",
                        textAlign: "center",
                        border: "1px solid #feb2b2"
                      }}>
                        <div style={{
                          fontSize: "10px",
                          color: "#9b2c2c",
                          fontWeight: "600",
                          marginBottom: "4px",
                          textTransform: "uppercase",
                          letterSpacing: "0.5px",
                          ...(styles?.subheading || {})
                        }}>
                          📅 Date
                        </div>
                        <div style={{
                          fontSize: "14px",
                          color: "#2c3e50",
                          fontWeight: "700",
                          lineHeight: "1.2",
                          ...(styles?.bold || {})
                        }}>
                          {appointment.date}
                        </div>
                      </div>

                      {/* Time Card */}
                      <div style={{
                        backgroundColor: "#fed7d7",
                        padding: "12px",
                        borderRadius: "12px",
                        textAlign: "center",
                        border: "1px solid #feb2b2"
                      }}>
                        <div style={{
                          fontSize: "10px",
                          color: "#9b2c2c",
                          fontWeight: "600",
                          marginBottom: "4px",
                          textTransform: "uppercase",
                          letterSpacing: "0.5px",
                          ...(styles?.subheading || {})
                        }}>
                          ⏰ Time
                        </div>
                        <div style={{
                          fontSize: "14px",
                          color: "#2c3e50",
                          fontWeight: "700",
                          lineHeight: "1.2",
                          ...(styles?.bold || {})
                        }}>
                          {appointment.time}
                        </div>
                      </div>
                    </div>

                    {/* Duration & Status Row */}
                    <div style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginTop: "15px",
                      paddingTop: "12px",
                      borderTop: "1px solid #feb2b2"
                    }}>
                      <div style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px"
                      }}>
                        <div style={{
                          width: "24px",
                          height: "24px",
                          borderRadius: "6px",
                          backgroundColor: "#fed7d7",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center"
                        }}>
                          <span style={{ fontSize: "12px" }}>⏱️</span>
                        </div>
                        <div>
                          <div style={{
                            fontSize: "10px",
                            color: "#9b2c2c",
                            fontWeight: "500",
                            ...(styles?.subheading || {})
                          }}>
                            Duration
                          </div>
                          <div style={{
                            fontSize: "13px",
                            color: "#e53e3e",
                            fontWeight: "700",
                            ...(styles?.bold || {})
                          }}>
                            {appointment.duration}
                          </div>
                        </div>
                      </div>

                      <div style={{
                        fontSize: "12px",
                        color: appointment.meetingOutcome === "doctor_no_show" ? "#1f7a8c" : appointment.meetingOutcome === "patient_no_show" ? "#be123c" : "#e53e3e",
                        fontWeight: "600",
                        backgroundColor: appointment.meetingOutcome === "doctor_no_show" ? "#e0f2ff" : appointment.meetingOutcome === "patient_no_show" ? "#ffe4e6" : "#fed7d7",
                        padding: "6px 12px",
                        borderRadius: "8px"
                      }}>
                        {appointment.meetingOutcome === "doctor_no_show"
                          ? "Doctor No-Show"
                          : appointment.meetingOutcome === "patient_no_show"
                            ? "Patient No-Show"
                            : "Expired"}
                      </div>
                    </div>

                    <div
                      style={{
                        marginTop: "12px",
                        borderRadius: "10px",
                        border: appointment.meetingOutcome === "doctor_no_show" ? "1px solid #bae6fd" : "1px solid #fecdd3",
                        backgroundColor: appointment.meetingOutcome === "doctor_no_show" ? "#f0f9ff" : "#fff7f7",
                        padding: "10px 12px",
                      }}
                    >
                      <div
                        style={{
                          fontSize: "13px",
                          color: "#475569",
                          lineHeight: "1.45",
                          fontFamily: "Gilroy-Medium, sans-serif",
                        }}
                      >
                        {appointment.patientNotice || "This appointment has expired."}
                      </div>

                      {appointment.meetingOutcome === "doctor_no_show" && appointment.rescheduleEligible && (
                        <button
                          onClick={() => openFreeRescheduleModal(appointment)}
                          style={{
                            marginTop: "10px",
                            width: "100%",
                            border: "none",
                            borderRadius: "8px",
                            background: "linear-gradient(135deg, #1f7a8c 0%, #2d9cdb 100%)",
                            color: "#fff",
                            padding: "9px 12px",
                            fontSize: "13px",
                            fontWeight: "700",
                            cursor: "pointer",
                            fontFamily: "Gilroy-Bold, sans-serif",
                          }}
                        >
                          Reschedule Free
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  /* Desktop/Tablet Layout for Expired */
                  <>
                    {/* Doctor Image */}
                    <div
                      style={{
                        width: isTablet ? "60px" : "70px",
                        height: isTablet ? "60px" : "70px",
                        borderRadius: "12px",
                        overflow: "hidden",
                        flexShrink: 0,
                        filter: "grayscale(50%)"
                      }}
                    >
                      {isValidProfileImage(appointment.image) ? (
                        <Image
                          src={appointment.image}
                          alt={appointment.doctorName}
                          width={isTablet ? 60 : 70}
                          height={isTablet ? 60 : 70}
                          style={{
                            width: "100%",
                            height: "100%",
                            objectFit: "cover"
                          }}
                        />
                      ) : (
                        <DoctorImagePlaceholder 
                          name={appointment.doctorName}
                          firstName={appointment.doctorFirstName}
                          lastName={appointment.doctorLastName}
                          size={isTablet ? 60 : 70}
                        />
                      )}
                    </div>

                    {/* Doctor Name */}
                    <div style={{
                      flex: isTablet ? "2" : "1",
                      minWidth: isTablet ? "120px" : "150px"
                    }}>
                      <h4
                        style={{
                          fontSize: isTablet ? "15px" : "16px",
                          fontWeight: "600",
                          color: "#333",
                          margin: 0,
                          wordBreak: "break-word",
                          ...(styles?.bold || {})
                        }}
                      >
                        {appointment.doctorName}
                      </h4>
                    </div>

                    {/* Location */}
                    <div style={{
                      flex: "1",
                      minWidth: isTablet ? "80px" : "100px",
                      display: isTablet ? "none" : "block"
                    }}>
                      <p
                        style={{
                          fontSize: "14px",
                          color: "#666",
                          margin: 0,
                          wordBreak: "break-word"
                        }}
                      >
                        {appointment.location}
                      </p>
                    </div>

                    {/* Date */}
                    <div style={{
                      flex: "1",
                      minWidth: isTablet ? "90px" : "120px"
                    }}>
                      <p
                        style={{
                          fontSize: isTablet ? "13px" : "14px",
                          color: "#666",
                          margin: 0,
                          wordBreak: "break-word"
                        }}
                      >
                        {appointment.date}
                      </p>
                    </div>

                    {/* Time */}
                    <div style={{
                      flex: "1",
                      minWidth: isTablet ? "70px" : "100px"
                    }}>
                      <p
                        style={{
                          fontSize: isTablet ? "13px" : "14px",
                          color: "#666",
                          margin: 0,
                          ...(styles?.subheading || {})
                        }}
                      >
                        {appointment.time}
                      </p>
                    </div>

                    {/* Duration */}
                    <div style={{
                      flex: "1",
                      minWidth: isTablet ? "60px" : "80px"
                    }}>
                      <p
                        style={{
                          fontSize: isTablet ? "13px" : "14px",
                          color: appointment.meetingOutcome === "doctor_no_show" ? "#1f7a8c" : appointment.meetingOutcome === "patient_no_show" ? "#be123c" : "#e53e3e",
                          margin: 0,
                          fontWeight: "500",
                          ...(styles?.subheading || {})
                        }}
                      >
                        {appointment.duration}
                      </p>
                    </div>

                    {/* Status + Notice */}
                    <div style={{ flexShrink: 0, minWidth: isTablet ? "190px" : "230px" }}>
                      <div style={{ 
                        fontSize: isTablet ? "12px" : "14px",
                        color: appointment.meetingOutcome === "doctor_no_show" ? "#1f7a8c" : appointment.meetingOutcome === "patient_no_show" ? "#be123c" : "#e53e3e",
                        fontWeight: "600",
                        backgroundColor: appointment.meetingOutcome === "doctor_no_show" ? "#e0f2ff" : appointment.meetingOutcome === "patient_no_show" ? "#ffe4e6" : "#fed7d7",
                        padding: "6px 12px",
                        borderRadius: "8px",
                        textAlign: "center",
                      }}>
                        {appointment.meetingOutcome === "doctor_no_show"
                          ? "Doctor No-Show"
                          : appointment.meetingOutcome === "patient_no_show"
                            ? "Patient No-Show"
                            : "Expired"}
                      </div>
                      <div
                        style={{
                          marginTop: "8px",
                          fontSize: isTablet ? "11px" : "12px",
                          color: "#5f6b7a",
                          lineHeight: "1.4",
                          textAlign: "left",
                        }}
                      >
                        {appointment.patientNotice || "This appointment has expired."}
                      </div>
                      {appointment.meetingOutcome === "doctor_no_show" && appointment.rescheduleEligible && (
                        <button
                          onClick={() => openFreeRescheduleModal(appointment)}
                          style={{
                            marginTop: "8px",
                            width: "100%",
                            border: "none",
                            borderRadius: "8px",
                            background: "linear-gradient(135deg, #1f7a8c 0%, #2d9cdb 100%)",
                            color: "#fff",
                            padding: "8px 10px",
                            fontSize: "12px",
                            fontWeight: "700",
                            cursor: "pointer",
                            fontFamily: "Gilroy-Bold, sans-serif",
                          }}
                        >
                          Reschedule Free
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        )
      )}

      {rescheduleModal.open && (
        <div
          onClick={closeRescheduleModal}
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(15, 23, 42, 0.45)",
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "center",
            zIndex: 1200,
            padding: isMobile ? "10px" : "24px",
            overflowY: "auto",
            WebkitOverflowScrolling: "touch",
          }}
        >
          <div
            onClick={(event) => event.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: isMobile ? "100%" : "560px",
              backgroundColor: "#ffffff",
              borderRadius: "16px",
              border: "1px solid #e2e8f0",
              boxShadow: "0 14px 40px rgba(15, 23, 42, 0.22)",
              padding: isMobile ? "18px" : "22px",
              maxHeight: isMobile ? "calc(100dvh - 20px)" : "calc(100vh - 48px)",
              overflowY: "auto",
              overscrollBehavior: "contain",
            }}
          >
            <h3
              style={{
                margin: 0,
                fontSize: "20px",
                color: "#0f172a",
                fontFamily: "Gilroy-Bold, sans-serif",
              }}
            >
              Free Reschedule
            </h3>
            <p
              style={{
                marginTop: "8px",
                marginBottom: "16px",
                fontSize: "14px",
                lineHeight: "1.5",
                color: "#475569",
                fontFamily: "Gilroy-Medium, sans-serif",
              }}
            >
              Doctor missed this appointment. Choose a new slot and your appointment with {rescheduleModal.doctorName || "the doctor"} will be moved without extra charges.
            </p>

            <DoctorAppointmentBooking
              doctorData={rescheduleModal.doctorData}
              onTimeSlotSelected={handleRescheduleSlotSelected}
              selectedDate={rescheduleModal.date}
              selectedTime={toTwelveHourTime(rescheduleModal.time)}
              isVipDoctor={rescheduleModal.isVipDoctor}
              isEmbedded={true}
              showHeader={false}
              dateLabel="Select New Appointment Date"
              datePlaceholder="Choose available date"
            />

            {rescheduleModal.date && rescheduleModal.time && (
              <div
                style={{
                  marginTop: "12px",
                  border: "1px solid #dbeafe",
                  backgroundColor: "#f8fbff",
                  borderRadius: "10px",
                  padding: "10px 12px",
                  fontFamily: "Gilroy-Medium, sans-serif",
                  fontSize: "13px",
                  color: "#1e3a8a",
                }}
              >
                Selected Slot: {rescheduleModal.date} at {toTwelveHourTime(rescheduleModal.time)}
              </div>
            )}

            <div
              style={{
                marginTop: "16px",
                fontSize: "12px",
                color: "#64748b",
                fontFamily: "Gilroy-Medium, sans-serif",
              }}
            >
              Timezone: {Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"}
            </div>

            <div
              style={{
                marginTop: "20px",
                display: "flex",
                flexDirection: isMobile ? "column" : "row",
                justifyContent: "flex-end",
                gap: "10px",
              }}
            >
              <button
                onClick={closeRescheduleModal}
                disabled={rescheduleSubmitting}
                style={{
                  border: "1px solid #cbd5e1",
                  backgroundColor: "#ffffff",
                  color: "#334155",
                  borderRadius: "10px",
                  padding: "10px 14px",
                  fontSize: "13px",
                  fontWeight: "700",
                  fontFamily: "Gilroy-Bold, sans-serif",
                  cursor: rescheduleSubmitting ? "not-allowed" : "pointer",
                }}
              >
                Cancel
              </button>
              <button
                onClick={submitFreeReschedule}
                disabled={rescheduleSubmitting || !rescheduleModal.date || !rescheduleModal.time}
                style={{
                  border: "none",
                  background: "linear-gradient(135deg, #1f7a8c 0%, #2d9cdb 100%)",
                  color: "#ffffff",
                  borderRadius: "10px",
                  padding: "10px 14px",
                  fontSize: "13px",
                  fontWeight: "700",
                  fontFamily: "Gilroy-Bold, sans-serif",
                  cursor: rescheduleSubmitting ? "not-allowed" : "pointer",
                  opacity: rescheduleSubmitting || !rescheduleModal.date || !rescheduleModal.time ? 0.75 : 1,
                }}
              >
                {rescheduleSubmitting ? "Rescheduling..." : "Confirm Reschedule"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PatientAppointments;
