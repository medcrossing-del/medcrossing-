
"use client";
import React, { useState, useEffect } from "react";
import Image from "next/image";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faCalendarAlt,
  faUsers,
  faClock,
  faChartLine,
  faStethoscope,
  faHeart,
  faUserMd,
  faVideo,
  faArrowUp,
  faArrowDown,
} from "@fortawesome/free-solid-svg-icons";
import { getAppointmentsByDoctor } from "../../lib/appointments";
import { getUserProfile } from "../../lib/auth";

const Dashboard = ({ userData, styles, onQuickAction }) => {
  const [dashboardStats, setDashboardStats] = useState({
    totalAppointments: 0,
    todayAppointments: 0,
    upcomingAppointments: 0,
    totalPatients: 0,
    completedAppointments: 0,
    cancelledAppointments: 0,
  });
  const [recentAppointments, setRecentAppointments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
  }, [userData]);

  const parseAppointmentDateTime = (appointment) => {
    const directDateCandidates = [
      appointment?.appointmentDateTimeUTC,
      appointment?.start,
      appointment?.date,
      appointment?.appointmentDate,
      appointment?.appointmentDateUTC,
      appointment?.createdAt,
    ];

    for (const candidate of directDateCandidates) {
      if (!candidate) continue;
      const parsed = new Date(candidate);
      if (!Number.isNaN(parsed.getTime())) {
        return parsed;
      }
    }

    if (appointment?.appointmentDate && appointment?.appointmentTime) {
      const combined = new Date(`${appointment.appointmentDate} ${appointment.appointmentTime}`);
      if (!Number.isNaN(combined.getTime())) {
        return combined;
      }
    }

    return null;
  };

  const getFormattedAppointmentDateTime = (appointment) => {
    const dateObj = parseAppointmentDateTime(appointment);
    if (!dateObj) return "Date & time unavailable";

    const formattedDate = dateObj.toLocaleDateString("en-PK", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

    const formattedTime = dateObj.toLocaleTimeString("en-PK", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });

    return `${formattedDate} • ${formattedTime}`;
  };

  const handleQuickAction = (actionKey) => {
    if (typeof onQuickAction === "function") {
      onQuickAction(actionKey);
      return;
    }

    if (typeof window !== "undefined") {
      window.location.href = `/doctor-dashboard?section=${actionKey}`;
    }
  };

  const fetchDashboardData = async () => {
    try {
      if (!userData?.uid) return;

      const appointmentsResult = await getAppointmentsByDoctor(userData.uid);
      if (appointmentsResult.success) {
        const appointments = appointmentsResult.appointments;
        const todayStart = new Date();
        todayStart.setHours(0, 0, 0, 0);
        const todayEnd = new Date(todayStart);
        todayEnd.setDate(todayEnd.getDate() + 1);
        const now = new Date();
        
        const todayAppts = appointments.filter(
          (apt) => {
            const aptDate = parseAppointmentDateTime(apt);
            return aptDate && aptDate >= todayStart && aptDate < todayEnd;
          }
        );
        
        const upcomingAppts = appointments.filter(
          (apt) => {
            const aptDate = parseAppointmentDateTime(apt);
            return aptDate && aptDate > now;
          }
        );
        
        const completedAppts = appointments.filter(
          (apt) => apt.status === "completed"
        );
        
        const cancelledAppts = appointments.filter(
          (apt) => apt.status === "cancelled"
        );

        const uniquePatients = new Set(appointments.map(apt => apt.patientEmail)).size;

        setDashboardStats({
          totalAppointments: appointments.length,
          todayAppointments: todayAppts.length,
          upcomingAppointments: upcomingAppts.length,
          totalPatients: uniquePatients,
          completedAppointments: completedAppts.length,
          cancelledAppointments: cancelledAppts.length,
        });

        // Get recent appointments (last 5)
        const recent = [...appointments]
          .sort((a, b) => {
            const dateA = parseAppointmentDateTime(a) || new Date(a.createdAt || 0);
            const dateB = parseAppointmentDateTime(b) || new Date(b.createdAt || 0);
            return dateB - dateA;
          })
          .slice(0, 5);
        setRecentAppointments(recent);
      }
    } catch (error) {
      console.error("Error fetching dashboard data:", error);
    } finally {
      setLoading(false);
    }
  };

  const StatCard = ({ icon, title, value, subtitle, trend, color = "#8C181B" }) => (
    <div
      style={{
        background: "linear-gradient(135deg, #ffffff 0%, #fafbfc 100%)",
        borderRadius: "20px",
        padding: "25px",
        boxShadow: "0 12px 48px rgba(140, 24, 27, 0.08)",
        border: "1px solid rgba(255, 255, 255, 0.3)",
        backdropFilter: "blur(10px)",
        position: "relative",
        overflow: "hidden",
        transition: "all 0.3s ease",
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.transform = "translateY(-5px)";
        e.currentTarget.style.boxShadow = "0 20px 60px rgba(140, 24, 27, 0.15)";
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = "translateY(0)";
        e.currentTarget.style.boxShadow = "0 12px 48px rgba(140, 24, 27, 0.08)";
      }}
    >
      <div
        style={{
          position: "absolute",
          top: 0,
          right: 0,
          width: "100px",
          height: "100px",
          background: `linear-gradient(135deg, ${color}15, ${color}05)`,
          borderRadius: "50%",
          transform: "translate(30px, -30px)",
        }}
      />
      <div style={{ position: "relative", zIndex: 2 }}>
        <div style={{ display: "flex", alignItems: "center", marginBottom: "15px" }}>
          <div
            style={{
              width: "50px",
              height: "50px",
              background: `linear-gradient(135deg, ${color}, ${color}CC)`,
              borderRadius: "15px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              marginRight: "15px",
              boxShadow: `0 8px 20px ${color}40`,
            }}
          >
            <FontAwesomeIcon icon={icon} style={{ color: "white", fontSize: "20px" }} />
          </div>
          <div>
            <h3
              style={{
                fontSize: "28px",
                fontWeight: "bold",
                color: "#2c3e50",
                margin: 0,
                ...styles.heading,
              }}
            >
              {value}
            </h3>
            {trend && (
              <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                <FontAwesomeIcon
                  icon={trend > 0 ? faArrowUp : faArrowDown}
                  style={{
                    color: trend > 0 ? "#28a745" : "#dc3545",
                    fontSize: "12px",
                  }}
                />
                <span
                  style={{
                    color: trend > 0 ? "#28a745" : "#dc3545",
                    fontSize: "12px",
                    fontWeight: "600",
                  }}
                >
                  {Math.abs(trend)}%
                </span>
              </div>
            )}
          </div>
        </div>
        <h4
          style={{
            fontSize: "16px",
            fontWeight: "600",
            color: "#34495e",
            margin: "0 0 5px 0",
            ...styles.subheading,
          }}
        >
          {title}
        </h4>
        {subtitle && (
          <p
            style={{
              fontSize: "13px",
              color: "#7f8c8d",
              margin: 0,
            }}
          >
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );

  if (loading) {
    return (
      <div style={{ textAlign: "center", padding: "50px" }}>
        <div
          style={{
            width: "50px",
            height: "50px",
            border: "4px solid #f3f3f3",
            borderTop: "4px solid #8C181B",
            borderRadius: "50%",
            animation: "spin 1s linear infinite",
            margin: "0 auto",
          }}
        />
        <p style={{ marginTop: "20px", color: "#666" }}>Loading dashboard...</p>
      </div>
    );
  }

  return (
    <div className="container-fluid">
      {/* Welcome Header */}
      <div
        style={{
          background: "linear-gradient(135deg, #8C181B 0%, #B91C1C 100%)",
          borderRadius: "25px",
          padding: "30px",
          marginBottom: "30px",
          color: "white",
          position: "relative",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: 0,
            right: 0,
            width: "200px",
            height: "200px",
            background: "rgba(255, 255, 255, 0.1)",
            borderRadius: "50%",
            transform: "translate(50px, -50px)",
          }}
        />
        <div style={{ position: "relative", zIndex: 2 }}>
          <div style={{ display: "flex", alignItems: "center", gap: "20px" }}>
            <div
              style={{
                width: "80px",
                height: "80px",
                background: "rgba(255, 255, 255, 0.2)",
                borderRadius: "20px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                backdropFilter: "blur(10px)",
              }}
            >
              <FontAwesomeIcon icon={faUserMd} style={{ fontSize: "35px", color: "white" }} />
            </div>
            <div>
              <h1
                style={{
                  fontSize: "32px",
                  fontWeight: "bold",
                  margin: "0 0 8px 0",
                  ...styles.heading,
                }}
              >
                Welcome back, Dr. {userData?.firstName || "Doctor"}!
              </h1>
              <p style={{ fontSize: "18px", margin: 0, opacity: 0.9 }}>
                Here's your practice overview for today
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="row g-4 mb-4">
        <div className="col-lg-3 col-md-6">
          <StatCard
            icon={faCalendarAlt}
            title="Today's Appointments"
            value={dashboardStats.todayAppointments}
            subtitle="Scheduled for today"
            color="#e74c3c"
          />
        </div>
        <div className="col-lg-3 col-md-6">
          <StatCard
            icon={faClock}
            title="Upcoming Appointments"
            value={dashboardStats.upcomingAppointments}
            subtitle="Future appointments"
            color="#3498db"
          />
        </div>
        <div className="col-lg-3 col-md-6">
          <StatCard
            icon={faUsers}
            title="Total Patients"
            value={dashboardStats.totalPatients}
            subtitle="Unique patients"
            color="#2ecc71"
          />
        </div>
        <div className="col-lg-3 col-md-6">
          <StatCard
            icon={faChartLine}
            title="Completed Sessions"
            value={dashboardStats.completedAppointments}
            subtitle="Successfully completed"
            color="#f39c12"
          />
        </div>
      </div>

      {/* Recent Activity and Quick Actions */}
      <div className="row g-4">
        {/* Recent Appointments */}
        <div className="col-lg-8">
          <div
            style={{
              background: "linear-gradient(135deg, #ffffff 0%, #fafbfc 100%)",
              borderRadius: "20px",
              padding: "25px",
              boxShadow: "0 12px 48px rgba(140, 24, 27, 0.08)",
              border: "1px solid rgba(255, 255, 255, 0.3)",
              backdropFilter: "blur(10px)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", marginBottom: "20px" }}>
              <FontAwesomeIcon
                icon={faStethoscope}
                style={{ color: "#8C181B", fontSize: "20px", marginRight: "10px" }}
              />
              <h3
                style={{
                  fontSize: "20px",
                  fontWeight: "bold",
                  color: "#2c3e50",
                  margin: 0,
                  ...styles.heading,
                }}
              >
                Recent Appointments
              </h3>
            </div>
            
            {recentAppointments.length === 0 ? (
              <div style={{ textAlign: "center", padding: "40px", color: "#7f8c8d" }}>
                <FontAwesomeIcon icon={faCalendarAlt} style={{ fontSize: "48px", marginBottom: "15px" }} />
                <p>No recent appointments found</p>
              </div>
            ) : (
              <div style={{ maxHeight: "400px", overflowY: "auto" }}>
                {recentAppointments.map((appointment, index) => (
                  <div
                    key={index}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      padding: "15px",
                      borderRadius: "12px",
                      marginBottom: "10px",
                      background: index % 2 === 0 ? "#f8f9fa" : "transparent",
                      transition: "all 0.2s ease",
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = "#e9ecef";
                      e.currentTarget.style.transform = "translateX(5px)";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = index % 2 === 0 ? "#f8f9fa" : "transparent";
                      e.currentTarget.style.transform = "translateX(0)";
                    }}
                  >
                    <div
                      style={{
                        width: "45px",
                        height: "45px",
                        background: `linear-gradient(135deg, #${Math.floor(Math.random()*16777215).toString(16)}, #${Math.floor(Math.random()*16777215).toString(16)})`,
                        borderRadius: "50%",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        marginRight: "15px",
                        color: "white",
                        fontWeight: "bold",
                      }}
                    >
                      {appointment.patientName?.charAt(0) || "P"}
                    </div>
                    <div style={{ flex: 1 }}>
                      <h5
                        style={{
                          fontSize: "16px",
                          fontWeight: "600",
                          color: "#2c3e50",
                          margin: "0 0 5px 0",
                          ...styles.subheading,
                        }}
                      >
                        {appointment.patientName || "Patient"}
                      </h5>
                      <p style={{ fontSize: "13px", color: "#7f8c8d", margin: 0 }}>
                        {getFormattedAppointmentDateTime(appointment)}
                      </p>
                    </div>
                    <span
                      style={{
                        padding: "4px 12px",
                        borderRadius: "20px",
                        fontSize: "12px",
                        fontWeight: "600",
                        background:
                          appointment.status === "completed"
                            ? "#d4edda"
                            : appointment.status === "confirmed"
                            ? "#d1ecf1"
                            : "#f8d7da",
                        color:
                          appointment.status === "completed"
                            ? "#155724"
                            : appointment.status === "confirmed"
                            ? "#0c5460"
                            : "#721c24",
                      }}
                    >
                      {appointment.status || "Pending"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="col-lg-4">
          <div
            style={{
              background: "linear-gradient(135deg, #ffffff 0%, #fafbfc 100%)",
              borderRadius: "20px",
              padding: "25px",
              boxShadow: "0 12px 48px rgba(140, 24, 27, 0.08)",
              border: "1px solid rgba(255, 255, 255, 0.3)",
              backdropFilter: "blur(10px)",
            }}
          >
            <h3
              style={{
                fontSize: "20px",
                fontWeight: "bold",
                color: "#2c3e50",
                marginBottom: "20px",
                ...styles.heading,
              }}
            >
              Quick Actions
            </h3>
            
            <div style={{ display: "flex", flexDirection: "column", gap: "15px" }}>
              {[
                {
                  key: "appointments",
                  icon: faCalendarAlt,
                  title: "View Schedule",
                  color: "#e74c3c",
                },
                {
                  key: "patients",
                  icon: faUsers,
                  title: "Patient Records",
                  color: "#3498db",
                },
                {
                  key: "meetings",
                  icon: faVideo,
                  title: "Start Meeting",
                  color: "#2ecc71",
                },
                {
                  key: "notes",
                  icon: faHeart,
                  title: "Add Notes",
                  color: "#f39c12",
                },
              ].map((action, index) => (
                <button
                  key={index}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    padding: "15px",
                    background: "transparent",
                    border: `2px solid ${action.color}20`,
                    borderRadius: "12px",
                    cursor: "pointer",
                    transition: "all 0.3s ease",
                    width: "100%",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = `${action.color}10`;
                    e.currentTarget.style.borderColor = action.color;
                    e.currentTarget.style.transform = "translateY(-2px)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = "transparent";
                    e.currentTarget.style.borderColor = `${action.color}20`;
                    e.currentTarget.style.transform = "translateY(0)";
                  }}
                  onClick={() => handleQuickAction(action.key)}
                >
                  <div
                    style={{
                      width: "40px",
                      height: "40px",
                      background: `linear-gradient(135deg, ${action.color}, ${action.color}CC)`,
                      borderRadius: "10px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      marginRight: "15px",
                    }}
                  >
                    <FontAwesomeIcon icon={action.icon} style={{ color: "white", fontSize: "16px" }} />
                  </div>
                  <span
                    style={{
                      fontSize: "16px",
                      fontWeight: "600",
                      color: "#2c3e50",
                      ...styles.subheading,
                    }}
                  >
                    {action.title}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <style jsx>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};

export default Dashboard;
