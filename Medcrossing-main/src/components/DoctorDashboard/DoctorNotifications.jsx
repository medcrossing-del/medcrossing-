"use client";
import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faClock,
  faStethoscope,
  faCalendarAlt,
  faUser,
  faUserMd,
  faCheckCircle,
  faTrash
} from '@fortawesome/free-solid-svg-icons';
import { getNotificationsByDoctor, markDoctorNotificationAsRead, deleteDoctorNotification } from '../../lib/doctorNotifications';
import { getConsultationRequestsByDoctor, updateConsultationRequestStatus } from '../../lib/doctorConsultationRequests';

const DoctorNotifications = ({ userData, styles }) => {
  const [notifications, setNotifications] = useState([]);
  const [consultationRequests, setConsultationRequests] = useState([]);
  const [requestsLoading, setRequestsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('notifications'); // 'notifications' or 'requests'
  const [filter, setFilter] = useState('all'); // all, unread, read
  const [isMobile, setIsMobile] = useState(false);
  const [loading, setLoading] = useState(true);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Check if mobile
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };

    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Load real notifications from Firebase with auto-refresh
  useEffect(() => {
    const fetchDoctorNotifications = async () => {
      try {
        if (typeof window === "undefined" || !userData) {
          setLoading(false);
          return;
        }

        const doctorId = userData.uid || userData.id;

        const notificationsResult = await getNotificationsByDoctor(doctorId);

        if (notificationsResult.success) {
          // Filter out payment notifications, only show appointment notifications
          const appointmentNotifications = notificationsResult.notifications.filter(
            notification => notification.type === "new_appointment" || notification.type === "appointment_reminder"
          );
          setNotifications(appointmentNotifications);
        } else {
          console.error("Failed to fetch doctor notifications:", notificationsResult.error);
          setNotifications([]);
        }
      } catch (error) {
        console.error("Error in fetchDoctorNotifications:", error);
        setNotifications([]);
      }

      setLoading(false);
    };

    if (mounted && userData) {
      fetchDoctorNotifications();
      const refreshInterval = setInterval(fetchDoctorNotifications, 30000);
      return () => clearInterval(refreshInterval);
    } else {
      setLoading(false);
    }
  }, [mounted, userData]);

  // Fetch consultation requests
  useEffect(() => {
    const fetchConsultationRequests = async () => {
      try {
        if (typeof window === "undefined" || !userData) {
          setRequestsLoading(false);
          return;
        }

        const doctorId = userData.uid || userData.id;

        const requestsResult = await getConsultationRequestsByDoctor(doctorId);

        if (requestsResult.success) {
          setConsultationRequests(requestsResult.requests);
        } else {
          console.error("Failed to fetch consultation requests:", requestsResult.error);
          setConsultationRequests([]);
        }
      } catch (error) {
        console.error("Error in fetchConsultationRequests:", error);
        setConsultationRequests([]);
      }
      setRequestsLoading(false);
    };

    if (mounted && userData) {
      fetchConsultationRequests();
      const refreshInterval = setInterval(fetchConsultationRequests, 60000); // Refresh every minute
      return () => clearInterval(refreshInterval);
    } else {
      setRequestsLoading(false);
    }
  }, [mounted, userData]);

  const formatTimeAgo = (timestamp) => {
    const now = new Date();
    const time = new Date(timestamp);
    const diffInSeconds = Math.floor((now - time) / 1000);

    if (diffInSeconds < 60) return "Just now";
    if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}m ago`;
    if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)}h ago`;
    return `${Math.floor(diffInSeconds / 86400)}d ago`;
  };

  const getNotificationIcon = (type) => {
    switch (type) {
      case 'appointment_reminder':
      case 'new_appointment':
        return '/images/notificationBell.svg';
      case 'appointment_cancelled':
      case 'patient_message':
        return '/images/bluenotificationBell.svg';
      default:
        return '/images/notificationBell.svg';
    }
  };

  const getNotificationBgColor = (type) => {
    switch (type) {
      case 'appointment_reminder':
      case 'new_appointment':
        return '#e8f5e9';
      case 'appointment_cancelled':
      case 'patient_message':
        return '#e3f2fd';
      default:
        return '#e8f5e9';
    }
  };

  const filteredNotifications = notifications.filter(notification => {
    if (filter === 'unread') return !notification.read;
    if (filter === 'read') return notification.read;
    return true;
  });

  const handleMarkAsRead = async (notificationId) => {
    try {
      const result = await markDoctorNotificationAsRead(notificationId);
      if (result.success) {
        setNotifications(prev =>
          prev.map(notification =>
            notification.id === notificationId
              ? { ...notification, read: true }
              : notification
          )
        );
      }
    } catch (error) {
      console.error("Error marking notification as read:", error);
    }
  };

  const handleDeleteNotification = async (notificationId) => {
    try {
      const result = await deleteDoctorNotification(notificationId);
      if (result.success) {
        setNotifications(prev =>
          prev.filter(notification => notification.id !== notificationId)
        );
      }
    } catch (error) {
      console.error("Error deleting notification:", error);
    }
  };

  const handleClearAll = () => {
    setNotifications([]);
  };

  const unreadCount = notifications.filter(n => !n.read).length;

  const handleRequestAction = async (requestId, action) => {
    try {
      const result = await updateConsultationRequestStatus(requestId, action);
      if (result.success) {
        // Update the state to reflect the change
        setConsultationRequests(prevRequests =>
          prevRequests.map(request =>
            request.id === requestId ? { ...request, status: action } : request
          )
        );
        // Optionally, show a success message
        alert(`Request ${action} successfully!`);
      } else {
        alert(`Failed to ${action} request: ${result.error}`);
      }
    } catch (error) {
      console.error(`Error ${action} consultation request:`, error);
      alert(`An error occurred while trying to ${action} the request.`);
    }
  };

  if (!mounted || loading) {
    return (
      <>
        <style jsx>{`
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `}</style>
        <div style={{
          backgroundColor: "#ffffff",
          borderRadius: "12px",
          padding: isMobile ? "15px" : "25px",
          boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
          minHeight: isMobile ? "400px" : "500px",
          width: "100%",
          maxWidth: "100%",
          overflow: "hidden"
        }}>
          <div style={{
            textAlign: "center",
            padding: isMobile ? "30px 15px" : "40px 20px",
            color: "#666"
          }}>
            <div style={{
              width: isMobile ? "20px" : "24px",
              height: isMobile ? "20px" : "24px",
              border: "2px solid #f3f3f3",
              borderTop: "2px solid #8C181B",
              borderRadius: "50%",
              animation: "spin 1s linear infinite",
              margin: "0 auto 15px"
            }}></div>
            <p style={{
              margin: 0,
              fontSize: isMobile ? "13px" : "14px",
              ...styles.subheading
            }}>
              Loading notifications...
            </p>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <style jsx>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
      <div style={{
        backgroundColor: "#ffffff",
        borderRadius: "12px",
        padding: isMobile ? "15px" : "25px",
        boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
        minHeight: isMobile ? "400px" : "500px",
        width: "100%",
        maxWidth: "100%",
        overflow: "hidden"
      }}>
        {/* Header */}
        <div style={{
          display: "flex",
          flexDirection: isMobile ? "column" : "row",
          justifyContent: "space-between",
          alignItems: isMobile ? "flex-start" : "center",
          marginBottom: "20px",
          gap: isMobile ? "10px" : "0"
        }}>
          <h3 style={{
            fontSize: isMobile ? "18px" : "20px",
            fontWeight: "600",
            color: "#333",
            margin: 0,
            ...styles.bold
          }}>
            Dashboard
          </h3>
          <div style={{
            display: "flex",
            gap: isMobile ? "8px" : "10px",
            alignItems: "center",
            flexWrap: "wrap"
          }}>
            <span style={{
              fontSize: isMobile ? "11px" : "12px",
              color: "#666",
              ...styles.subheading
            }}>
              {unreadCount} unread
            </span>

            {notifications.length > 0 && (
              <button
                onClick={handleClearAll}
                style={{
                  background: "none",
                  border: "none",
                  color: "#8C181B",
                  fontSize: isMobile ? "11px" : "12px",
                  cursor: "pointer",
                  ...styles.subheading
                }}
              >
                Clear All
              </button>
            )}
          </div>
        </div>

        {/* Tab Navigation */}
        <div style={{
          display: "flex",
          gap: isMobile ? "6px" : "10px",
          marginBottom: "20px",
          borderBottom: "1px solid #f0f0f0",
          paddingBottom: "10px",
          flexWrap: "wrap",
          overflowX: isMobile ? "auto" : "visible"
        }}>
          {[
            { key: 'notifications', label: 'Notifications' },
            { key: 'requests', label: `Consultation Requests (${consultationRequests.length})` }
          ].map(tab => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              style={{
                background: activeTab === tab.key ? '#8C181B' : 'transparent',
                color: activeTab === tab.key ? '#fff' : '#666',
                border: activeTab === tab.key ? 'none' : '1px solid #ddd',
                borderRadius: "4px",
                padding: isMobile ? "5px 8px" : "6px 12px",
                fontSize: isMobile ? "10px" : "12px",
                cursor: "pointer",
                whiteSpace: "nowrap",
                minWidth: isMobile ? "auto" : "unset",
                ...styles.subheading
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Notifications Tab Content */}
        {activeTab === 'notifications' && (
          <>
            {/* Filter Tabs for Notifications */}
            <div style={{
              display: "flex",
              gap: isMobile ? "6px" : "10px",
              marginBottom: "15px",
              borderBottom: "1px solid #f0f0f0",
              paddingBottom: "10px",
              flexWrap: "wrap",
              overflowX: isMobile ? "auto" : "visible"
            }}>
              {[
                { key: 'all', label: 'All' },
                { key: 'unread', label: 'Unread' },
                { key: 'read', label: 'Read' }
              ].map(tab => (
                <button
                  key={tab.key}
                  onClick={() => setFilter(tab.key)}
                  style={{
                    background: filter === tab.key ? '#8C181B' : 'transparent',
                    color: filter === tab.key ? '#fff' : '#666',
                    border: filter === tab.key ? 'none' : '1px solid #ddd',
                    borderRadius: "4px",
                    padding: isMobile ? "5px 8px" : "6px 12px",
                    fontSize: isMobile ? "10px" : "12px",
                    cursor: "pointer",
                    whiteSpace: "nowrap",
                    minWidth: isMobile ? "auto" : "unset",
                    ...styles.subheading
                  }}
                >
                  {tab.label} {tab.key === "unread" && unreadCount > 0 && `(${unreadCount})`}
                </button>
              ))}
            </div>

            {/* Notifications List */}
            {filteredNotifications.length === 0 ? (
              <div style={{
                textAlign: "center",
                padding: isMobile ? "30px 15px" : "40px 20px",
                color: "#666"
              }}>
                <Image
                  src="/images/notificationBell.svg"
                  alt="No notifications"
                  width={isMobile ? 40 : 48}
                  height={isMobile ? 40 : 48}
                  style={{ opacity: 0.3, marginBottom: "15px" }}
                />
                <p style={{
                  margin: 0,
                  fontSize: isMobile ? "13px" : "14px",
                  ...styles.subheading
                }}>
                  {filter === 'unread' ? 'No unread notifications' :
                   filter === 'read' ? 'No read notifications' :
                   'No notifications yet'}
                </p>
                <small style={{
                  display: "block",
                  marginTop: "10px",
                  color: "#999",
                  fontSize: isMobile ? "11px" : "12px",
                  ...styles.subheading
                }}>
                  New appointment notifications will appear here
                </small>
              </div>
            ) : (
              <div style={{
                maxHeight: isMobile ? "350px" : "400px",
                overflowY: "auto",
                paddingRight: isMobile ? "0" : "5px"
              }}>
                {filteredNotifications.map((notification, index) => (
                  <div
                    key={notification.id}
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      padding: isMobile ? "12px" : "15px",
                      marginBottom: "10px",
                      background: notification.read ? "#f9f9f9" : "#fff",
                      borderRadius: "8px",
                      border: notification.read ? "1px solid #f0f0f0" : "1px solid #e3f2fd",
                      cursor: "pointer",
                      transition: "all 0.2s ease",
                      position: "relative",
                      width: "100%",
                      boxSizing: "border-box"
                    }}
                  >
                    {/* Notification Icon */}
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        borderRadius: "8px",
                        marginRight: isMobile ? "10px" : "12px",
                        width: isMobile ? "35px" : "40px",
                        height: isMobile ? "35px" : "40px",
                        flexShrink: 0,
                        background: getNotificationBgColor(notification.type)
                      }}
                    >
                      <Image
                        src={getNotificationIcon(notification.type)}
                        alt="Notification"
                        width={isMobile ? 16 : 20}
                        height={isMobile ? 16 : 20}
                      />
                    </div>

                    {/* Notification Content */}
                    <div style={{
                      flex: 1,
                      minWidth: 0,
                      width: "100%"
                    }}>
                      <div style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "flex-start",
                        marginBottom: "4px",
                        width: "100%"
                      }}>
                        <h5 style={{
                          fontSize: isMobile ? "13px" : "14px",
                          fontWeight: notification.read ? "400" : "600",
                          color: notification.read ? "#666" : "#333",
                          margin: 0,
                          lineHeight: "1.3",
                          wordBreak: "break-word",
                          flex: 1,
                          marginRight: "8px",
                          ...(notification.read ? styles.subheading : styles.bold)
                        }}>
                          {notification.type === "appointment_reminder" ? "Upcoming Appointment Reminder" : "New Appointment Scheduled"}
                        </h5>
                        {!notification.read && (
                          <div style={{
                            width: isMobile ? "6px" : "8px",
                            height: isMobile ? "6px" : "8px",
                            background: "#8C181B",
                            borderRadius: "50%",
                            flexShrink: 0
                          }}></div>
                        )}
                      </div>

                      {notification.patientName && (
                        <p style={{
                          fontSize: isMobile ? "11px" : "12px",
                          color: "#666",
                          margin: "0 0 4px 0",
                          lineHeight: "1.4",
                          wordBreak: "break-word",
                          ...styles.subheading
                        }}>
                          Patient: {notification.patientName}
                        </p>
                      )}

                      {(notification.appointmentDate || notification.appointmentTime) && (
                        <p style={{
                          fontSize: isMobile ? "10px" : "11px",
                          color: "#888",
                          margin: "0 0 4px 0",
                          wordBreak: "break-word",
                          ...styles.subheading
                        }}>
                          {notification.appointmentDate} {notification.appointmentTime && `at ${notification.appointmentTime}`}
                        </p>
                      )}

                      <div style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginTop: "8px",
                        flexWrap: "wrap",
                        gap: "8px"
                      }}>
                        <small style={{
                          fontSize: isMobile ? "9px" : "10px",
                          color: "#999",
                          ...styles.subheading
                        }}>
                          {formatTimeAgo(notification.createdAt)}
                        </small>

                        {/* Action buttons */}
                        <div style={{ display: "flex", gap: "6px" }}>
                          {!notification.read && (
                            <button
                              onClick={() => handleMarkAsRead(notification.id)}
                              style={{
                                padding: "4px 8px",
                                backgroundColor: "#28a745",
                                color: "white",
                                border: "none",
                                borderRadius: "4px",
                                fontSize: isMobile ? "9px" : "10px",
                                fontWeight: "500",
                                cursor: "pointer",
                                display: "flex",
                                alignItems: "center",
                                gap: "3px",
                                transition: "background-color 0.2s ease"
                              }}
                            >
                              <FontAwesomeIcon icon={faCheckCircle} style={{ fontSize: "8px" }} />
                              {!isMobile && "Read"}
                            </button>
                          )}
                          <button
                            onClick={() => handleDeleteNotification(notification.id)}
                            style={{
                              padding: "4px 8px",
                              backgroundColor: "#dc3545",
                              color: "white",
                              border: "none",
                              borderRadius: "4px",
                              fontSize: isMobile ? "9px" : "10px",
                              fontWeight: "500",
                              cursor: "pointer",
                              display: "flex",
                              alignItems: "center",
                              gap: "3px",
                              transition: "background-color 0.2s ease"
                            }}
                          >
                            <FontAwesomeIcon icon={faTrash} style={{ fontSize: "8px" }} />
                            {!isMobile && "Delete"}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* Consultation Requests Tab Content */}
        {activeTab === 'requests' && (
          <>
            {requestsLoading ? (
              <div style={{
                textAlign: "center",
                padding: isMobile ? "30px 15px" : "40px 20px",
                color: "#666"
              }}>
                <div style={{
                  width: isMobile ? "20px" : "24px",
                  height: isMobile ? "20px" : "24px",
                  border: "2px solid #f3f3f3",
                  borderTop: "2px solid #8C181B",
                  borderRadius: "50%",
                  animation: "spin 1s linear infinite",
                  margin: "0 auto 15px"
                }}></div>
                <p style={{
                  margin: 0,
                  fontSize: isMobile ? "13px" : "14px",
                  ...styles.subheading
                }}>
                  Loading consultation requests...
                </p>
              </div>
            ) : consultationRequests.length === 0 ? (
              <div style={{
                textAlign: "center",
                padding: isMobile ? "30px 15px" : "40px 20px",
                color: "#666"
              }}>
                <div style={{ fontSize: "48px", marginBottom: "15px" }}>📋</div>
                <p style={{
                  margin: 0,
                  fontSize: isMobile ? "13px" : "14px",
                  ...styles.subheading
                }}>
                  No VIP consultation requests yet
                </p>
                <small style={{
                  display: "block",
                  marginTop: "10px",
                  color: "#999",
                  fontSize: isMobile ? "11px" : "12px",
                  ...styles.subheading
                }}>
                  VIP consultation requests from patients will appear here
                </small>
              </div>
            ) : (
              <div style={{
                maxHeight: isMobile ? "350px" : "400px",
                overflowY: "auto",
                paddingRight: isMobile ? "0" : "5px"
              }}>
                {consultationRequests.map((request) => (
                  <div
                    key={request.id}
                    style={{
                      padding: isMobile ? "15px" : "20px",
                      marginBottom: "15px",
                      background: "#fff",
                      borderRadius: "12px",
                      border: `2px solid ${
                        request.status === 'pending' ? '#ffc107' :
                        request.status === 'approved' ? '#28a745' :
                        request.status === 'denied' ? '#dc3545' : '#dee2e6'
                      }`,
                      boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
                      position: "relative",
                      width: "100%",
                      boxSizing: "border-box"
                    }}
                  >
                    {/* Request Status Badge */}
                    <div
                      style={{
                        position: "absolute",
                        top: "15px",
                        right: "15px",
                        padding: "4px 12px",
                        borderRadius: "20px",
                        fontSize: "11px",
                        fontWeight: "bold",
                        backgroundColor:
                          request.status === 'pending' ? '#fff3cd' :
                          request.status === 'approved' ? '#d4edda' :
                          request.status === 'denied' ? '#f8d7da' : '#e9ecef',
                        color:
                          request.status === 'pending' ? '#856404' :
                          request.status === 'approved' ? '#155724' :
                          request.status === 'denied' ? '#721c24' : '#495057',
                      }}
                    >
                      {request.status === 'pending' ? '⏳ Pending' :
                       request.status === 'approved' ? '✅ Approved' :
                       request.status === 'denied' ? '❌ Denied' : 'Unknown'}
                    </div>

                    {/* Patient Info */}
                    <div style={{ marginBottom: "15px", paddingRight: "80px" }}>
                      <h5 style={{
                        fontSize: isMobile ? "16px" : "18px",
                        fontWeight: "600",
                        color: "#333",
                        margin: "0 0 8px 0",
                        ...styles.bold
                      }}>
                        🌟 VIP Consultation Request
                      </h5>
                      <div style={{ marginBottom: "8px" }}>
                        <strong style={{ fontSize: "14px", color: "#8C181B" }}>Patient:</strong>
                        <span style={{ fontSize: "14px", color: "#333", marginLeft: "8px" }}>
                          {request.patientName}
                        </span>
                      </div>
                      <div style={{ marginBottom: "8px" }}>
                        <strong style={{ fontSize: "13px", color: "#666" }}>Email:</strong>
                        <span style={{ fontSize: "13px", color: "#666", marginLeft: "8px" }}>
                          {request.email}
                        </span>
                      </div>
                      <div style={{ marginBottom: "8px" }}>
                        <strong style={{ fontSize: "13px", color: "#666" }}>Phone:</strong>
                        <span style={{ fontSize: "13px", color: "#666", marginLeft: "8px" }}>
                          {request.phone}
                        </span>
                      </div>
                      <div style={{ marginBottom: "8px" }}>
                        <strong style={{ fontSize: "13px", color: "#666" }}>Symptoms:</strong>
                        <span style={{ fontSize: "13px", color: "#666", marginLeft: "8px" }}>
                          {request.symptoms}
                        </span>
                      </div>
                      {request.consultationFee && (
                        <div style={{ marginBottom: "8px" }}>
                          <strong style={{ fontSize: "13px", color: "#666" }}>Fee:</strong>
                          <span style={{ fontSize: "13px", color: "#8C181B", marginLeft: "8px", fontWeight: "600" }}>
                            {request.isVipRequest ? `$${request.consultationFee}` : `Rs. ${Number(request.consultationFee).toLocaleString()}`}
                          </span>
                        </div>
                      )}
                      <div>
                        <small style={{ fontSize: "11px", color: "#999" }}>
                          {formatTimeAgo(request.createdAt)}
                        </small>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    {request.status === 'pending' && (
                      <div style={{
                        display: "flex",
                        gap: "10px",
                        justifyContent: "flex-end",
                        marginTop: "15px"
                      }}>
                        <button
                          onClick={() => handleRequestAction(request.id, 'denied')}
                          style={{
                            padding: "8px 16px",
                            backgroundColor: "#dc3545",
                            color: "white",
                            border: "none",
                            borderRadius: "6px",
                            fontSize: "12px",
                            fontWeight: "500",
                            cursor: "pointer",
                            transition: "background-color 0.2s ease"
                          }}
                          onMouseOver={(e) => e.target.style.backgroundColor = "#c82333"}
                          onMouseOut={(e) => e.target.style.backgroundColor = "#dc3545"}
                        >
                          ❌ Deny
                        </button>
                        <button
                          onClick={() => handleRequestAction(request.id, 'approved')}
                          style={{
                            padding: "8px 16px",
                            backgroundColor: "#28a745",
                            color: "white",
                            border: "none",
                            borderRadius: "6px",
                            fontSize: "12px",
                            fontWeight: "500",
                            cursor: "pointer",
                            transition: "background-color 0.2s ease"
                          }}
                          onMouseOver={(e) => e.target.style.backgroundColor = "#218838"}
                          onMouseOut={(e) => e.target.style.backgroundColor = "#28a745"}
                        >
                          ✅ Accept
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
};

export default DoctorNotifications;