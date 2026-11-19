
"use client";
import React, { useState, useEffect } from "react";
import Image from "next/image";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { 
  faCalendarAlt, 
  faChevronLeft, 
  faChevronRight,
  faClock,
  faUser,
  faMapMarkerAlt
} from "@fortawesome/free-solid-svg-icons";
import {
  getAppointmentsByDoctor,
  getPatientByEmail,
} from "../../lib/appointments";
import { getSafeExternalUrl } from "../../lib/safeUrl";

const GoogleCalendar = ({ userData, styles = {} }) => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState(null);
  const [selectedAppointments, setSelectedAppointments] = useState([]);
  const [nextAppointment, setNextAppointment] = useState(null);
  const [countdown, setCountdown] = useState("");
  const [mounted, setMounted] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Check screen size
  useEffect(() => {
    const checkScreenSize = () => {
      const width = window.innerWidth;
      setIsMobile(width < 768);
    };
    
    checkScreenSize();
    window.addEventListener('resize', checkScreenSize);
    return () => window.removeEventListener('resize', checkScreenSize);
  }, []);

  // Fetch appointments
  useEffect(() => {
    const fetchAppointments = async () => {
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
          // Enhanced duplicate removal with better logic
          const uniqueAppointments = [];
          const seenAppointments = new Set();

          appointmentsResult.appointments.forEach((appointment) => {
            // Create multiple unique identifiers to catch all types of duplicates
            const identifiers = [
              // Primary ID
              appointment.id,
              // Payment intent based
              appointment.paymentIntentId,
              // Appointment ID based
              appointment.appointmentId,
              // Content based (patient + date + time + doctor)
              `${appointment.patientEmail}_${appointment.appointmentDate}_${appointment.appointmentTime}_${appointment.doctorId}`,
              // Firestore document based
              `doc_${appointment.patientEmail}_${appointment.doctorId}_${appointment.appointmentDate}_${appointment.appointmentTime}`
            ].filter(Boolean); // Remove null/undefined values

            // Check if any identifier has been seen before
            const isDuplicate = identifiers.some(id => seenAppointments.has(id));

            if (!isDuplicate) {
              // Mark all identifiers as seen
              identifiers.forEach(id => seenAppointments.add(id));
              uniqueAppointments.push(appointment);
            } else {
            }
          });


          // Log details of filtered appointments for debugging
          if (appointmentsResult.appointments.length !== uniqueAppointments.length) {
          }

          const formattedAppointments = await Promise.all(
            uniqueAppointments.map(async (appointment) => {
              let patientDetails = null;
              if (appointment.patientEmail) {
                try {
                  const patientResult = await getPatientByEmail(appointment.patientEmail);
                  if (patientResult.success) {
                    patientDetails = patientResult.patient;
                  }
                } catch (error) {
                  console.error("Error fetching patient details:", error);
                }
              }

              // Enhanced appointment date and time parsing
              let appointmentDate;
              
              // Try to parse appointment date with multiple fallbacks
              if (appointment.appointmentDate) {
                appointmentDate = new Date(appointment.appointmentDate);
              } else if (appointment.createdAt) {
                appointmentDate = new Date(appointment.createdAt);
              } else {
                appointmentDate = new Date();
              }

              // Ensure valid date
              if (isNaN(appointmentDate.getTime())) {
                appointmentDate = new Date();
              }

              const appointmentTime = appointment.appointmentTime || "3:00 PM";
              
              // Enhanced time parsing
              let hour24 = 15; // Default 3 PM
              let minutes24 = 0;
              
              try {
                const timeMatch = appointmentTime.match(/(\d+):?(\d*)\s*(AM|PM)/i);
                if (timeMatch) {
                  let hours = parseInt(timeMatch[1]);
                  minutes24 = timeMatch[2] ? parseInt(timeMatch[2]) : 0;
                  const period = timeMatch[3].toUpperCase();
                  
                  if (period === 'PM' && hours !== 12) {
                    hours += 12;
                  } else if (period === 'AM' && hours === 12) {
                    hours = 0;
                  }
                  
                  hour24 = hours;
                }
              } catch (error) {
                console.error("Error parsing time:", appointmentTime, error);
              }

              // Create accurate full datetime
              const fullDateTime = new Date(appointmentDate);
              fullDateTime.setHours(hour24, minutes24, 0, 0);


              return {
                id: appointment.id,
                appointmentId: appointment.appointmentId, // Include for tracking
                paymentIntentId: appointment.paymentIntentId, // Include for tracking
                patientName: patientDetails?.firstName ? 
                  `${patientDetails.firstName} ${patientDetails.lastName}` : 
                  `${appointment.patientFirstName || appointment.firstName || "Patient"} ${appointment.patientLastName || appointment.lastName || "Name"}`,
                patientEmail: appointment.patientEmail,
                date: appointmentDate,
                time: appointmentTime,
                fullDateTime: fullDateTime,
                status: appointment.status || "confirmed",
                duration: appointment.duration || "15 Min",
                appointmentData: appointment,
                patientDetails: patientDetails
              };
            })
          );

          // Sort appointments by date/time
          formattedAppointments.sort((a, b) => a.fullDateTime - b.fullDateTime);
          setAppointments(formattedAppointments);

          // Find next appointment with better logic
          const now = new Date();
          const upcomingAppointments = formattedAppointments.filter(apt => {
            const isUpcoming = apt.fullDateTime > now;
            const normalizedStatus = String(apt.status || "").toLowerCase();
            const blockedStatuses = new Set(["expired", "completed", "cancelled"]);
            const isValidStatus = !blockedStatuses.has(normalizedStatus);
            
            
            return isUpcoming && isValidStatus;
          });

          // Sort upcoming appointments by date and take the first one
          upcomingAppointments.sort((a, b) => a.fullDateTime - b.fullDateTime);
          const upcoming = upcomingAppointments[0];
          setNextAppointment(upcoming);
        }
      } catch (error) {
        console.error("Error fetching appointments:", error);
      }
      setLoading(false);
    };

    if (mounted) {
      fetchAppointments();
    }
  }, [mounted]);

  // Countdown timer for next appointment
  useEffect(() => {
    if (!nextAppointment) return;

    const updateCountdown = () => {
      const now = new Date();
      const timeDiff = nextAppointment.fullDateTime - now;

      if (timeDiff <= 0) {
        setCountdown("Appointment time!");
        return;
      }

      const days = Math.floor(timeDiff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((timeDiff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((timeDiff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((timeDiff % (1000 * 60)) / 1000);

      if (days > 0) {
        setCountdown(`${days}d ${hours}h ${minutes}m ${seconds}s`);
      } else if (hours > 0) {
        setCountdown(`${hours}h ${minutes}m ${seconds}s`);
      } else if (minutes > 0) {
        setCountdown(`${minutes}m ${seconds}s`);
      } else {
        setCountdown(`${seconds}s`);
      }
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);

    return () => clearInterval(interval);
  }, [nextAppointment]);

  // Calendar navigation
  const navigateMonth = (direction) => {
    setCurrentDate(prev => {
      const newDate = new Date(prev);
      newDate.setMonth(prev.getMonth() + direction);
      return newDate;
    });
  };

  // Get days in month for calendar grid
  const getDaysInMonth = () => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDayOfWeek = firstDay.getDay();

    const days = [];
    
    // Add empty cells for days before month starts
    for (let i = 0; i < startingDayOfWeek; i++) {
      days.push(null);
    }
    
    // Add days of the month
    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(year, month, day);
      const dayAppointments = appointments.filter(apt => {
        const aptDate = new Date(apt.date);
        return aptDate.toDateString() === date.toDateString();
      });
      
      days.push({
        day,
        date,
        appointments: dayAppointments,
        hasAppointments: dayAppointments.length > 0
      });
    }
    
    return days;
  };

  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];

  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  // Handle date click
  const handleDateClick = (dayData) => {
    if (dayData && dayData.hasAppointments) {
      setSelectedDate(dayData.date);
      setSelectedAppointments(dayData.appointments);
    }
  };

  if (!mounted || loading) {
    return (
      <div className="container-fluid">
        <div className="row">
          <div className="col-12">
            <div style={{
              backgroundColor: "#8C181B",
              color: "white",
              padding: isMobile ? "12px 15px" : "15px 20px",
              marginBottom: "20px",
              borderRadius: "11px",
              textAlign: "center",
              fontSize: isMobile ? "16px" : "18px",
              fontWeight: "600"
            }}>
              Loading Calendar...
            </div>
          </div>
        </div>
      </div>
    );
  }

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
          .notes-mobile-wrapper {
            padding: 0 !important;
          }
          
          body {
            overflow-x: hidden;
          }
          
          .notes-header-card {
            padding: 18px !important;
            margin-bottom: 18px !important;
          }
          
          .notes-countdown-card {
            margin-top: 15px;
            animation: fadeInUp 0.3s ease-in;
          }
          
          .notes-calendar-card {
            padding: 18px !important;
            margin-bottom: 18px !important;
          }
          
          .notes-appointments-card {
            padding: 18px !important;
          }
          
          .notes-appointment-item {
            padding: 14px !important;
            margin-bottom: 12px;
            border-left: 4px solid #8C181B;
            animation: fadeInUp 0.3s ease-in;
          }
        }
        
        @media (max-width: 768px) {
          .notes-header-card {
            padding: 15px !important;
          }
          
          .notes-title {
            font-size: 18px !important;
          }
          
          .notes-subtitle {
            font-size: 12px !important;
          }
          
          .notes-countdown-title {
            font-size: 11px !important;
          }
          
          .notes-countdown-timer {
            font-size: 18px !important;
          }
          
          .notes-countdown-details {
            font-size: 10px !important;
          }
          
          .notes-calendar-header {
            font-size: 16px !important;
          }
          
          .notes-calendar-nav {
            padding: 6px 10px !important;
          }
          
          .notes-day-header {
            font-size: 11px !important;
            padding: 6px 2px !important;
          }
          
          .notes-day-cell {
            min-height: 35px !important;
            padding: 3px !important;
          }
          
          .notes-day-number {
            font-size: 11px !important;
          }
          
          .notes-appointment-item {
            padding: 12px !important;
          }
          
          .notes-appointment-name {
            font-size: 13px !important;
          }
          
          .notes-appointment-detail {
            font-size: 12px !important;
          }
        }
        
        @media (max-width: 576px) {
          .notes-header-card {
            padding: 12px !important;
          }
          
          .notes-title {
            font-size: 16px !important;
          }
          
          .notes-subtitle {
            font-size: 11px !important;
          }
          
          .notes-countdown-card {
            padding: 10px !important;
          }
          
          .notes-countdown-timer {
            font-size: 16px !important;
          }
          
          .notes-calendar-card {
            padding: 12px !important;
          }
          
          .notes-calendar-header {
            font-size: 14px !important;
          }
          
          .notes-calendar-nav {
            padding: 5px 8px !important;
          }
          
          .notes-day-header {
            font-size: 10px !important;
            padding: 5px 1px !important;
          }
          
          .notes-day-cell {
            min-height: 32px !important;
            padding: 2px !important;
          }
          
          .notes-day-number {
            font-size: 10px !important;
          }
          
          .notes-appointments-card {
            padding: 12px !important;
          }
          
          .notes-appointments-title {
            font-size: 14px !important;
          }
          
          .notes-appointment-item {
            padding: 10px !important;
          }
          
          .notes-appointment-name {
            font-size: 12px !important;
          }
          
          .notes-appointment-detail {
            font-size: 11px !important;
          }
        }
        
        /* Smooth animations */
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
          
          .notes-day-cell {
            cursor: pointer;
            -webkit-tap-highlight-color: transparent;
          }
        }
      `}</style>
      <div className="container-fluid notes-mobile-wrapper">
      <div className="row">
        <div className="col-12">
          {/* Header with Next Appointment Countdown */}
          <div className="notes-header-card" style={{
            backgroundColor: "#ffffff",
            borderRadius: "12px",
            padding: isMobile ? "15px" : "20px",
            marginBottom: "20px",
            boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
            border: "1px solid #e0e0e0"
          }}>
            <div className="row align-items-center">
              <div className="col-12 col-md-8">
                <h2 className="notes-title" style={{
                  fontSize: isMobile ? "20px" : "24px",
                  fontWeight: "bold",
                  color: "#333",
                  margin: "0 0 10px 0",
                  fontFamily: "Gilroy-Bold, sans-serif"
                }}>
                  📅 Google Calendar Integration
                </h2>
                <p className="notes-subtitle" style={{
                  fontSize: isMobile ? "13px" : "14px",
                  color: "#666",
                  margin: 0,
                  fontFamily: "Gilroy-Regular, sans-serif"
                }}>
                  Manage your appointments and schedule efficiently
                </p>
              </div>
              <div className="col-12 col-md-4 mt-3 mt-md-0">
                {nextAppointment ? (
                  <div className="notes-countdown-card" style={{
                    backgroundColor: "#8C181B",
                    color: "white",
                    padding: isMobile ? "12px" : "15px",
                    borderRadius: "8px",
                    textAlign: "center"
                  }}>
                    <div className="notes-countdown-title" style={{
                      fontSize: isMobile ? "12px" : "14px",
                      fontWeight: "bold",
                      marginBottom: "5px",
                      fontFamily: "Gilroy-Bold, sans-serif"
                    }}>
                      NEXT APPOINTMENT IN:
                    </div>
                    <div className="notes-countdown-timer" style={{
                      fontSize: isMobile ? "16px" : "20px",
                      fontWeight: "bold",
                      fontFamily: "monospace",
                      letterSpacing: "1px"
                    }}>
                      {countdown}
                    </div>
                    <div className="notes-countdown-details" style={{
                      fontSize: isMobile ? "11px" : "12px",
                      marginTop: "5px",
                      opacity: 0.9
                    }}>
                      {nextAppointment.patientName} • {nextAppointment.time}
                    </div>
                    <div className="notes-countdown-details" style={{
                      fontSize: isMobile ? "10px" : "11px",
                      marginTop: "3px",
                      opacity: 0.8
                    }}>
                      {new Date(nextAppointment.fullDateTime).toLocaleDateString()}
                    </div>
                  </div>
                ) : (
                  <div style={{
                    backgroundColor: "#f8f9fa",
                    color: "#666",
                    padding: isMobile ? "12px" : "15px",
                    borderRadius: "8px",
                    textAlign: "center",
                    border: "1px solid #dee2e6"
                  }}>
                    <div style={{
                      fontSize: isMobile ? "13px" : "14px",
                      fontWeight: "500",
                      marginBottom: "3px"
                    }}>
                      No upcoming appointments
                    </div>
                    <div style={{
                      fontSize: isMobile ? "11px" : "12px",
                      opacity: 0.7
                    }}>
                      Total appointments: {appointments.length}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Calendar and Appointments Row */}
          <div className="row">
            {/* Calendar Section */}
            <div className={`col-12 ${isMobile ? 'mb-4' : 'col-lg-8'} mb-lg-0`}>
              <div className="notes-calendar-card" style={{
                backgroundColor: "#ffffff",
                borderRadius: "12px",
                padding: isMobile ? "15px" : "20px",
                boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
                border: "1px solid #e0e0e0"
              }}>
                {/* Calendar Header */}
                <div style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: "20px",
                  padding: "0 10px"
                }}>
                  <button
                    className="notes-calendar-nav"
                    onClick={() => navigateMonth(-1)}
                    style={{
                      background: "#f8f9fa",
                      border: "1px solid #dee2e6",
                      borderRadius: "6px",
                      padding: "8px 12px",
                      cursor: "pointer",
                      color: "#495057"
                    }}
                  >
                    <FontAwesomeIcon icon={faChevronLeft} />
                  </button>
                  
                  <h3 className="notes-calendar-header" style={{
                    fontSize: isMobile ? "18px" : "22px",
                    fontWeight: "600",
                    color: "#333",
                    margin: 0,
                    fontFamily: "Gilroy-Bold, sans-serif"
                  }}>
                    {monthNames[currentDate.getMonth()]} {currentDate.getFullYear()}
                  </h3>
                  
                  <button
                    className="notes-calendar-nav"
                    onClick={() => navigateMonth(1)}
                    style={{
                      background: "#f8f9fa",
                      border: "1px solid #dee2e6",
                      borderRadius: "6px",
                      padding: "8px 12px",
                      cursor: "pointer",
                      color: "#495057"
                    }}
                  >
                    <FontAwesomeIcon icon={faChevronRight} />
                  </button>
                </div>

                {/* Calendar Grid */}
                <div style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(7, 1fr)",
                  gap: "1px",
                  backgroundColor: "#e9ecef",
                  borderRadius: "8px",
                  overflow: "hidden"
                }}>
                  {/* Day Headers */}
                  {dayNames.map(dayName => (
                    <div
                      key={dayName}
                      className="notes-day-header"
                      style={{
                        backgroundColor: "#8C181B",
                        color: "white",
                        padding: isMobile ? "8px 4px" : "12px 8px",
                        textAlign: "center",
                        fontSize: isMobile ? "12px" : "14px",
                        fontWeight: "600",
                        fontFamily: "Gilroy-Bold, sans-serif"
                      }}
                    >
                      {dayName}
                    </div>
                  ))}

                  {/* Calendar Days */}
                  {getDaysInMonth().map((dayData, index) => (
                    <div
                      key={index}
                      className="notes-day-cell"
                      onClick={() => handleDateClick(dayData)}
                      style={{
                        backgroundColor: dayData ? "#ffffff" : "#f8f9fa",
                        minHeight: isMobile ? "40px" : "60px",
                        padding: isMobile ? "4px" : "8px",
                        cursor: dayData?.hasAppointments ? "pointer" : "default",
                        position: "relative",
                        border: selectedDate && dayData?.date.toDateString() === selectedDate.toDateString() ? 
                          "2px solid #8C181B" : "none",
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "flex-start",
                        alignItems: "center"
                      }}
                    >
                      {dayData && (
                        <>
                          <span className="notes-day-number" style={{
                            fontSize: isMobile ? "12px" : "14px",
                            fontWeight: dayData.hasAppointments ? "600" : "400",
                            color: dayData.hasAppointments ? "#8C181B" : "#333",
                            marginBottom: "2px"
                          }}>
                            {dayData.day}
                          </span>
                          {dayData.hasAppointments && (
                            <div style={{
                              width: isMobile ? "6px" : "8px",
                              height: isMobile ? "6px" : "8px",
                              backgroundColor: "#8C181B",
                              borderRadius: "50%",
                              marginTop: "2px"
                            }} />
                          )}
                          {dayData.appointments.length > 1 && (
                            <span style={{
                              fontSize: "8px",
                              color: "#8C181B",
                              fontWeight: "bold",
                              marginTop: "1px"
                            }}>
                              +{dayData.appointments.length - 1}
                            </span>
                          )}
                        </>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Appointment Details Section */}
            <div className={`col-12 ${isMobile ? '' : 'col-lg-4'}`}>
              <div className="notes-appointments-card" style={{
                backgroundColor: "#ffffff",
                borderRadius: "12px",
                padding: isMobile ? "15px" : "20px",
                boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
                border: "1px solid #e0e0e0",
                height: "fit-content"
              }}>
                <h4 className="notes-appointments-title" style={{
                  fontSize: isMobile ? "16px" : "18px",
                  fontWeight: "600",
                  color: "#333",
                  marginBottom: "15px",
                  fontFamily: "Gilroy-Bold, sans-serif"
                }}>
                  {selectedDate ? `Appointments for ${selectedDate.toLocaleDateString()}` : "Select a date to view appointments"}
                </h4>

                {selectedAppointments.length > 0 ? (
                  <div style={{ maxHeight: "400px", overflowY: "auto" }}>
                    {selectedAppointments.map((appointment, index) => (
                      <div
                        key={appointment.id}
                        className="notes-appointment-item"
                        style={{
                          backgroundColor: "#f8f9fa",
                          borderRadius: "8px",
                          padding: isMobile ? "12px" : "15px",
                          marginBottom: "10px",
                          border: "1px solid #e9ecef"
                        }}
                      >
                        <div style={{
                          display: "flex",
                          alignItems: "center",
                          marginBottom: "8px"
                        }}>
                          <FontAwesomeIcon 
                            icon={faUser} 
                            style={{ 
                              color: "#8C181B", 
                              marginRight: "8px",
                              fontSize: "14px"
                            }} 
                          />
                          <span className="notes-appointment-name" style={{
                            fontSize: isMobile ? "14px" : "15px",
                            fontWeight: "600",
                            color: "#333",
                            fontFamily: "Gilroy-Bold, sans-serif"
                          }}>
                            {appointment.patientName}
                          </span>
                        </div>

                        <div style={{
                          display: "flex",
                          alignItems: "center",
                          marginBottom: "6px"
                        }}>
                          <FontAwesomeIcon 
                            icon={faClock} 
                            style={{ 
                              color: "#6c757d", 
                              marginRight: "8px",
                              fontSize: "12px"
                            }} 
                          />
                          <span style={{
                            fontSize: "13px",
                            color: "#6c757d"
                          }}>
                            {appointment.time} • {appointment.duration}
                          </span>
                        </div>

                        <div style={{
                          display: "flex",
                          alignItems: "center",
                          marginBottom: "8px"
                        }}>
                          <FontAwesomeIcon 
                            icon={faMapMarkerAlt} 
                            style={{ 
                              color: "#6c757d", 
                              marginRight: "8px",
                              fontSize: "12px"
                            }} 
                          />
                          <span style={{
                            fontSize: "13px",
                            color: "#6c757d"
                          }}>
                            Online Consultation
                          </span>
                        </div>

                        <div style={{
                          display: "inline-block",
                          backgroundColor: appointment.status === 'confirmed' ? '#28a745' : 
                                         appointment.status === 'pending' ? '#ffc107' : '#6c757d',
                          color: "white",
                          padding: "3px 8px",
                          borderRadius: "12px",
                          fontSize: "11px",
                          fontWeight: "500",
                          textTransform: "capitalize"
                        }}>
                          {appointment.status}
                        </div>

                        {/* Email Status */}
                        <div style={{ 
                          marginTop: "8px",
                          fontSize: "11px",
                          display: "flex",
                          alignItems: "center",
                          gap: "5px"
                        }}>
                          {appointment.appointmentData?.emailSent === true ? (
                            <>
                              <span style={{ color: "#28a745" }}>✅</span>
                              <span style={{ color: "#28a745" }}>Email Sent</span>
                              {appointment.appointmentData?.emailSentTime && (
                                <span style={{ color: "#6c757d" }}>
                                  ({new Date(appointment.appointmentData.emailSentTime).toLocaleTimeString()})
                                </span>
                              )}
                            </>
                          ) : appointment.appointmentData?.emailSent === false ? (
                            <>
                              <span style={{ color: "#dc3545" }}>❌</span>
                              <span style={{ color: "#dc3545" }}>Email Failed</span>
                              {appointment.appointmentData?.emailError && (
                                <span style={{ color: "#6c757d", fontSize: "10px" }}>
                                  ({appointment.appointmentData.emailError})
                                </span>
                              )}
                            </>
                          ) : (
                            <>
                              <span style={{ color: "#ffc107" }}>⏳</span>
                              <span style={{ color: "#ffc107" }}>Email Pending</span>
                            </>
                          )}
                        </div>

                        {getSafeExternalUrl(appointment.appointmentData?.calendarEventLink) && (
                          <div style={{ marginTop: "10px" }}>
                            <a 
                              href={getSafeExternalUrl(appointment.appointmentData.calendarEventLink)}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{
                                color: "#8C181B",
                                fontSize: "12px",
                                textDecoration: "none",
                                fontWeight: "500"
                              }}
                            >
                              📅 View in Google Calendar
                            </a>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : selectedDate ? (
                  <div style={{
                    textAlign: "center",
                    color: "#6c757d",
                    fontSize: "14px",
                    padding: "20px"
                  }}>
                    No appointments scheduled for this date
                  </div>
                ) : (
                  <div style={{
                    textAlign: "center",
                    color: "#6c757d",
                    fontSize: "14px",
                    padding: "20px"
                  }}>
                    Click on a date with appointments to view details
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
    </>
  );
};

export default GoogleCalendar;
