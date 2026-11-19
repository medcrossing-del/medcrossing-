
// Doctor notification management utility functions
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

// Get notifications by doctor ID
export const getNotificationsByDoctor = async (doctorId) => {
  try {
    
    const notificationsRef = collection(db, "doctorNotifications");
    
    // Use simple query to avoid index requirement
    const q = query(
      notificationsRef, 
      where("doctorId", "==", doctorId)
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
    console.error("❌ Error fetching doctor notifications:", error);
    
    // Fallback: fetch all and filter client-side if query fails
    try {
      
      const notificationsRef = collection(db, "doctorNotifications");
      const allDocsSnapshot = await getDocs(notificationsRef);
      const notifications = [];
      
      allDocsSnapshot.forEach((doc) => {
        const data = doc.data();
        if (data.doctorId === doctorId) {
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

// Create a new doctor notification
export const createDoctorNotification = async (notificationData) => {
  try {
    const notificationsRef = collection(db, "doctorNotifications");
    const docRef = await addDoc(notificationsRef, {
      ...notificationData,
      createdAt: new Date().toISOString(),
      read: false
    });

    return { success: true, id: docRef.id };
  } catch (error) {
    console.error("❌ Error creating doctor notification:", error);
    return { success: false, error: error.message };
  }
};

// Mark doctor notification as read
export const markDoctorNotificationAsRead = async (notificationId) => {
  try {
    const notificationRef = doc(db, "doctorNotifications", notificationId);
    await updateDoc(notificationRef, {
      read: true,
      readAt: new Date().toISOString()
    });

    return { success: true };
  } catch (error) {
    console.error("❌ Error marking doctor notification as read:", error);
    return { success: false, error: error.message };
  }
};

// Delete doctor notification
export const deleteDoctorNotification = async (notificationId) => {
  try {
    const notificationRef = doc(db, "doctorNotifications", notificationId);
    await deleteDoc(notificationRef);

    return { success: true };
  } catch (error) {
    console.error("❌ Error deleting doctor notification:", error);
    return { success: false, error: error.message };
  }
};

// Create appointment notifications for doctor
export const createDoctorAppointmentNotifications = async (appointmentData) => {
  try {

    const currentTimestamp = new Date().toISOString();
    const notifications = [];

    // New appointment booked notification
    const appointmentNotification = {
      doctorId: appointmentData.doctorId,
      type: "new_appointment",
      title: "New Appointment Booked! 📅",
      message: `${appointmentData.patientName} has booked an appointment with you for ${appointmentData.appointmentDate} at ${appointmentData.appointmentTime}. Payment of $${(appointmentData.amount / 100).toFixed(2)} received.`,
      patientName: appointmentData.patientName,
      patientEmail: appointmentData.patientEmail,
      appointmentId: appointmentData.appointmentId,
      appointmentDate: appointmentData.appointmentDate,
      appointmentTime: appointmentData.appointmentTime,
      transactionId: appointmentData.transactionId,
      amount: appointmentData.amount,
      read: false,
      createdAt: currentTimestamp,
      timestamp: currentTimestamp,
      updatedAt: currentTimestamp
    };

    // Payment received notification
    const paymentNotification = {
      doctorId: appointmentData.doctorId,
      type: "payment_received",
      title: "Payment Received 💰",
      message: `Payment of $${(appointmentData.amount / 100).toFixed(2)} has been received from ${appointmentData.patientName} for appointment on ${appointmentData.appointmentDate} at ${appointmentData.appointmentTime}.`,
      patientName: appointmentData.patientName,
      patientEmail: appointmentData.patientEmail,
      appointmentId: appointmentData.appointmentId,
      appointmentDate: appointmentData.appointmentDate,
      appointmentTime: appointmentData.appointmentTime,
      transactionId: appointmentData.transactionId,
      amount: appointmentData.amount,
      read: false,
      createdAt: currentTimestamp,
      timestamp: currentTimestamp,
      updatedAt: currentTimestamp
    };

    // Create both notifications
    const appointmentResult = await createDoctorNotification(appointmentNotification);
    if (appointmentResult.success) {
      notifications.push(appointmentResult.id);
    } else {
      console.error("❌ Failed to create appointment notification:", appointmentResult.error);
    }

    const paymentResult = await createDoctorNotification(paymentNotification);
    if (paymentResult.success) {
      notifications.push(paymentResult.id);
    } else {
      console.error("❌ Failed to create payment notification:", paymentResult.error);
    }

    return {
      success: true,
      created: notifications.length,
      notifications: notifications
    };

  } catch (error) {
    console.error("❌ Error creating doctor appointment notifications:", error);
    return {
      success: false,
      error: error.message
    };
  }
};

// Create appointment reminder notification for doctor
export const createDoctorAppointmentReminder = async (appointmentData, reminderTime = "1 hour") => {
  try {
    const currentTimestamp = new Date().toISOString();

    const reminderNotification = {
      doctorId: appointmentData.doctorId,
      type: "appointment_reminder",
      title: "Upcoming Appointment Reminder ⏰",
      message: `You have an appointment with ${appointmentData.patientName} scheduled for ${appointmentData.appointmentDate} at ${appointmentData.appointmentTime}. Please be ready 10 minutes early.`,
      patientName: appointmentData.patientName,
      patientEmail: appointmentData.patientEmail,
      appointmentId: appointmentData.appointmentId,
      appointmentDate: appointmentData.appointmentDate,
      appointmentTime: appointmentData.appointmentTime,
      read: false,
      createdAt: currentTimestamp,
      timestamp: currentTimestamp,
      updatedAt: currentTimestamp
    };

    const result = await createDoctorNotification(reminderNotification);

    if (result.success) {
    } else {
      console.error("❌ Failed to create doctor appointment reminder:", result.error);
    }

    return result;

  } catch (error) {
    console.error("❌ Error creating doctor appointment reminder:", error);
    return {
      success: false,
      error: error.message
    };
  }
};



// Create notifications for existing appointments (for doctors who already have appointments)
export const createNotificationsForExistingDoctorAppointments = async (doctorId) => {
  try {
    
    // Get existing appointments for this doctor
    const appointmentsRef = collection(db, "appointments");
    const appointmentsQuery = query(appointmentsRef, where("doctorId", "==", doctorId));
    const appointmentsSnapshot = await getDocs(appointmentsQuery);
    
    const notificationsRef = collection(db, "doctorNotifications");
    const createdNotifications = [];
    
    for (const appointmentDoc of appointmentsSnapshot.docs) {
      const appointmentData = appointmentDoc.data();
      const currentTimestamp = new Date().toISOString();
      
      // Create appointment notification
      const appointmentNotification = {
        doctorId: doctorId,
        type: "new_appointment",
        title: "Appointment Confirmed! 🎉",
        message: `${appointmentData.patientName || "Patient"} has booked an appointment with you for ${appointmentData.appointmentDate || "TBD"} at ${appointmentData.appointmentTime || "TBD"}. Payment of $${appointmentData.amount ? (appointmentData.amount / 100).toFixed(2) : "50.00"} received.`,
        patientName: appointmentData.patientName || "Patient",
        patientEmail: appointmentData.patientEmail || "patient@email.com",
        appointmentId: appointmentData.appointmentId || appointmentDoc.id,
        appointmentDate: appointmentData.appointmentDate || "2024-01-15",
        appointmentTime: appointmentData.appointmentTime || "10:00 AM",
        transactionId: appointmentData.transactionId || `retro_${Date.now()}`,
        amount: appointmentData.amount || 5000,
        read: false,
        createdAt: currentTimestamp,
        timestamp: currentTimestamp,
        updatedAt: currentTimestamp
      };
      
      const appointmentNotificationDoc = await addDoc(notificationsRef, appointmentNotification);
      createdNotifications.push(appointmentNotificationDoc.id);
      
      // Create payment notification
      const paymentNotification = {
        doctorId: doctorId,
        type: "payment_received",
        title: "Payment Received 💳",
        message: `Payment of $${appointmentData.amount ? (appointmentData.amount / 100).toFixed(2) : "50.00"} has been received from ${appointmentData.patientName || "Patient"} for appointment on ${appointmentData.appointmentDate || "2024-01-15"} at ${appointmentData.appointmentTime || "10:00 AM"}.`,
        patientName: appointmentData.patientName || "Patient",
        patientEmail: appointmentData.patientEmail || "patient@email.com",
        appointmentId: appointmentData.appointmentId || appointmentDoc.id,
        appointmentDate: appointmentData.appointmentDate || "2024-01-15",
        appointmentTime: appointmentData.appointmentTime || "10:00 AM",
        transactionId: appointmentData.transactionId || `retro_${Date.now()}`,
        amount: appointmentData.amount || 5000,
        read: false,
        createdAt: currentTimestamp,
        timestamp: currentTimestamp,
        updatedAt: currentTimestamp
      };
      
      const paymentNotificationDoc = await addDoc(notificationsRef, paymentNotification);
      createdNotifications.push(paymentNotificationDoc.id);
    }
    
    return { success: true, created: createdNotifications.length };
    
  } catch (error) {
    console.error("❌ Error creating notifications for existing doctor appointments:", error);
    return { success: false, error: error.message };
  }
};
