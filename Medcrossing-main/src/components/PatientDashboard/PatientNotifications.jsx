"use client";
import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import { useNotifications } from '../../contexts/NotificationContext';
import { getNotificationsByPatient, markNotificationAsRead, deleteNotification } from '../../lib/notifications';

const PatientNotifications = ({ styles }) => {
  const { notifications: localNotifications, markAsRead, removeNotification, clearAllNotifications, addNotification } = useNotifications();
  const [filter, setFilter] = useState('all'); // all, unread, appointments, reminders
  const [firebaseNotifications, setFirebaseNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [allNotifications, setAllNotifications] = useState([]);
  const [isMobile, setIsMobile] = useState(false);

  // Check if mobile
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };
    
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Load Firebase notifications on component mount
  useEffect(() => {
    const loadFirebaseNotifications = async () => {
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

        
        const result = await getNotificationsByPatient(userEmail);
        
        if (result.success) {
          setFirebaseNotifications(result.notifications);
          
          // Add Firebase notifications to local context if they don't exist
          result.notifications.forEach(notification => {
            const exists = localNotifications.find(local => 
              local.transactionId === notification.transactionId || 
              local.appointmentId === notification.appointmentId
            );
            
            if (!exists) {
              addNotification({
                ...notification,
                id: notification.id
              });
            }
          });
        } else {
          console.error('❌ Failed to load Firebase notifications:', result.error);
          setFirebaseNotifications([]);
        }
      } catch (error) {
        console.error('❌ Error loading Firebase notifications:', error);
        setFirebaseNotifications([]);
      } finally {
        setLoading(false);
      }
    };

    loadFirebaseNotifications();
  }, []);

  // Combine Firebase and local notifications
  useEffect(() => {
    const combined = [...firebaseNotifications, ...localNotifications];
    
    // Remove duplicates based on appointmentId or transactionId
    const unique = combined.filter((notification, index, arr) => {
      return arr.findIndex(n => 
        (n.appointmentId && n.appointmentId === notification.appointmentId) ||
        (n.transactionId && n.transactionId === notification.transactionId) ||
        n.id === notification.id
      ) === index;
    });
    
    // Sort by timestamp (newest first)
    unique.sort((a, b) => {
      const dateA = new Date(a.createdAt || a.timestamp);
      const dateB = new Date(b.createdAt || b.timestamp);
      return dateB - dateA;
    });
    
    setAllNotifications(unique);
  }, [firebaseNotifications, localNotifications]);

  const formatTimeAgo = (timestamp) => {
    const now = new Date();
    const notificationTime = new Date(timestamp);
    const diffInMinutes = Math.floor((now - notificationTime) / (1000 * 60));

    if (diffInMinutes < 1) return 'Just now';
    if (diffInMinutes < 60) return `${diffInMinutes}m ago`;

    const diffInHours = Math.floor(diffInMinutes / 60);
    if (diffInHours < 24) return `${diffInHours}h ago`;

    const diffInDays = Math.floor(diffInHours / 24);
    if (diffInDays === 1) return 'Yesterday';
    if (diffInDays < 7) return `${diffInDays}d ago`;

    return notificationTime.toLocaleDateString();
  };

  const getNotificationIcon = (type) => {
    switch (type) {
      case 'appointment_confirmed':
      case 'appointment_reminder':
        return '/images/notificationBell.svg';
      case 'medicine_reminder':
        return '/images/bluenotificationBell.svg';
      case 'lab_results':
        return '/images/bluenotificationBell.svg';
      case 'prescription_ready':
        return '/images/bluenotificationBell.svg';
      default:
        return '/images/notificationBell.svg';
    }
  };

  const getNotificationBgColor = (type) => {
    switch (type) {
      case 'appointment_confirmed':
      case 'appointment_reminder':
        return '#e8f5e9';
      case 'medicine_reminder':
      case 'lab_results':
      case 'prescription_ready':
        return '#e3f2fd';
      default:
        return '#e8f5e9';
    }
  };

  const filteredNotifications = allNotifications.filter(notification => {
    if (filter === 'unread') return !notification.read;
    if (filter === 'appointments') return notification.type?.includes('appointment');
    if (filter === 'reminders') return notification.type?.includes('reminder');
    return true;
  });

  const handleNotificationClick = async (notification) => {
    if (!notification.read) {
      try {
        // Mark as read in local context first
        markAsRead(notification.id);
        
        // If it's a Firebase notification, also mark as read in Firebase
        if (firebaseNotifications.find(n => n.id === notification.id)) {
          const result = await markNotificationAsRead(notification.id);
          if (result.success) {
            // Update the firebaseNotifications state
            setFirebaseNotifications(prev => 
              prev.map(n => n.id === notification.id ? { ...n, read: true } : n)
            );
          } else {
            console.error('❌ Error marking Firebase notification as read:', result.error);
          }
        }
      } catch (error) {
        console.error('❌ Error marking notification as read:', error);
      }
    }
  };

  const handleClearAll = async () => {
    try {
      // Clear local notifications
      clearAllNotifications();
      
      // Clear Firebase notifications
      setFirebaseNotifications([]);
      
      // Optionally delete from Firebase (if you want permanent deletion)
      // for (const notification of firebaseNotifications) {
      //   await deleteNotification(notification.id);
      // }
      
    } catch (error) {
      console.error('❌ Error clearing notifications:', error);
    }
  };

  return (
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
          Notifications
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
            {allNotifications.filter(n => !n.read).length} unread
          </span>
          
          {allNotifications.length > 0 && (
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

      {/* Filter Tabs */}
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
          { key: 'appointments', label: 'Appointments' },
          { key: 'reminders', label: 'Reminders' }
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
            {tab.label}
          </button>
        ))}
      </div>

      {/* Loading State */}
      {loading ? (
        <div style={{
          textAlign: "center",
          padding: isMobile ? "30px 15px" : "40px 20px",
          color: "#666"
        }}>
          <p style={{
            margin: 0,
            fontSize: isMobile ? "13px" : "14px",
            ...styles.subheading
          }}>
            Loading notifications...
          </p>
        </div>
      ) : 
      
      /* Notifications List */
      filteredNotifications.length === 0 ? (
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
             filter === 'appointments' ? 'No appointment notifications' :
             filter === 'reminders' ? 'No reminder notifications' :
             'No notifications yet'}
          </p>
          <small style={{
            display: "block",
            marginTop: "10px",
            color: "#999",
            fontSize: isMobile ? "11px" : "12px",
            ...styles.subheading
          }}>
            Book an appointment to receive notifications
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
                onClick={() => handleNotificationClick(notification)}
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
                      {notification.title}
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

                  <p style={{
                    fontSize: isMobile ? "11px" : "12px",
                    color: "#666",
                    margin: "0 0 4px 0",
                    lineHeight: "1.4",
                    wordBreak: "break-word",
                    ...styles.subheading
                  }}>
                    {isMobile && notification.message.length > 80 
                      ? `${notification.message.substring(0, 80)}...` 
                      : notification.message}
                  </p>

                  {notification.doctorName && (
                    <p style={{
                      fontSize: isMobile ? "10px" : "11px",
                      color: "#888",
                      margin: "0 0 4px 0",
                      wordBreak: "break-word",
                      ...styles.subheading
                    }}>
                      {notification.doctorName}
                    </p>
                  )}

                  <small style={{
                    fontSize: isMobile ? "9px" : "10px",
                    color: "#999",
                    ...styles.subheading
                  }}>
                    {formatTimeAgo(notification.timestamp || notification.createdAt)}
                  </small>
                </div>
              </div>
            ))}
          </div>
        )}
    </div>
  );
};

export default PatientNotifications;