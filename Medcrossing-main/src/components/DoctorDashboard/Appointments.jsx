"use client";
import React, { useState, useEffect } from "react";
import Image from "next/image";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faEllipsisV, faCalendarAlt } from "@fortawesome/free-solid-svg-icons";
import {
  getAppointmentsByDoctor,
  updateAppointmentStatus,
  getPatientByEmail,
} from "../../lib/appointments";
import { getUserProfile } from "../../lib/auth";
import { getSafeExternalUrl } from "../../lib/safeUrl";
import moment from "moment-timezone";

const COUNTRY_CODE_TO_NAME = {
  "+92": "Pakistan",
  "92": "Pakistan",
  "+1": "USA",
  "1": "USA",
  "+44": "United Kingdom",
  "44": "United Kingdom",
  "+91": "India",
  "91": "India",
  "+971": "United Arab Emirates",
  "971": "United Arab Emirates",
};

function normalizeCountryCode(value) {
  const raw = String(value || "").trim();
  if (!raw) {
    return "";
  }

  if (raw.startsWith("+")) {
    return raw;
  }

  const digits = raw.replace(/\D/g, "");
  return digits ? `+${digits}` : "";
}

function resolveCountryLabel(appointment, patientDetails) {
  const directCountry =
    String(
      patientDetails?.country ||
        appointment?.patientCountry ||
        appointment?.country ||
        "",
    ).trim();

  if (directCountry) {
    return directCountry;
  }

  const countryCode = normalizeCountryCode(
    patientDetails?.countryCode ||
      appointment?.patientCountryCode ||
      appointment?.countryCode,
  );

  if (countryCode && COUNTRY_CODE_TO_NAME[countryCode]) {
    return COUNTRY_CODE_TO_NAME[countryCode];
  }

  return countryCode || "N/A";
}

function resolveAppointmentOutcomeType(appointment) {
  const explicitOutcome = String(appointment?.participationOutcome || "").trim().toLowerCase();
  if (explicitOutcome) return explicitOutcome;

  const normalizedStatus = String(appointment?.status || "").trim().toLowerCase();
  if (normalizedStatus === "doctor_no_show") return "doctor_no_show";
  if (Boolean(appointment?.patientNoShow)) return "patient_no_show";
  if (Boolean(appointment?.doctorNoShow) && !Boolean(appointment?.patientNoShow)) return "doctor_no_show";

  return "";
}

function getDoctorOutcomeInfo(appointment) {
  if (appointment?.meetingOutcome === "doctor_no_show") {
    return {
      label: "Doctor No-Show",
      badgeText: "YOU MISSED",
      badgeBg: "#fff7ed",
      badgeColor: "#9c4221",
      message:
        "You did not join this appointment. Patient is eligible to reschedule without extra payment.",
    };
  }

  if (appointment?.meetingOutcome === "patient_no_show") {
    return {
      label: "Patient No-Show",
      badgeText: "PATIENT NO-SHOW",
      badgeBg: "#fff1f3",
      badgeColor: "#9b2c2c",
      message:
        "Patient did not join this appointment. The session ended as patient no-show.",
    };
  }

  return {
    label: "Expired",
    badgeText: "EXPIRED",
    badgeBg: "#f8d7da",
    badgeColor: "#721c24",
    message: "This appointment has expired.",
  };
}

const Appointments = ({ userData, styles = {} }) => {
  const [dropdownIndex, setDropdownIndex] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [mounted, setMounted] = useState(false);
  const [showCalendar, setShowCalendar] = useState(false);
  const [selectedDate, setSelectedDate] = useState(null); // Start with no date filter to show all appointments
  const [currentCalendarDate, setCurrentCalendarDate] = useState(new Date());
  const [isMobile, setIsMobile] = useState(false);
  const [isTablet, setIsTablet] = useState(false);
  const [activeTab, setActiveTab] = useState("upcoming"); // State to manage active tab

  useEffect(() => {
    setMounted(true);
  }, []);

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

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      // Check if click is outside dropdown
      if (dropdownIndex !== null && !event.target.closest(".dropdown-menu") && !event.target.closest(".fa-ellipsis-v")) {
        setDropdownIndex(null);
      }
      // Check if click is outside calendar
      if (showCalendar && !event.target.closest(".calendar-container")) {
        setShowCalendar(false);
      }
    };

    document.addEventListener("click", handleClickOutside);
    return () => {
      document.removeEventListener("click", handleClickOutside);
    };
  }, [dropdownIndex, showCalendar]);

  const fetchDoctorAppointments = async () => {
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

        const today = new Date();
        today.setHours(0, 0, 0, 0); // Reset time for accurate comparison

        const processedAppointments = await Promise.all(
          appointmentsResult.appointments.map(async (appointment) => {
            // Safely handle appointment date with proper null checks
            let appointmentDate;
            if (appointment.appointmentDate) {
              appointmentDate = new Date(appointment.appointmentDate);
              // Check if the date is valid
              if (isNaN(appointmentDate.getTime())) {
                appointmentDate = appointment.createdAt ? new Date(appointment.createdAt) : new Date();
              }
            } else if (appointment.createdAt) {
              appointmentDate = new Date(appointment.createdAt);
            } else {
              appointmentDate = new Date(); // Fallback to current date
            }

            const formattedDate = (() => {
              try {
                if (!appointmentDate || appointmentDate === null || appointmentDate === undefined) {
                  return "Unknown Date";
                }
                if (isNaN(appointmentDate.getTime())) {
                  return "Unknown Date";
                }
                return appointmentDate.toLocaleDateString("en-US", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                });
              } catch (error) {
                console.error("Error formatting date:", error);
                return "Unknown Date";
              }
            })();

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

            const normalizedStatus = String(appointment?.status || "").trim().toLowerCase();
            const meetingOutcome = resolveAppointmentOutcomeType(appointment);

            // Check if appointment is expired using UTC-based logic
            let isExpired =
              normalizedStatus === "expired" ||
              normalizedStatus === "doctor_no_show" ||
              meetingOutcome === "doctor_no_show" ||
              meetingOutcome === "patient_no_show";

            // First check if already marked as expired in database
            if (isExpired) {
              isExpired = true;
            } else if (appointmentDate && !isNaN(appointmentDate.getTime()) &&
                      normalizedStatus !== "completed" && normalizedStatus !== "cancelled") {
              // For meetings with meetLink or eventUrl, use proper duration-based expiry check
              if (appointment.meetLink || appointment.eventUrl) {
                // Import the expiredMeetings utility
                const { isMeetingExpired } = await import('../../lib/expiredMeetings');
                isExpired = isMeetingExpired(
                  appointment.appointmentDate, 
                  appointment.appointmentTime, 
                  appointment.duration || "15 Min"
                );
              } else {
                // For regular appointments, use UTC-based expiry check
                const { isMeetingExpired } = await import('../../lib/expiredMeetings');
                isExpired = isMeetingExpired(
                  appointment.appointmentDate, 
                  appointment.appointmentTime, 
                  "15 Min" // Default buffer for regular appointments
                );

              }
            }

            const uiStatus = normalizedStatus === "doctor_no_show" ? "expired" : (appointment.status || "pending");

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
              country: resolveCountryLabel(appointment, patientDetails),
              startsAt: appointment.appointmentTime || "3:00 pm",
              action: getActionText(uiStatus),
              status: uiStatus,
              rawStatus: normalizedStatus,
              meetingOutcome,
              doctorNoShow: Boolean(appointment?.doctorNoShow || meetingOutcome === "doctor_no_show"),
              patientNoShow: Boolean(appointment?.patientNoShow || meetingOutcome === "patient_no_show"),
              doctorNotice: String(appointment?.doctorNotice || ""),
              patientNotice: String(appointment?.patientNotice || ""),
              refundPolicy: String(appointment?.refundPolicy || "").trim().toLowerCase(),
              rescheduleEligible: Boolean(appointment?.rescheduleEligible),
              patientEmail: appointment.patientEmail,
              date: formattedDate,
              appointmentData: appointment,
              patientDetails: patientDetails,
              appointmentDateTime: appointmentDate, // Store full date and time for filtering
              isExpired: isExpired, // Add isExpired flag
              expiredAt: isExpired && appointmentDate ? appointmentDate.toISOString() : null, // Store expiry date if expired with null check
            };
          }),
        );

        // Sort appointments by date and time, with expired ones at the end
        processedAppointments.sort((a, b) => {
          if (a.isExpired && !b.isExpired) return 1;
          if (!a.isExpired && b.isExpired) return -1;

          // If both are expired or both are not, sort by date and time
          if (a.appointmentDateTime < b.appointmentDateTime) return -1;
          if (a.appointmentDateTime > b.appointmentDateTime) return 1;
          return 0;
        });


        setAppointments(processedAppointments);
      } else {
        console.error(
          "Failed to fetch doctor appointments:",
          appointmentsResult.error,
        );
        setAppointments([]);
      }
    } catch (error) {
      console.error("Error in fetchDoctorAppointments:", error);
      setAppointments([]);
    }

    setLoading(false);
  };

  useEffect(() => {
    if (mounted) {
      fetchDoctorAppointments();
    }
  }, [mounted]);

  // Check for expired appointments and move them - run on mount and every 30 seconds
  useEffect(() => {
    if (!mounted) return;

    const checkAndMoveExpiredAppointments = async () => {
      if (appointments.length === 0) return;

      let needsStateUpdate = false;
      let updatedAppointments = [...appointments];

      // Check each appointment for expiration
      for (const appointment of appointments) {
        if (appointment.status !== 'expired' && !appointment.isExpired && 
            appointment.status !== 'completed' && appointment.status !== 'cancelled') {
          let shouldExpire = false;

          // Check if it's a meeting (has meetLink or eventUrl)
          if (appointment.appointmentData?.meetLink || appointment.appointmentData?.eventUrl) {
            // Use the meeting expiry logic
            const { isMeetingExpired } = await import('../../lib/expiredMeetings');
            shouldExpire = isMeetingExpired(
              appointment.appointmentData.appointmentDate,
              appointment.appointmentData.appointmentTime,
              appointment.appointmentData.duration || "15 Min"
            );
          } else {
            // For regular appointments, check if appointment time + buffer has passed
            try {
              const appointmentTimeStr = appointment.startsAt || appointment.appointmentData?.appointmentTime || "12:00 PM";
              const appointmentDateStr = appointment.appointmentData?.appointmentDate;

              if (appointmentDateStr && appointmentTimeStr) {
                const [time, period] = appointmentTimeStr.split(' ');
                const [hours, minutes] = time.split(':');
                let hour24 = parseInt(hours);

                if (period === 'PM' && hour24 !== 12) {
                  hour24 += 12;
                } else if (period === 'AM' && hour24 === 12) {
                  hour24 = 0;
                }

                const appointmentDateTime = new Date(appointmentDateStr);
                appointmentDateTime.setHours(hour24, parseInt(minutes || 0), 0, 0);

                // Add 15 minute buffer for regular appointments
                const appointmentEndTime = new Date(appointmentDateTime.getTime() + (15 * 60 * 1000));
                const currentTime = moment().utc().toDate();

                shouldExpire = currentTime > appointmentEndTime;

                if (shouldExpire) {
                }
              }
            } catch (error) {
              console.error(`Error checking expiry for appointment ${appointment.id}:`, error);
            }
          }

          if (shouldExpire) {

            // Update appointment status in database
            try {
              await updateAppointmentStatus(appointment.id, 'expired');
            } catch (error) {
              console.error(`❌ Error updating appointment ${appointment.id} to expired:`, error);
            }

            // Mark as expired in the current list
            const appointmentIndex = updatedAppointments.findIndex(a => a.id === appointment.id);
            if (appointmentIndex !== -1) {
              updatedAppointments[appointmentIndex] = {
                ...updatedAppointments[appointmentIndex],
                isExpired: true,
                status: 'expired',
                expiredAt: moment().utc().toISOString()
              };
              needsStateUpdate = true;
            }
          }
        }
      }

      if (needsStateUpdate) {
        setAppointments(updatedAppointments);
      }
    };

    // Run immediately
    checkAndMoveExpiredAppointments();

    // Set up interval for periodic checks
    const intervalId = setInterval(checkAndMoveExpiredAppointments, 30000);
    return () => clearInterval(intervalId);
  }, [mounted, appointments.length]);

  const getActionText = (status) => {
    switch (status) {
      case "confirmed":
        return "Start Consultation";
      case "pending":
        return "Confirm Appointment";
      case "completed":
        return "Completed";
      case "cancelled":
        return "Cancelled";
      case "expired": // Handle expired status explicitly
        return "Expired";
      default:
        return "Start Consultation";
    }
  };

  const navigateCalendarMonth = (direction) => {
    setCurrentCalendarDate((prev) => {
      const newDate = new Date(prev);
      newDate.setMonth(prev.getMonth() + direction);
      return newDate;
    });
  };

  // Modified getDaysInMonth to include appointment data and handle past dates
  const getDaysInMonth = () => {
    const year = currentCalendarDate.getFullYear();
    const month = currentCalendarDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDayOfWeek = firstDay.getDay();
    const today = new Date();
    today.setHours(0, 0, 0, 0); // Reset time to compare dates only

    const days = [];
    for (let i = 0; i < startingDayOfWeek; i++) {
      days.push({ day: null }); // Use object for consistency
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const currentDate = new Date(year, month, day);
      const isPastDate = currentDate < today;

      const hasAppointments = appointments.some((apt) => {
        try {
          if (!apt || !apt.appointmentDateTime || apt.appointmentDateTime === null) return false;
          const aptDate = new Date(apt.appointmentDateTime);
          if (!aptDate || isNaN(aptDate.getTime())) return false;
          return (
            aptDate.getFullYear() === year &&
            aptDate.getMonth() === month &&
            aptDate.getDate() === day
          );
        } catch (error) {
          console.error("Error checking appointment date:", error);
          return false;
        }
      });
      const appointmentCount = appointments.filter((apt) => {
        try {
          if (!apt || !apt.appointmentDateTime || apt.appointmentDateTime === null) return false;
          const aptDate = new Date(apt.appointmentDateTime);
          if (!aptDate || isNaN(aptDate.getTime())) return false;
          return (
            aptDate.getFullYear() === year &&
            aptDate.getMonth() === month &&
            aptDate.getDate() === day
          );
        } catch (error) {
          console.error("Error filtering appointment date:", error);
          return false;
        }
      }).length;

      days.push({ day, hasAppointments, appointmentCount, isPastDate });
    }
    return days;
  };

  const monthNames = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];

  const handleAppointmentAction = async (
    appointmentId,
    currentStatus,
    action,
  ) => {
    try {
      let newStatus;
      switch (action) {
        case "confirm":
          newStatus = "confirmed";
          break;
        case "start":
          newStatus = "in-progress";
          break;
        case "complete":
          newStatus = "completed";
          break;
        case "cancel":
          newStatus = "cancelled";
          break;
        case "reschedule":
          alert("Reschedule functionality will be implemented");
          return;
        default:
          return;
      }

      const result = await updateAppointmentStatus(appointmentId, newStatus);
      if (result.success) {
        setAppointments((prev) =>
          prev.map((apt) =>
            apt.id === appointmentId
              ? { ...apt, status: newStatus, action: getActionText(newStatus) }
              : apt,
          ),
        );
        setDropdownIndex(null);
        alert(`Appointment ${action}ed successfully!`);
      } else {
        alert("Failed to update appointment status");
      }
    } catch (error) {
      console.error("Error updating appointment:", error);
      alert("Error updating appointment");
    }
  };

  // Enhanced date filtering for current date appointments
  const filterAppointmentsByDate = (date) => {
    if (!date || date === null) {
      console.warn("Invalid date passed to filterAppointmentsByDate");
      return;
    }

    setSelectedDate(date);

    // Log filtering details for debugging
    const dateString = (() => {
      try {
        return date.toDateString();
      } catch (error) {
        console.error("Error converting date to string:", error);
        return "Invalid Date";
      }
    })();

    const filtered = appointments.filter((apt) => {
      try {
        if (!apt || !apt.appointmentDateTime || apt.appointmentDateTime === null) {
          return false;
        }

        const aptDate = new Date(apt.appointmentDateTime);

        if (!aptDate || isNaN(aptDate.getTime()) || !date || date === null) {
          return false;
        }

        const isMatch = (
          aptDate.getFullYear() === date.getFullYear() &&
          aptDate.getMonth() === date.getMonth() &&
          aptDate.getDate() === date.getDate()
        );

        if (isMatch) {
        }

        return isMatch;
      } catch (error) {
        console.error("Error filtering appointment:", error);
        return false;
      }
    });

  };

  if (!mounted || loading) {
    return (
      <div
        className={`container-fluid ${isMobile ? "doctor-appointments-table-mobile" : ""}`}
      >
        <div className="row">
          <div className="col-12">
            <div
              className="mt-1"
              style={{
                marginBottom: "10px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                backgroundColor: "transparent",
                padding: isMobile ? "10px" : "15px",
                borderRadius: "12px",
              }}
            >
              <div
                style={{ display: "flex", alignItems: "center", gap: "20px" }}
              >
                <div>
                  <div
                    style={{
                      fontSize: isMobile ? "16px" : "18px",
                      fontFamily: "Gilroy-Bold",
                      fontWeight: "bold",
                      color: "#333",
                      ...styles.subheading,
                    }}
                  >
                    Healthcare Provider: Dr.{" "}
                    {userData ? `${userData.firstName}` : "John"}!
                  </div>
                </div>
              </div>
            </div>
            <div
              style={{
                backgroundColor: "#8C181B",
                color: "white",
                padding: isMobile ? "12px 15px" : "15px 20px",
                marginLeft: isMobile ? "0px" : "12px",
                marginBottom: "0px",
                borderRadius: "11px",
                width: isMobile ? "100%" : "725px",
                height: isMobile ? "auto" : "54px",
                textAlign: "center",
                fontSize: isMobile ? "16px" : "18px",
                fontWeight: "600",
                ...styles.bold,
              }}
            >
              Loading Appointments...
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Filter appointments for the currently displayed table based on selectedDate
  const filteredAppointmentsForTable = appointments.filter((apt) => {
    // If no date is selected, show all appointments
    if (!selectedDate || isNaN(selectedDate.getTime())) return true;
    
    // If appointment doesn't have valid date, exclude it
    if (!apt || !apt.appointmentDateTime) return false;
    
    const aptDate = new Date(apt.appointmentDateTime);
    if (!aptDate || isNaN(aptDate.getTime())) return false;
    
    // Check if appointment matches selected date
    return (
      aptDate.getFullYear() === selectedDate.getFullYear() &&
      aptDate.getMonth() === selectedDate.getMonth() &&
      aptDate.getDate() === selectedDate.getDate()
    );
  });

  // Separate appointments into upcoming and expired
  const upcomingAppointments = filteredAppointmentsForTable.filter(apt => !apt.isExpired);
  const expiredAppointments = filteredAppointmentsForTable.filter(apt => apt.isExpired);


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
          .appointments-mobile-wrapper {
            padding: 0 !important;
          }
          
          body {
            overflow-x: hidden;
          }
          
          .mobile-appointment-card {
            margin-bottom: 15px;
            padding: 16px;
            background: white;
            border-radius: 12px;
            box-shadow: 0 2px 8px rgba(0,0,0,0.08);
            transition: all 0.3s ease;
            border-left: 4px solid #8C181B;
          }
          
          .mobile-appointment-card:hover {
            box-shadow: 0 4px 12px rgba(0,0,0,0.12);
            transform: translateY(-2px);
          }
          
          .mobile-appointment-header {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            margin-bottom: 12px;
            padding-bottom: 10px;
            border-bottom: 2px solid #f0f0f0;
          }
          
          .mobile-appointment-name {
            font-size: 17px;
            font-weight: 600;
            color: #333;
          }
          
          .mobile-appointment-info-row {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 12px;
            margin-bottom: 10px;
          }
          
          .mobile-info-item {
            display: flex;
            flex-direction: column;
            gap: 4px;
          }
          
          .mobile-info-label {
            font-size: 11px;
            color: #666;
            text-transform: uppercase;
            font-weight: 600;
            letter-spacing: 0.5px;
          }
          
          .mobile-info-value {
            font-size: 13px;
            color: #333;
            font-weight: 500;
          }
          
          .mobile-status-badge {
            padding: 6px 12px;
            border-radius: 6px;
            font-size: 12px;
            font-weight: 600;
            display: inline-block;
            text-transform: capitalize;
          }
        }
        
        @media (max-width: 768px) {
          .appointments-header {
            flex-direction: column !important;
            gap: 12px !important;
            align-items: flex-start !important;
          }
          
          .appointments-header-title {
            font-size: 16px !important;
          }
          
          .mobile-appointment-card {
            padding: 14px !important;
          }
          
          .mobile-appointment-name {
            font-size: 16px !important;
          }
          
          .appointments-tabs {
            width: 100%;
            display: flex;
            gap: 8px !important;
          }
          
          .appointments-tabs button {
            flex: 1;
            font-size: 13px !important;
            padding: 8px 12px !important;
          }
          
          .doctor-appointments-table-mobile {
            padding: 10px !important;
          }
        }
        
        @media (max-width: 576px) {
          .appointments-header-title {
            font-size: 14px !important;
          }
          
          .mobile-appointment-card {
            padding: 12px !important;
          }
          
          .mobile-appointment-name {
            font-size: 15px !important;
          }
          
          .mobile-appointment-info-row {
            grid-template-columns: 1fr !important;
            gap: 10px !important;
          }
          
          .mobile-info-label {
            font-size: 10px !important;
          }
          
          .mobile-info-value {
            font-size: 12px !important;
          }
          
          .appointments-tabs button {
            font-size: 12px !important;
            padding: 7px 10px !important;
          }
        }
        
        /* Smooth animations */
        .mobile-appointment-card {
          animation: fadeInUp 0.3s ease-in;
        }
        
        @keyframes fadeInUp {
          from {
            opacity: 0;
            transform: translateY(15px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        
        /* Better mobile touch targets */
        @media (max-width: 768px) {
          button {
            cursor: pointer;
            -webkit-tap-highlight-color: transparent;
          }
          
          .fa-ellipsis-v {
            cursor: pointer;
            -webkit-tap-highlight-color: transparent;
          }
        }
      `}</style>
      <div
        className={`container-fluid appointments-mobile-wrapper ${isMobile ? "doctor-appointments-table-mobile" : ""}`}
      >
      <div className="row">
        {/* Left Side - Appointments Table */}
        <div
          className={`col-12 ${isMobile ? "col-12" : "col-lg-7"}`}
          style={{ padding: isMobile ? "10px" : "0px" }}
        >
          {/* Header Section */}
          <div
            className={`mt-1 d-flex appointments-header ${isMobile ? "flex-column" : "flex-column flex-lg-row"} align-items-start align-items-lg-center justify-content-between`}
            style={{
              marginBottom: isMobile ? "15px" : "10px",
              backgroundColor: "transparent",
              padding: isMobile ? "5px" : "0px",
              borderRadius: "12px",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: isMobile ? "10px" : "20px",
              }}
            >
              {/* Healthcare Provider Info */}
              <div>
                <div
                  className="appointments-header-title"
                  style={{
                    fontSize: isMobile ? "16px" : "18px",
                    fontFamily: "Gilroy-Bold",
                    fontWeight: "bold",
                    color: "#333",
                    ...styles.subheading,
                  }}
                >
                  Healthcare Provider: Dr.{" "}
                  {userData ? `${userData.firstName}` : "John"}!
                </div>
              </div>
            </div>

            {/* Top Right Section with Today and Calendar */}
            <div
              className={`d-flex align-items-center ${isMobile ? "mt-2" : "mt-3 mt-lg-0"}`}
              style={{ gap: isMobile ? "10px" : "15px" }}
            >
              <div
                className="calendar-container"
                style={{
                  position: "relative",
                  display: "flex",
                  alignItems: "center",
                  gap: isMobile ? "7rem" : "7rem",
                  border: "1px solid #E0E0E0",
                  backgroundColor: "#FFFFFF",
                  padding: isMobile ? "8px 12px" : "10px 15px",
                  width: isMobile ? "160px" : "219px",
                  height: isMobile ? "35px" : "41px",
                  borderRadius: "9px",
                }}
              >
                <span
                  style={{
                    fontSize: "14px",
                    fontFamily: "Poppins",

                    color: "rgba(0, 0, 0, 1)",
                    fontWeight: "500",
                    ...styles.subheading,
                  }}
                >
                  {(() => {
                    try {
                      if (!selectedDate || selectedDate === null) {
                        return "All Dates";
                      }
                      
                      // Check if selected date is today
                      const today = new Date();
                      today.setHours(0, 0, 0, 0);
                      const selected = new Date(selectedDate);
                      selected.setHours(0, 0, 0, 0);
                      
                      if (selected.getTime() === today.getTime()) {
                        return "Today";
                      }
                      
                      return selectedDate.toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      });
                    } catch (error) {
                      console.error("Error formatting selected date:", error);
                      return "All Dates";
                    }
                  })()}
                </span>
                <FontAwesomeIcon
                  icon={faCalendarAlt}
                  style={{
                    color: "#8C181B",
                    fontSize: "16px",
                    cursor: "pointer",
                  }}
                  onClick={() => setShowCalendar(!showCalendar)}
                />
              </div>
              {showCalendar && (
                <div
                  className="calendar-container"
                  style={{
                    position: "absolute",
                    top: "150px",
                    right: isMobile ? "10px" : "",
                    zIndex: 1000,
                    backgroundColor: "#fff",
                    border: "1px solid #e0e0e0",
                    borderRadius: "12px",
                    padding: "20px",
                    boxShadow: "0 8px 25px rgba(0,0,0,0.15)",
                    width: isMobile ? "300px" : "320px",
                    marginTop: "5px",
                    fontFamily: "Poppins, sans-serif",
                  }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: "20px",
                      paddingBottom: "15px",
                      borderBottom: "1px solid #f0f0f0",
                    }}
                  >
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        navigateCalendarMonth(-1);
                      }}
                      style={{
                        background: "#f8f9fa",
                        border: "1px solid #e9ecef",
                        borderRadius: "6px",
                        width: "32px",
                        height: "32px",
                        fontSize: "16px",
                        cursor: "pointer",
                        color: "#495057",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        transition: "all 0.2s ease",
                      }}
                      onMouseEnter={(e) => {
                        e.target.style.backgroundColor = "#e9ecef";
                        e.target.style.color = "#212529";
                      }}
                      onMouseLeave={(e) => {
                        e.target.style.backgroundColor = "#f8f9fa";
                        e.target.style.color = "#495057";
                      }}
                    >
                      ‹
                    </button>
                    <span
                      style={{
                        fontWeight: "600",
                        fontSize: "16px",
                        color: "#212529",
                        fontFamily: "Poppins, sans-serif",
                      }}
                    >
                      {monthNames[currentCalendarDate.getMonth()]} {currentCalendarDate.getFullYear()}
                    </span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        navigateCalendarMonth(1);
                      }}
                      style={{
                        background: "#f8f9fa",
                        border: "1px solid #e9ecef",
                        borderRadius: "6px",
                        width: "32px",
                        height: "32px",
                        fontSize: "16px",
                        cursor: "pointer",
                        color: "#495057",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        transition: "all 0.2s ease",
                      }}
                      onMouseEnter={(e) => {
                        e.target.style.backgroundColor = "#e9ecef";
                        e.target.style.color = "#212529";
                      }}
                      onMouseLeave={(e) => {
                        e.target.style.backgroundColor = "#f8f9fa";
                        e.target.style.color = "#495057";
                      }}
                    >
                      ›
                    </button>
                  </div>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(7, 1fr)",
                      gap: "8px",
                      textAlign: "center",
                      marginBottom: "15px",
                    }}
                  >
                    {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((day) => (
                      <div
                        key={day}
                        style={{
                          fontWeight: "600",
                          padding: "8px 4px",
                          fontSize: "12px",
                          color: "#6c757d",
                          fontFamily: "Poppins, sans-serif",
                          textTransform: "uppercase",
                          letterSpacing: "0.5px",
                        }}
                      >
                        {day}
                      </div>
                    ))}
                  </div>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(7, 1fr)",
                      gap: "8px",
                      textAlign: "center",
                    }}
                  >
                    {getDaysInMonth().map((dayData, index) => {
                      const isSelected =
                        dayData?.day && selectedDate && 
                        !isNaN(selectedDate.getTime()) &&
                        selectedDate.getDate() === dayData.day &&
                        selectedDate.getMonth() ===
                          currentCalendarDate.getMonth() &&
                        selectedDate.getFullYear() ===
                          currentCalendarDate.getFullYear();

                      const isToday =
                        dayData?.day &&
                        new Date().getDate() === dayData.day &&
                        new Date().getMonth() ===
                          currentCalendarDate.getMonth() &&
                        new Date().getFullYear() ===
                          currentCalendarDate.getFullYear();

                      return (
                        <div
                          key={index}
                          style={{
                            padding: "10px 8px",
                            cursor:
                              dayData?.day && !dayData?.isPastDate
                                ? "pointer"
                                : "default",
                            borderRadius: "6px",
                            fontSize: "14px",
                            position: "relative",
                            minHeight: "36px",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            transition: "all 0.2s ease",
                            backgroundColor: isSelected
                              ? "#8C181B"
                              : isToday
                                ? "#e3f2fd"
                                : dayData?.hasAppointments &&
                                    !dayData?.isPastDate
                                  ? "#f0f8ff"
                                  : "transparent",
                            color: isSelected
                              ? "#fff"
                              : dayData?.isPastDate
                                ? "#ccc"
                                : isToday
                                  ? "#1976d2"
                                  : dayData?.hasAppointments
                                    ? "#0056b3"
                                    : "#333",
                            border:
                              dayData?.hasAppointments && !dayData?.isPastDate
                                ? "1px solid #007bff"
                                : isToday && !isSelected
                                  ? "1px solid #1976d2"
                                  : "1px solid transparent",
                            fontWeight:
                              dayData?.hasAppointments || isToday || isSelected
                                ? "600"
                                : "400",
                            opacity: dayData?.isPastDate ? 0.4 : 1,
                            textDecoration: dayData?.isPastDate
                              ? "line-through"
                              : "none",
                            boxShadow: isSelected
                              ? "0 2px 8px rgba(140, 24, 27, 0.3)"
                              : dayData?.hasAppointments && !dayData?.isPastDate
                                ? "0 1px 3px rgba(0, 123, 255, 0.2)"
                                : "none",
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (dayData?.day && !dayData?.isPastDate) {
                              const newDate = new Date(
                                currentCalendarDate.getFullYear(),
                                currentCalendarDate.getMonth(),
                                dayData.day,
                              );
                              setSelectedDate(newDate);
                              filterAppointmentsByDate(newDate);
                              setShowCalendar(false);
                            }
                          }}
                          onMouseEnter={(e) => {
                            if (
                              dayData?.day &&
                              !dayData?.isPastDate &&
                              !isSelected
                            ) {
                              e.target.style.backgroundColor =
                                dayData?.hasAppointments
                                  ? "#e6f3ff"
                                  : "#f5f5f5";
                              e.target.style.transform = "scale(1.05)";
                            }
                          }}
                          onMouseLeave={(e) => {
                            if (
                              dayData?.day &&
                              !dayData?.isPastDate &&
                              !isSelected
                            ) {
                              e.target.style.backgroundColor =
                                dayData?.hasAppointments
                                  ? "#f0f8ff"
                                  : "transparent";
                              e.target.style.transform = "scale(1)";
                            }
                          }}
                          title={
                            dayData?.isPastDate
                              ? "Past date"
                              : dayData?.hasAppointments
                                ? `${dayData.appointmentCount} appointment(s) scheduled`
                                : isToday
                                  ? "Today"
                                  : ""
                          }
                        >
                          {dayData?.day || ""}
                          {dayData?.hasAppointments && !dayData?.isPastDate && (
                            <div
                              style={{
                                position: "absolute",
                                bottom: "4px",
                                right: "4px",
                                width: "6px",
                                height: "6px",
                                borderRadius: "50%",
                                backgroundColor: isSelected
                                  ? "#fff"
                                  : "#007bff",
                              }}
                            />
                          )}
                          {dayData?.appointmentCount > 1 &&
                            !dayData?.isPastDate && (
                              <div
                                style={{
                                  position: "absolute",
                                  top: "2px",
                                  right: "2px",
                                  fontSize: "8px",
                                  color: isSelected ? "#fff" : "#007bff",
                                  fontWeight: "bold",
                                  backgroundColor: isSelected
                                    ? "rgba(255,255,255,0.2)"
                                    : "rgba(0,123,255,0.1)",
                                  borderRadius: "50%",
                                  width: "14px",
                                  height: "14px",
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                }}
                              >
                                {dayData.appointmentCount}
                              </div>
                            )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Tabs for Upcoming and Expired Appointments */}
          <div className="d-flex mb-3 appointments-tabs" style={{ gap: "10px", paddingLeft: isMobile ? "0" : "12px" }}>
            <button
              className={`btn ${activeTab === "upcoming" ? "btn-danger" : "btn-outline-danger"}`}
              onClick={() => {
                setActiveTab("upcoming");
                setSelectedDate(null); // Clear date filter when changing tabs
              }}
              style={{
                padding: "8px 15px",
                borderRadius: "8px",
                fontSize: "14px",
                fontWeight: "600",
                border: activeTab === "upcoming" ? "1px solid #8C181B" : "1px solid #adb5bd",
                backgroundColor: activeTab === "upcoming" ? "#8C181B" : "#fff",
                color: activeTab === "upcoming" ? "#fff" : "#6c757d",
                fontFamily: "Poppins, sans-serif",
              }}
            >
              Upcoming ({upcomingAppointments.length})
            </button>
            <button
              className={`btn ${activeTab === "expired" ? "btn-danger" : "btn-outline-danger"}`}
              onClick={() => {
                setActiveTab("expired");
                setSelectedDate(null); // Clear date filter when changing tabs
              }}
              style={{
                padding: "8px 15px",
                borderRadius: "8px",
                fontSize: "14px",
                fontWeight: "600",
                border: activeTab === "expired" ? "1px solid #8C181B" : "1px solid #adb5bd",
                backgroundColor: activeTab === "expired" ? "#8C181B" : "#fff",
                color: activeTab === "expired" ? "#fff" : "#6c757d",
                fontFamily: "Poppins, sans-serif",
              }}
            >
              Expired ({expiredAppointments.length})
            </button>
          </div>

          {/* Appointments Table Header */}
          <div
            style={{
              backgroundColor: "#8C181B",
              color: "white",
              padding: isMobile ? "12px 15px" : "15px 20px",
              marginBottom: "0px",
              borderRadius: "11px",
              maxWidth: isMobile ? "100%" : "725px",
              width: "100%",
              height: isMobile ? "auto" : "54px",
              fontSize: isMobile ? "16px" : "18px",
              fontWeight: "600",
              ...styles.bold,
            }}
            className="d-flex align-items-center justify-content-center"
          >
            {activeTab === "upcoming" ? "Upcoming Appointments" : "Expired Appointments"} ({
              activeTab === "upcoming" ? upcomingAppointments.length : expiredAppointments.length
            })
          </div>

          {/* Table */}
          <div
            className={`${isMobile ? "table-mobile" : "table-responsive"}`}
            style={{
              backgroundColor: "#fff",
              borderRadius: "0px 0px 8px 8px",
              border: "1px solid #e0e0e0",
              maxWidth: isMobile ? "100%" : "725px",
              width: "100%",
              borderTop: "none",
              overflow: isMobile ? "auto" : "visible",
            }}
          >
            {(activeTab === "upcoming" && upcomingAppointments.length === 0) ||
            (activeTab === "expired" && expiredAppointments.length === 0) ? (
              <div
                style={{
                  padding: isMobile ? "20px 15px" : "40px 20px",
                  textAlign: "center",
                  color: "#666",
                  fontSize: isMobile ? "14px" : "16px",
                }}
              >
                No {activeTab === "upcoming" ? "upcoming" : "expired"} appointments found.
              </div>
            ) : isMobile ? (
              // Mobile Card Layout
              <div style={{ padding: "15px" }}>
                {(activeTab === "upcoming" ? upcomingAppointments : expiredAppointments).map((appointment, index) => (
                  <div
                    key={appointment.id}
                    className="mobile-appointment-card"
                  >
                    {/* Patient Header */}
                    <div className="mobile-appointment-header">
                      <div>
                        <h4 className="mobile-appointment-name">
                          {appointment.firstName} {appointment.lastName}
                        </h4>
                        <span
                          className="mobile-status-badge"
                          style={{
                            backgroundColor:
                              appointment.meetingOutcome === "doctor_no_show"
                                ? "#fff7ed"
                                : appointment.meetingOutcome === "patient_no_show"
                                  ? "#fff1f3"
                                  : appointment.status === "confirmed"
                                ? "#d4edda"
                                : appointment.status === "pending"
                                  ? "#fff3cd"
                                  : appointment.status === "expired"
                                    ? "#f8d7da"
                                    : "#e2e3e5",
                            color:
                              appointment.meetingOutcome === "doctor_no_show"
                                ? "#9c4221"
                                : appointment.meetingOutcome === "patient_no_show"
                                  ? "#9b2c2c"
                                  : appointment.status === "confirmed"
                                ? "#155724"
                                : appointment.status === "pending"
                                  ? "#856404"
                                  : appointment.status === "expired"
                                    ? "#721c24"
                                    : "#383d41",
                          }}
                        >
                          {appointment.meetingOutcome === "doctor_no_show" ? "⚠ You Missed" :
                           appointment.meetingOutcome === "patient_no_show" ? "🚫 Patient No-Show" :
                           appointment.status === "expired" ? "⏰ Expired" :
                           appointment.status === "confirmed" ? "✓ Confirmed" :
                           appointment.status === "pending" ? "⏳ Pending" :
                           appointment.status}
                        </span>
                      </div>
                      <div className="position-relative">
                        <FontAwesomeIcon
                          icon={faEllipsisV}
                          style={{
                            color: "#666",
                            cursor: "pointer",
                            fontSize: "16px",
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            e.preventDefault();
                            setDropdownIndex(
                              dropdownIndex === index ? null : index,
                            );
                          }}
                        />
                        {dropdownIndex === index && (
                          <div
                            className="dropdown-menu show"
                            style={{
                              position: "absolute",
                              right: "0px",
                              top: "100%",
                              zIndex: 9999,
                              minWidth: "180px",
                              backgroundColor: "#fff",
                              border: "1px solid #ddd",
                              borderRadius: "4px",
                              boxShadow: "0 5px 15px rgba(0,0,0,0.1)",
                              padding: "5px 0",
                              display: dropdownIndex === index ? "block" : "none",
                            }}
                            onClick={(e) => e.stopPropagation()}
                          >
                            {activeTab === "expired" ? (
                              <div style={{
                                padding: "8px 15px",
                                fontSize: "14px",
                                color: getDoctorOutcomeInfo(appointment).badgeColor,
                                textAlign: "center",
                                fontWeight: "600"
                              }}>
                                {getDoctorOutcomeInfo(appointment).badgeText}
                                <div style={{
                                  fontSize: "12px",
                                  color: "#666",
                                  marginTop: "4px",
                                  lineHeight: "1.35",
                                  textAlign: "left"
                                }}>
                                  {appointment.doctorNotice || getDoctorOutcomeInfo(appointment).message}
                                </div>
                                {appointment.expiredAt && (
                                  <div style={{
                                    fontSize: "12px",
                                    color: "#666",
                                    marginTop: "4px"
                                  }}>
                                    Expired: {(() => {
                                      try {
                                        if (!appointment.expiredAt) return "Unknown";
                                        const expiredDate = new Date(appointment.expiredAt);
                                        return expiredDate && !isNaN(expiredDate.getTime()) ? expiredDate.toLocaleDateString() : "Unknown";
                                      } catch (error) {
                                        console.error("Error formatting expired date:", error);
                                        return "Unknown";
                                      }
                                    })()}
                                  </div>
                                )}
                              </div>
                            ) : (
                              <>
                                {appointment.status === "pending" && (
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
                                      (e.target.style.backgroundColor =
                                        "transparent")
                                    }
                                    onClick={() =>
                                      handleAppointmentAction(
                                        appointment.id,
                                        appointment.status,
                                        "confirm",
                                      )
                                    }
                                  >
                                    Confirm Appointment
                                  </button>
                                )}
                                {appointment.status === "confirmed" && (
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
                                      (e.target.style.backgroundColor =
                                        "transparent")
                                    }
                                    onClick={() =>
                                      handleAppointmentAction(
                                        appointment.id,
                                        appointment.status,
                                        "start",
                                      )
                                    }
                                  >
                                    Start Consultation
                                  </button>
                                )}
                                {(appointment.status === "confirmed" ||
                                  appointment.status === "in-progress") && (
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
                                        appointment.status,
                                        "complete",
                                      )
                                    }
                                  >
                                    Complete
                                  </button>
                                )}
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
                                      appointment.status,
                                      "reschedule",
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
                                      appointment.status,
                                      "cancel",
                                    )
                                  }
                                >
                                  Cancel
                                </button>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Patient Details */}
                    <div className="mobile-appointment-info-row">
                      <div className="mobile-info-item">
                        <div className="mobile-info-label">📍 Country</div>
                        <div className="mobile-info-value">{appointment.country}</div>
                      </div>
                      <div className="mobile-info-item">
                        <div className="mobile-info-label">⏰ Time</div>
                        <div className="mobile-info-value">{appointment.startsAt}</div>
                      </div>
                    </div>

                    <div className="mobile-appointment-info-row">
                      <div className="mobile-info-item">
                        <div className="mobile-info-label">📅 Date</div>
                        <div className="mobile-info-value">{appointment.date}</div>
                      </div>
                      <div className="mobile-info-item">
                        <div className="mobile-info-label">📧 Email</div>
                        <div className="mobile-info-value" style={{ 
                          fontSize: "11px",
                          wordBreak: "break-word"
                        }}>
                          {appointment.patientEmail || "N/A"}
                        </div>
                      </div>
                    </div>
                    
                    {getSafeExternalUrl(appointment.appointmentData?.calendarEventLink) && (
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "center",
                          marginTop: "12px",
                          paddingTop: "12px",
                          borderTop: "1px solid #f0f0f0"
                        }}
                      >
                        <a
                          href={getSafeExternalUrl(appointment.appointmentData.calendarEventLink)}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            fontSize: "13px",
                            color: "#007bff",
                            textDecoration: "none",
                            fontWeight: "600",
                            display: "flex",
                            alignItems: "center",
                            gap: "6px"
                          }}
                        >
                          📅 View in Google Calendar
                        </a>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <table
                style={{
                  width: "100%",
                  borderCollapse: "separate",
                  borderSpacing: 0,
                  borderRadius: "8px",
                  overflow: "visible",
                  boxShadow: "0 1px 3px rgba(0,0,0,0.1)",
                }}
              >
                <thead>
                  <tr
                    style={{
                      backgroundColor: "transparent",
                      borderBottom: "1px solid #E9ECEF",
                    }}
                  >
                    <th
                      style={{
                        padding: isTablet ? "12px 15px" : "15px 20px",
                        fontSize: isTablet ? "16px" : "18px",
                        fontWeight: 700,
                        fontFamily: '"Gilroy-Bold", sans-serif',
                        textTransform: "uppercase",
                        color: "#000000",
                        borderRight: "1px solid #E9ECEF",
                        textAlign: "left",
                        whiteSpace: "nowrap",
                      }}
                    >
                      First Name
                    </th>
                    <th
                      style={{
                        padding: isTablet ? "12px 15px" : "15px 20px",
                        fontSize: isTablet ? "16px" : "18px",
                        fontWeight: 700,
                        fontFamily: '"Gilroy-Bold", sans-serif',
                        textTransform: "uppercase",
                        color: "#000000",
                        borderRight: "1px solid #E9ECEF",
                        textAlign: "left",
                        whiteSpace: "nowrap",
                      }}
                    >
                      Last Name
                    </th>
                    <th
                      style={{
                        padding: isTablet ? "12px 15px" : "15px 20px",
                        fontSize: isTablet ? "16px" : "18px",
                        fontWeight: 700,
                        fontFamily: '"Gilroy-Bold", sans-serif',
                        textTransform: "uppercase",
                        color: "#000000",
                        borderRight: "1px solid #E9ECEF",
                        textAlign: "left",
                        whiteSpace: "nowrap",
                      }}
                    >
                      Country
                    </th>
                    <th
                      style={{
                        padding: isTablet ? "12px 15px" : "15px 20px",
                        fontSize: isTablet ? "16px" : "18px",
                        fontWeight: 700,
                        fontFamily: '"Gilroy-Bold", sans-serif',
                        textTransform: "uppercase",
                        color: "#000000",
                        borderRight: "1px solid #E9ECEF",
                        textAlign: "left",
                        whiteSpace: "nowrap",
                      }}
                    >
                      Starts At
                    </th>
                    <th
                      style={{
                        padding: isTablet ? "12px 15px" : "15px 20px",
                        fontSize: isTablet ? "16px" : "18px",
                        fontWeight: 700,
                        fontFamily: '"Gilroy-Bold", sans-serif',
                        textTransform: "uppercase",
                        color: "#000000",
                        textAlign: "center",
                        whiteSpace: "nowrap",
                      }}
                    >
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {(activeTab === "upcoming" ? upcomingAppointments : expiredAppointments).map((appointment, index) => (
                    <tr
                      key={appointment.id}
                      style={{
                        backgroundColor:
                          index % 2 === 0 ? "#FFFFFF" : "#F8F9FA",
                        borderBottom: "1px solid #E9ECEF",
                      }}
                    >
                      <td
                        style={{
                          fontSize: isTablet ? "12px" : "14px",
                          color: "#000000",
                          padding: isTablet ? "12px 15px" : "15px 20px",
                          borderRight: "1px solid #E9ECEF",
                        }}
                      >
                        {appointment.firstName}
                      </td>
                      <td
                        style={{
                          fontSize: isTablet ? "12px" : "14px",
                          color: "#000000",
                          padding: isTablet ? "12px 15px" : "15px 20px",
                          borderRight: "1px solid #E9ECEF",
                        }}
                      >
                        {appointment.lastName}
                      </td>
                      <td
                        style={{
                          fontSize: isTablet ? "12px" : "14px",
                          color: "#000000",
                          padding: isTablet ? "12px 15px" : "15px 20px",
                          borderRight: "1px solid #E9ECEF",
                        }}
                      >
                        {appointment.country}
                      </td>
                      <td
                        style={{
                          fontSize: isTablet ? "12px" : "14px",
                          color: "#000000",
                          padding: isTablet ? "12px 15px" : "15px 20px",
                          borderRight: "1px solid #E9ECEF",
                        }}
                      >
                        {appointment.startsAt}
                      </td>
                      <td
                        style={{
                          fontSize: isTablet ? "12px" : "14px",
                          color: "#000000",
                          padding: isTablet ? "12px 15px" : "15px 20px",
                          textAlign: "center",
                        }}
                      >
                        {activeTab === "expired" && (
                          <div
                            style={{
                              fontSize: "10px",
                              fontWeight: "700",
                              marginBottom: "6px",
                              color: getDoctorOutcomeInfo(appointment).badgeColor,
                              letterSpacing: "0.3px",
                            }}
                          >
                            {getDoctorOutcomeInfo(appointment).badgeText}
                          </div>
                        )}
                        <div className="position-relative d-inline-block">
                          <FontAwesomeIcon
                            icon={faEllipsisV}
                            style={{
                              color: "#666",
                              cursor: "pointer",
                              fontSize: "16px",
                            }}
                            onClick={(e) => {
                              e.stopPropagation();
                              e.preventDefault();
                              setDropdownIndex(
                                dropdownIndex === index ? null : index,
                              );
                            }}
                          />
                          {dropdownIndex === index && (
                            <div
                              className="dropdown-menu show"
                              style={{
                                position: "absolute",
                                right: "-20px",
                                top:
                                  index ===
                                  (activeTab === "upcoming" ? upcomingAppointments.length : expiredAppointments.length) - 1
                                    ? "auto"
                                    : "100%",
                                bottom:
                                  index ===
                                  (activeTab === "upcoming" ? upcomingAppointments.length : expiredAppointments.length) - 1
                                    ? "100%"
                                    : "auto",
                                zIndex: 9999,
                                minWidth: "180px",
                                backgroundColor: "#fff",
                                border: "1px solid #ddd",
                                borderRadius: "4px",
                                boxShadow: "0 5px 15px rgba(0,0,0,0.1)",
                                padding: "5px 0",
                                display: dropdownIndex === index ? "block" : "none",
                              }}
                              onClick={(e) => e.stopPropagation()}
                            >
                              {activeTab === "expired" ? (
                                <div style={{
                                  padding: "8px 15px",
                                  fontSize: "14px",
                                  color: getDoctorOutcomeInfo(appointment).badgeColor,
                                  textAlign: "center",
                                  fontWeight: "600"
                                }}>
                                  {getDoctorOutcomeInfo(appointment).badgeText}
                                  <div style={{
                                    fontSize: "12px",
                                    color: "#666",
                                    marginTop: "4px",
                                    lineHeight: "1.35",
                                    textAlign: "left"
                                  }}>
                                    {appointment.doctorNotice || getDoctorOutcomeInfo(appointment).message}
                                  </div>
                                  {appointment.expiredAt && (
                                    <div style={{
                                      fontSize: "12px",
                                      color: "#666",
                                      marginTop: "4px"
                                    }}>
                                      Expired: {(() => {
                                        try {
                                          if (!appointment.expiredAt) return "Unknown";
                                          const expiredDate = new Date(appointment.expiredAt);
                                          return expiredDate && !isNaN(expiredDate.getTime()) ? expiredDate.toLocaleDateString() : "Unknown";
                                        } catch (error) {
                                          console.error("Error formatting expired date:", error);
                                          return "Unknown";
                                        }
                                      })()}
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <>
                                  {appointment.status === "pending" && (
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
                                          appointment.status,
                                          "confirm",
                                        )
                                      }
                                    >
                                      Confirm Appointment
                                    </button>
                                  )}
                                  {appointment.status === "confirmed" && (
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
                                          appointment.status,
                                          "start",
                                        )
                                      }
                                    >
                                      Start Consultation
                                    </button>
                                  )}
                                  {(appointment.status === "confirmed" ||
                                    appointment.status === "in-progress") && (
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
                                          appointment.status,
                                          "complete",
                                        )
                                      }
                                    >
                                      Complete
                                    </button>
                                  )}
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
                                        appointment.status,
                                        "reschedule",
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
                                        appointment.status,
                                        "cancel",
                                      )
                                    }
                                  >
                                    Cancel
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Right Side - Treatment Card */}
        <div
          className={`col-12 ${isMobile ? "d-none" : "col-lg-5"} mt-4 mt-lg-0`}
        >
          <div
            style={{
              backgroundColor: "#fff",
              borderRadius: "11px",
              padding: "0px",
              border: "1px solid #e0e0e0",
              height: "510px",
              maxWidth: "415px",
              width: "100%",
            }}
          >
            {/* Treatment card content */}
            <div
              style={{
                padding: "20px 15px 25px 15px",
                display: "flex",
                flexDirection: "column",
                gap: "20px",
              }}
            >
              {/* Patient info and treatment details */}
              <div
                style={{
                  display: "flex",
                  gap: "20px",
                  height: "auto",
                }}
              >
                <div
                  style={{
                    flex: "1",
                    display: "flex",
                    flexDirection: "column",
                    gap: "15px",
                  }}
                >
                  <div
                    style={{
                      borderRadius: "16px",
                      width: "156px",
                      overflow: "hidden",
                      position: "relative",
                      backgroundColor: "#f8f9fa",
                    }}
                  >
                    <Image
                      src="/images/doctor1.svg"
                      alt="Patient"
                      width={200}
                      height={153}
                    />
                    <div
                      style={{
                        position: "absolute",
                        bottom: "12px",
                        right: "12px",
                        display: "flex",
                        gap: "6px",
                      }}
                    >
                      <div
                        style={{
                          width: "18px",
                          height: "18px",
                          backgroundColor: "#28a745",
                          borderRadius: "50%",
                          border: "2px solid white",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <span style={{ color: "white", fontSize: "8px" }}>
                          📞
                        </span>
                      </div>
                      <div
                        style={{
                          width: "18px",
                          height: "18px",
                          backgroundColor: "#dc3545",
                          borderRadius: "50%",
                          border: "2px solid white",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <span style={{ color: "white", fontSize: "8px" }}>
                          📹
                        </span>
                      </div>
                    </div>
                    <div
                      style={{
                        position: "absolute",
                        bottom: "12px",
                        left: "12px",
                        color: "#000000",
                        fontSize: "16px",
                        fontWeight: "600",
                        textShadow: "0 1px 3px rgba(0,0,0,0.5)",
                        ...styles.bold,
                      }}
                    >
                      {upcomingAppointments.length > 0
                        ? `${upcomingAppointments[0].firstName} ${upcomingAppointments[0].lastName}`
                        : "Patient Name"}
                    </div>
                  </div>

                  {/* Detailed Diagnosis */}
                  <div
                    style={{
                      padding: "15px",
                      width: "156px",
                      height: "70px",
                      backgroundColor: "#fff",
                      borderRadius: "12px",
                      border: "1px solid #f0f0f0",
                    }}
                  >
                    <h6
                      style={{
                        fontSize: "12px",
                        fontWeight: "400",
                        fontFamily: "Gilroy-Bold",
                        width: "106px",
                        height: "15px",
                        color: "#000000",
                        marginBottom: "8px",
                        ...styles.bold,
                      }}
                    >
                      Detailed Diagnosis
                    </h6>
                    <p
                      style={{
                        fontSize: "9px",
                        color: "#666",
                        lineHeight: "1.4",
                        margin: "0 0 3px 0",
                        ...styles.subheading,
                      }}
                    >
                      Lorem ipsum is Simply Dummy Text
                    </p>
                  </div>

                  {/* Notes */}
                  <div
                    style={{
                      padding: "15px",
                      width: "156px",
                      height: "90px",
                      backgroundColor: "#fff",
                      borderRadius: "8px",
                      border: "1px solid #f0f0f0",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        marginBottom: "8px",
                      }}
                    >
                      <h6
                        style={{
                          fontSize: "12px",
                          width: "32px",
                          height: "15px",
                          fontWeight: "400",
                          fontFamily: "Gilroy-Bold",
                          color: "#000000",
                          margin: 0,
                          ...styles.bold,
                        }}
                      >
                        Notes
                      </h6>
                      <span style={{ fontSize: "12px", color: "#666" }}>›</span>
                    </div>
                    <p
                      style={{
                        fontSize: "9px",
                        width: "125px",
                        height: "26px",
                        color: "#666",
                        lineHeight: "1.4",
                        margin: "0 0 3px 0",
                        ...styles.subheading,
                      }}
                    >
                      Lorem ipsum is Simply Dummy Text
                    </p>
                    <p
                      style={{
                        fontSize: "9px",
                        fontFamily: "Gilroy-Bold",
                        color: "#8C181B",
                        fontWeight: 700,
                        textDecoration: "underline",
                        lineHeight: "1.4",
                        margin: 0,
                        cursor: "pointer",
                        padding: "2px 0",
                        background: "none",
                        border: "none",
                      }}
                    >
                      Submit
                    </p>
                  </div>
                </div>

                {/* Health metrics section */}
                <div
                  style={{
                    flex: "1",
                    display: "flex",
                    width: "215px",
                    height: "324px",
                    marginLeft: "-14px",
                    flexDirection: "column",
                    gap: "15px",
                  }}
                >
                  <div
                    style={{
                      backgroundColor: "#fff",
                      borderRadius: "12px",
                      border: "1px solid #f0f0f0",
                      padding: "10px",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        padding: "10px 25px 8px 25px",
                        borderBottom: "1px solid #f0f0f0",
                      }}
                    >
                      <span
                        style={{
                          fontSize: "13px",
                          width: "62px",
                          height: "16px",
                          marginLeft: "-25px",
                          marginTop: "-10px",
                          fontWeight: "600",
                          color: "#000000",
                          ...styles.bold,
                        }}
                      >
                        Treatment
                      </span>

                      <div
                        style={{
                          width: "14px",
                          height: "14px",
                          borderRadius: "50%",
                          marginTop: "-10px",
                          marginRight: "-20px",
                          backgroundColor: "#f8f9fa",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          cursor: "pointer",
                        }}
                      >
                        <span style={{ fontSize: "12px", color: "#666" }}>
                          ›
                        </span>
                      </div>
                    </div>

                    {/* Heart Rate */}
                    <div
                      className="mt-2.5"
                      style={{
                        display: "flex",
                        alignItems: "center",
                        padding: "10px",
                        borderRadius: "11px",
                        position: "relative",
                        boxShadow: "0 2px 6px rgba(0,0,0,0.05)",
                        width: "192px",
                        height: "83.08px",
                        border: "1px solid rgba(225, 225, 225, 1)",
                        marginTop: "14px",
                      }}
                    >
                      <div
                        style={{
                          position: "relative",
                          width: "48px",
                          height: "48px",
                        }}
                      >
                        <Image
                          src="/images/heartrate.svg"
                          alt="Heart Progress"
                          width={48}
                          height={48}
                        />
                        <span
                          style={{
                            position: "absolute",
                            top: "50%",
                            left: "50%",
                            transform: "translate(-50%, -50%)",
                            fontSize: "12px",
                            fontWeight: "600",
                            color: "#000",
                          }}
                        >
                          93%
                        </span>
                      </div>

                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          justifyContent: "center",
                          marginLeft: "12px",
                        }}
                      >
                        <span
                          style={{
                            backgroundColor: "rgba(225, 229, 237, 1)",
                            fontSize: "5.87px",
                            width: "32px",
                            height: "9.23px",
                            fontWeight: "600",
                            color: "#000000",
                            borderRadius: "1px",
                            textAlign: "center",
                            marginBottom: "4px",
                            padding: "0 4px",
                          }}
                        >
                          93%
                        </span>
                        <span
                          style={{
                            fontSize: "10.9px",
                            fontFamily: "Gilroy-Bold",
                            fontWeight: "800",
                            color: "#000000",
                            lineHeight: "14px",
                          }}
                        >
                          Heart Rate
                        </span>
                      </div>

                      <div
                        style={{
                          position: "absolute",
                          top: "8px",
                          right: "12px",
                          padding: "2px 6px",
                          backgroundColor: "#e8f4fd",
                          borderRadius: "4px",
                          fontSize: "10px",
                          color: "#007bff",
                          fontWeight: "600",
                        }}
                      >
                        <Image
                          src="/images/heart.svg"
                          alt="Heart Icon"
                          width={15}
                          height={15}
                        />
                      </div>
                    </div>

                    {/* Blood Pressure */}
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        padding: "10px ",
                        borderRadius: "11px",
                        position: "relative",
                        boxShadow: "0 2px 6px rgba(0,0,0,0.05)",
                        width: "192px",
                        height: "83.08px",
                        border: "1px solid rgba(225, 225, 225, 1)",
                        marginTop: "16px",
                      }}
                    >
                      <div
                        style={{
                          position: "relative",
                          width: "48px",
                          height: "48px",
                        }}
                      >
                        <Image
                          src="/images/bloodpressure.svg"
                          alt="Blood Pressure"
                          width={48}
                          height={48}
                        />
                        <span
                          style={{
                            position: "absolute",
                            top: "50%",
                            left: "50%",
                            transform: "translate(-50%, -50%)",
                            fontSize: "12px",
                            fontWeight: "600",
                            color: "#000",
                          }}
                        >
                          104%
                        </span>
                      </div>

                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          justifyContent: "center",
                          marginLeft: "12px",
                        }}
                      >
                        <span
                          style={{
                            backgroundColor: "rgba(225, 229, 237, 1)",
                            fontSize: "5.87px",
                            width: "32px",
                            height: "9.23px",
                            fontWeight: "600",
                            color: "#000000",
                            borderRadius: "1px",
                            textAlign: "center",
                            marginBottom: "4px",
                            padding: "0 4px",
                          }}
                        >
                          104%
                        </span>
                        <span
                          style={{
                            fontSize: "10.9px",
                            fontFamily: "Gilroy-Bold",
                            color: "#000000",
                            fontWeight: "800",
                            lineHeight: "14px",
                          }}
                        >
                          Blood Pressure
                        </span>
                      </div>

                      <div
                        style={{
                          position: "absolute",
                          top: "8px",
                          right: "12px",
                          padding: "2px 6px",
                          backgroundColor: "#fdeaea",
                          borderRadius: "4px",
                          fontSize: "10px",
                          color: "#dc3545",
                          fontWeight: "600",
                        }}
                      >
                        <Image
                          src="/images/bloodp.svg"
                          alt="BP Icon"
                          width={15}
                          height={15}
                        />
                      </div>
                    </div>

                    {/* Glucose Level */}
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        padding: "10px ",
                        borderRadius: "11px",
                        position: "relative",
                        boxShadow: "0 2px 6px rgba(0,0,0,0.05)",
                        width: "192px",
                        height: "83.08px",
                        border: "1px solid rgba(225, 225, 225, 1)",
                        marginTop: "16px",
                      }}
                    >
                      <div
                        style={{
                          position: "relative",
                          width: "48px",
                          height: "48px",
                        }}
                      >
                        <Image
                          src="/images/gulocoselevel.svg"
                          alt="Glucose Level"
                          width={48}
                          height={48}
                        />
                        <span
                          style={{
                            position: "absolute",
                            top: "50%",
                            left: "50%",
                            transform: "translate(-50%, -50%)",
                            fontSize: "12px",
                            fontWeight: "600",
                            color: "#000",
                          }}
                        >
                          150%
                        </span>
                      </div>

                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          justifyContent: "center",
                          marginLeft: "12px",
                        }}
                      >
                        <span
                          style={{
                            backgroundColor: "rgba(225, 229, 237, 1)",
                            fontSize: "5.87px",
                            fontWeight: "700",
                            width: "32px",
                            height: "9.23px",
                            color: "#53C797",
                            borderRadius: "1px",
                            textAlign: "center",
                            marginBottom: "4px",
                            padding: "0 4px",
                          }}
                        >
                          150%
                        </span>
                        <span
                          style={{
                            fontSize: "10.9px",
                            fontFamily: "Gilroy-Bold",
                            color: "#000000",
                            fontWeight: "800",
                            lineHeight: "14px",
                          }}
                        >
                          Glucose Level
                        </span>
                      </div>

                      <div
                        style={{
                          position: "absolute",
                          top: "8px",
                          right: "12px",
                          padding: "2px 6px",
                          backgroundColor: "#eafaea",
                          borderRadius: "4px",
                          fontSize: "10px",
                          color: "#28a745",
                          fontWeight: "600",
                        }}
                      >
                        <Image
                          src="/images/gulocose.svg"
                          alt="Glucose Icon"
                          width={15}
                          height={15}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Height, Weight, BMI section */}
                  <div
                    style={{
                      display: "flex",
                      width: "379px",
                      height: "117px",
                      marginLeft: "-164px",
                      justifyContent: "space-between",
                      gap: "12px",
                      padding: "20px",
                      backgroundColor: "#fff",
                      borderRadius: "7.89px",
                      border: "1px solid #f0f0f0",
                    }}
                  >
                    {/* Height */}
                    <div
                      style={{
                        flex: 1,
                        textAlign: "center",
                        position: "relative",
                      }}
                    >
                      <div
                        style={{
                          width: "60px",
                          height: "60px",
                          borderRadius: "50%",
                          border: "3px solid #dc8a96",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          margin: "0 auto 8px",
                          backgroundColor: "white",
                        }}
                      >
                        <div
                          style={{
                            fontSize: "16px",
                            fontWeight: "bold",
                            color: "#000000",
                            ...styles.bold,
                          }}
                        >
                          180
                        </div>
                      </div>
                      <div
                        style={{
                          fontSize: "11px",
                          color: "#666",
                          ...styles.subheading,
                        }}
                      >
                        <div
                          style={{
                            position: "absolute",
                            top: "50%",
                            left: "50%",
                            transform: "translate(-50%, -50%)",
                            marginTop: "5px",
                            fontSize: "9px",
                            color: "#666",
                            ...styles.subheading,
                          }}
                        >
                          cm
                        </div>
                      </div>
                      <div
                        style={{
                          fontSize: "12px",
                          fontWeight: "600",
                          color: "#000000",
                          marginTop: "-4px",
                          ...styles.bold,
                        }}
                      >
                        Height
                      </div>
                    </div>

                    {/* Weight */}
                    <div
                      style={{
                        flex: 1,
                        textAlign: "center",
                        position: "relative",
                      }}
                    >
                      <div
                        style={{
                          width: "60px",
                          height: "60px",
                          borderRadius: "50%",
                          border: "3px solid #dc8a96",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          margin: "0 auto 8px",
                          backgroundColor: "white",
                        }}
                      >
                        <div
                          style={{
                            fontSize: "16px",
                            fontWeight: "bold",
                            color: "#000000",
                            ...styles.bold,
                          }}
                        >
                          172
                        </div>
                      </div>
                      <div
                        style={{
                          fontSize: "11px",
                          color: "#666",
                          ...styles.subheading,
                        }}
                      >
                        <div
                          style={{
                            position: "absolute",
                            top: "50%",
                            left: "50%",
                            width: "28px",
                            height: "13px",
                            transform: "translate(-50%, -50%)",
                            marginTop: "5px",
                            fontSize: "9px",
                            color: "#000000",
                            ...styles.subheading,
                          }}
                        >
                          pound
                        </div>
                      </div>
                      <div
                        style={{
                          fontSize: "12px",
                          fontWeight: "600",
                          color: "#000000",
                          marginTop: "-4px",
                          ...styles.bold,
                        }}
                      >
                        Weight
                      </div>
                    </div>

                    {/* BMI */}
                    <div
                      style={{
                        flex: 1,
                        textAlign: "center",
                        position: "relative",
                      }}
                    >
                      <div
                        style={{
                          width: "60px",
                          height: "60px",
                          borderRadius: "50%",
                          border: "3px solid #dc8a96",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          margin: "0 auto 8px",
                          backgroundColor: "white",
                        }}
                      >
                        <div
                          style={{
                            fontSize: "16px",
                            fontWeight: "bold",
                            color: "#000000",
                            ...styles.bold,
                          }}
                        >
                          24.7
                        </div>
                      </div>
                      <div
                        style={{
                          fontSize: "11px",
                          color: "#666",
                          ...styles.subheading,
                        }}
                      >
                        <div
                          style={{
                            position: "absolute",
                            top: "50%",
                            left: "50%",
                            width: "55px",
                            height: "13px",
                            transform: "translate(-50%, -50%)",
                            marginTop: "5px",
                            fontSize: "9px",
                            color: "#000000",
                            ...styles.subheading,
                          }}
                        >
                          overweight
                        </div>
                      </div>
                      <div
                        style={{
                          fontSize: "12px",
                          fontWeight: "600",
                          color: "#000000",
                          marginTop: "-4px",
                          ...styles.bold,
                        }}
                      >
                        BMI
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
    </>
  );
};

export default Appointments;