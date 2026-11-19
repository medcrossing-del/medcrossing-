
"use client";
import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import { getAppointmentsByPatient } from '../../lib/appointments';

const PatientAppointmentNotifications = ({ styles }) => {
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadAppointments = async () => {
      try {
        setLoading(true);
        
        // Get user email from localStorage
        const userData = localStorage.getItem('userData');
        if (!userData) {
          setLoading(false);
          return;
        }

        const user = JSON.parse(userData);
        const userEmail = user.email;
        
        if (!userEmail) {
          setLoading(false);
          return;
        }

        
        const result = await getAppointmentsByPatient(userEmail);
        
        if (result.success) {
          setAppointments(result.appointments);
        } else {
          console.error('❌ Failed to load appointments:', result.error);
          setAppointments([]);
        }
      } catch (error) {
        console.error('❌ Error loading appointments:', error);
        setAppointments([]);
      } finally {
        setLoading(false);
      }
    };

    loadAppointments();
  }, []);

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const formatTime = (timeString) => {
    if (!timeString || timeString === 'unknown') return 'Time TBD';
    if (timeString.includes('T')) {
      const date = new Date(timeString);
      return date.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit'
      });
    }
    return timeString;
  };

  const getStatusColor = (status) => {
    switch (status?.toLowerCase()) {
      case 'confirmed':
        return '#28a745';
      case 'pending':
        return '#ffc107';
      case 'cancelled':
        return '#dc3545';
      default:
        return '#6c757d';
    }
  };

  const getStatusText = (status) => {
    return status ? status.charAt(0).toUpperCase() + status.slice(1) : 'Pending';
  };

  return (
    <div style={{
      backgroundColor: "#ffffff",
      borderRadius: "12px",
      padding: "25px",
      boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
      minHeight: "400px",
      marginTop: "20px"
    }}>
      {/* Header */}
      <div style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: "20px"
      }}>
        <h3 style={{
          fontSize: "20px",
          fontWeight: "600",
          color: "#333",
          margin: 0,
          ...styles.bold
        }}>
          My Appointments
        </h3>
        <span style={{ 
          fontSize: "12px", 
          color: "#666",
          ...styles.subheading 
        }}>
          {appointments.length} total
        </span>
      </div>

      {/* Loading State */}
      {loading ? (
        <div style={{
          textAlign: "center",
          padding: "40px 20px",
          color: "#666"
        }}>
          <p style={{
            margin: 0,
            fontSize: "14px",
            ...styles.subheading
          }}>
            Loading appointments...
          </p>
        </div>
      ) : 
      
      /* Appointments List */
      appointments.length === 0 ? (
        <div style={{
          textAlign: "center",
          padding: "40px 20px",
          color: "#666"
        }}>
          <Image
            src="/images/appointment.svg"
            alt="No appointments"
            width={48}
            height={48}
            style={{ opacity: 0.3, marginBottom: "15px" }}
          />
          <p style={{
            margin: 0,
            fontSize: "14px",
            ...styles.subheading
          }}>
            No appointments found
          </p>
          <small style={{
            display: "block",
            marginTop: "10px",
            color: "#999",
            ...styles.subheading
          }}>
            Book your first appointment with a doctor
          </small>
        </div>
      ) : (
        <div>
          {appointments.map((appointment, index) => (
            <div
              key={appointment.id}
              style={{
                display: "flex",
                alignItems: "flex-start",
                padding: "15px",
                marginBottom: "10px",
                background: "#f8f9fa",
                borderRadius: "8px",
                border: "1px solid #e9ecef",
                transition: "all 0.2s ease"
              }}
            >
              {/* Doctor Avatar */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  borderRadius: "50%",
                  marginRight: "12px",
                  width: "40px",
                  height: "40px",
                  flexShrink: 0,
                  background: "#e3f2fd",
                  overflow: "hidden"
                }}
              >
                <Image
                  src="/images/doctor.svg"
                  alt="Doctor"
                  width={24}
                  height={24}
                />
              </div>

              {/* Appointment Content */}
              <div style={{ flex: 1 }}>
                <div style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  marginBottom: "4px"
                }}>
                  <h5 style={{
                    fontSize: "14px",
                    fontWeight: "600",
                    color: "#333",
                    margin: 0,
                    ...styles.bold
                  }}>
                    {appointment.doctorName || 'Dr. Unknown'}
                  </h5>
                  <span style={{
                    fontSize: "10px",
                    color: "white",
                    background: getStatusColor(appointment.status),
                    padding: "2px 6px",
                    borderRadius: "10px",
                    ...styles.subheading
                  }}>
                    {getStatusText(appointment.status)}
                  </span>
                </div>

                <p style={{
                  fontSize: "12px",
                  color: "#666",
                  margin: "0 0 4px 0",
                  ...styles.subheading
                }}>
                  {appointment.specialty || 'General Consultation'}
                </p>

                <div style={{
                  display: "flex",
                  gap: "15px",
                  alignItems: "center",
                  marginBottom: "4px"
                }}>
                  <small style={{
                    fontSize: "11px",
                    color: "#888",
                    ...styles.subheading
                  }}>
                    📅 {formatDate(appointment.appointmentDate)}
                  </small>
                  <small style={{
                    fontSize: "11px",
                    color: "#888",
                    ...styles.subheading
                  }}>
                    🕐 {formatTime(appointment.appointmentTime)}
                  </small>
                </div>

                {appointment.amount && (
                  <small style={{
                    fontSize: "11px",
                    color: "#28a745",
                    fontWeight: "600",
                    ...styles.subheading
                  }}>
                    ${(appointment.amount / 100).toFixed(2)} paid
                  </small>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default PatientAppointmentNotifications;
