
"use client";
import React, { createContext, useContext, useState, useEffect } from 'react';

const NotificationContext = createContext();

export const useNotifications = () => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotifications must be used within a NotificationProvider');
  }
  return context;
};

export const NotificationProvider = ({ children }) => {
  const [notifications, setNotifications] = useState([]);
  const [activeNotifications, setActiveNotifications] = useState([]);

  // Load notifications from localStorage on mount
  useEffect(() => {
    const savedNotifications = localStorage.getItem('medcrossing_notifications');
    if (savedNotifications) {
      try {
        const parsed = JSON.parse(savedNotifications);
        setNotifications(parsed);
      } catch (error) {
        console.error('Error parsing saved notifications:', error);
      }
    }
  }, []);

  // Save notifications to localStorage whenever they change
  useEffect(() => {
    localStorage.setItem('medcrossing_notifications', JSON.stringify(notifications));
  }, [notifications]);

  const addNotification = (notification) => {
    const newNotification = {
      id: Date.now().toString(),
      timestamp: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      read: false,
      ...notification
    };
    setNotifications(prev => [newNotification, ...prev]);
  };

  // Show professional popup notification
  const showNotification = (options) => {
    const notificationId = Date.now().toString();
    const notification = {
      id: notificationId,
      type: 'success', // success, error, warning, info
      title: '',
      message: '',
      duration: 5000,
      position: 'top-right',
      ...options
    };

    setActiveNotifications(prev => [...prev, notification]);

    // Auto remove after duration
    if (notification.duration > 0) {
      setTimeout(() => {
        removeActiveNotification(notificationId);
      }, notification.duration + 500); // Add buffer for animation
    }

    return notificationId;
  };

  // Convenience methods for different notification types
  const showSuccess = (title, message, options = {}) => {
    return showNotification({
      type: 'success',
      title,
      message,
      ...options
    });
  };

  const showError = (title, message, options = {}) => {
    return showNotification({
      type: 'error',
      title,
      message,
      duration: 8000, // Errors stay longer by default
      ...options
    });
  };

  const showWarning = (title, message, options = {}) => {
    return showNotification({
      type: 'warning',
      title,
      message,
      duration: 6000,
      ...options
    });
  };

  const showInfo = (title, message, options = {}) => {
    return showNotification({
      type: 'info',
      title,
      message,
      ...options
    });
  };

  const removeActiveNotification = (id) => {
    setActiveNotifications(prev => prev.filter(notif => notif.id !== id));
  };

  const removeNotification = (id) => {
    setNotifications(prev => prev.filter(notif => notif.id !== id));
  };

  const markAsRead = (id) => {
    setNotifications(prev => 
      prev.map(notif => 
        notif.id === id ? { ...notif, read: true } : notif
      )
    );
  };

  const clearAllNotifications = () => {
    setNotifications([]);
  };

  const clearAllActiveNotifications = () => {
    setActiveNotifications([]);
  };

  const getUnreadCount = () => {
    return notifications.filter(notif => !notif.read).length;
  };

  return (
    <NotificationContext.Provider value={{
      // Stored notifications (for dashboard/history)
      notifications,
      addNotification,
      removeNotification,
      markAsRead,
      clearAllNotifications,
      getUnreadCount,
      
      // Active popup notifications
      activeNotifications,
      showNotification,
      showSuccess,
      showError,
      showWarning,
      showInfo,
      removeActiveNotification,
      clearAllActiveNotifications
    }}>
      {children}
    </NotificationContext.Provider>
  );
};
