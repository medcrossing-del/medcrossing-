
// Notification management utility functions
import {
  collection,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  query,
  where,
  orderBy,
  limit
} from "firebase/firestore";
import { db } from "./firebase";

// Get notifications by patient email
export const getNotificationsByPatient = async (patientEmail) => {
  try {
    
    const notificationsRef = collection(db, "notifications");
    
    // Use simple query to avoid index requirement
    const q = query(
      notificationsRef, 
      where("patientEmail", "==", patientEmail)
    );
    
    const querySnapshot = await getDocs(q);
    const notifications = [];
    
    querySnapshot.forEach((doc) => {
      const notificationData = doc.data();
      notifications.push({
        id: doc.id,
        ...notificationData,
        // Ensure both timestamp and createdAt are available
        timestamp: notificationData.timestamp || notificationData.createdAt,
        createdAt: notificationData.createdAt || notificationData.timestamp
      });
    });

    // Sort by createdAt/timestamp on the client side (newest first)
    notifications.sort((a, b) => {
      const dateA = new Date(a.createdAt || a.timestamp);
      const dateB = new Date(b.createdAt || b.timestamp);
      return dateB - dateA;
    });

    return { success: true, notifications };
  } catch (error) {
    console.error("❌ Error fetching patient notifications:", error);
    
    // Fallback: fetch all and filter client-side if query fails
    try {
      
      const notificationsRef = collection(db, "notifications");
      const allDocsSnapshot = await getDocs(notificationsRef);
      const notifications = [];
      
      allDocsSnapshot.forEach((doc) => {
        const data = doc.data();
        if (data.patientEmail === patientEmail) {
          notifications.push({
            id: doc.id,
            ...data,
            timestamp: data.timestamp || data.createdAt,
            createdAt: data.createdAt || data.timestamp
          });
        }
      });

      notifications.sort((a, b) => {
        const dateA = new Date(a.createdAt || a.timestamp);
        const dateB = new Date(b.createdAt || b.timestamp);
        return dateB - dateA;
      });

      return { success: true, notifications };
    } catch (fallbackError) {
      console.error("❌ Fallback query also failed:", fallbackError);
      return { success: false, error: fallbackError.message, notifications: [] };
    }
  }
};

// Create a new notification
export const createNotification = async (notificationData) => {
  try {
    const notificationsRef = collection(db, "notifications");
    const docRef = await addDoc(notificationsRef, {
      ...notificationData,
      createdAt: new Date().toISOString(),
      read: false
    });

    return { success: true, id: docRef.id };
  } catch (error) {
    console.error("Error creating notification:", error);
    return { success: false, error: error.message };
  }
};

// Mark notification as read
export const markNotificationAsRead = async (notificationId) => {
  try {
    const notificationRef = doc(db, "notifications", notificationId);
    await updateDoc(notificationRef, {
      read: true,
      readAt: new Date().toISOString()
    });

    return { success: true };
  } catch (error) {
    console.error("Error marking notification as read:", error);
    return { success: false, error: error.message };
  }
};

// Delete notification
export const deleteNotification = async (notificationId) => {
  try {
    const notificationRef = doc(db, "notifications", notificationId);
    await deleteDoc(notificationRef);

    return { success: true };
  } catch (error) {
    console.error("Error deleting notification:", error);
    return { success: false, error: error.message };
  }
};

// Create appointment reminder notification
export const createAppointmentReminder = async (appointmentData) => {
  try {
    const notificationData = {
      patientEmail: appointmentData.patientEmail,
      type: "appointment_reminder",
      title: "Upcoming Appointment",
      message: `Your appointment with ${appointmentData.doctorName} is scheduled for ${appointmentData.appointmentDate} at ${appointmentData.appointmentTime}`,
      doctorName: appointmentData.doctorName,
      appointmentId: appointmentData.appointmentId,
      read: false
    };

    return await createNotification(notificationData);
  } catch (error) {
    console.error("Error creating appointment reminder:", error);
    return { success: false, error: error.message };
  }
};

// Create medicine reminder notification
export const createMedicineReminder = async (patientEmail, medicineData) => {
  try {
    const notificationData = {
      patientEmail: patientEmail,
      type: "medicine_reminder",
      title: "Medicine Reminder",
      message: `Time to take your ${medicineData.medicineName}`,
      read: false
    };

    return await createNotification(notificationData);
  } catch (error) {
    console.error("Error creating medicine reminder:", error);
    return { success: false, error: error.message };
  }
};

// Create test notification (for development purposes)
export const createTestNotification = async (patientEmail) => {
  try {
    const currentTimestamp = new Date().toISOString();
    const testNotifications = [
      {
        patientEmail: patientEmail,
        type: "appointment_confirmed",
        title: "Test Appointment Confirmed! 🎉",
        message: `This is a test notification. Your appointment with Dr. Smith has been confirmed for tomorrow at 10:00 AM.`,
        doctorName: "Dr. Smith",
        appointmentId: `test_apt_${Date.now()}`,
        appointmentDate: "2024-01-15",
        appointmentTime: "10:00 AM",
        transactionId: `test_txn_${Date.now()}`,
        amount: 5000,
        read: false,
        createdAt: currentTimestamp,
        timestamp: currentTimestamp
      },
      {
        patientEmail: patientEmail,
        type: "payment_confirmed",
        title: "Test Payment Processed 💳",
        message: `Test payment of $50.00 has been successfully processed.`,
        transactionId: `test_pay_${Date.now()}`,
        amount: 5000,
        read: false,
        createdAt: currentTimestamp,
        timestamp: currentTimestamp
      }
    ];

    const results = [];
    for (const notification of testNotifications) {
      const result = await createNotification(notification);
      results.push(result);
    }

    return { success: true, results };
  } catch (error) {
    console.error("Error creating test notifications:", error);
    return { success: false, error: error.message };
  }
};
