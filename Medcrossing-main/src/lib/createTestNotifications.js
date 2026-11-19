
import { collection, addDoc, getDocs, query, where } from "firebase/firestore";
import { db } from "./firebase";

export const createNotificationsForExistingAppointments = async (patientEmail) => {
  try {
    
    // Get existing appointments for this patient
    const appointmentsRef = collection(db, "appointments");
    const appointmentsQuery = query(appointmentsRef, where("patientEmail", "==", patientEmail));
    const appointmentsSnapshot = await getDocs(appointmentsQuery);
    
    const notificationsRef = collection(db, "notifications");
    const createdNotifications = [];
    
    for (const appointmentDoc of appointmentsSnapshot.docs) {
      const appointmentData = appointmentDoc.data();
      const currentTimestamp = new Date().toISOString();
      
      // Create appointment notification
      const appointmentNotification = {
        patientEmail: patientEmail,
        type: "appointment_confirmed",
        title: "Appointment Confirmed! 🎉",
        message: `Your appointment with ${appointmentData.doctorName || "Dr. Smith"} has been successfully booked for ${appointmentData.appointmentDate || "TBD"} at ${appointmentData.appointmentTime || "TBD"}. Payment of $${appointmentData.amount ? (appointmentData.amount / 100).toFixed(2) : "50.00"} received.`,
        doctorName: appointmentData.doctorName || "Dr. Smith",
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
        patientEmail: patientEmail,
        type: "payment_confirmed",
        title: "Payment Successfully Processed 💳",
        message: `Payment of $${appointmentData.amount ? (appointmentData.amount / 100).toFixed(2) : "50.00"} has been successfully processed for your appointment with ${appointmentData.doctorName || "Dr. Smith"}. Transaction ID: ${appointmentData.transactionId || `retro_${Date.now()}`}`,
        doctorName: appointmentData.doctorName || "Dr. Smith",
        appointmentId: appointmentData.appointmentId || appointmentDoc.id,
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
    console.error("❌ Error creating notifications for existing appointments:", error);
    return { success: false, error: error.message };
  }
};

export const createSampleNotifications = async (patientEmail) => {
  try {
    
    const notificationsRef = collection(db, "notifications");
    const currentTimestamp = new Date().toISOString();
    
    const sampleNotifications = [
      {
        patientEmail: patientEmail,
        type: "appointment_confirmed",
        title: "Appointment Confirmed! 🎉",
        message: "Your appointment with Dr. Muhammad Saleem has been successfully booked for 2025-08-04 at 23:32. Payment of $50.00 received.",
        doctorName: "Dr. Muhammad Saleem",
        appointmentId: "apt_1754246002091_jldmh03p",
        appointmentDate: "2025-08-04T23:32",
        appointmentTime: "unknown",
        transactionId: "SKIVDaqByLokhXJ3IOcK",
        amount: 5000,
        read: false,
        createdAt: currentTimestamp,
        timestamp: currentTimestamp,
        updatedAt: currentTimestamp
      },
      {
        patientEmail: patientEmail,
        type: "payment_confirmed",
        title: "Payment Successfully Processed 💳",
        message: "Payment of $50.00 has been successfully processed for your appointment with Dr. Muhammad Saleem. Transaction ID: SKIVDaqByLokhXJ3IOcK",
        doctorName: "Dr. Muhammad Saleem",
        appointmentId: "apt_1754246002091_jldmh03p",
        transactionId: "SKIVDaqByLokhXJ3IOcK",
        amount: 5000,
        read: false,
        createdAt: currentTimestamp,
        timestamp: currentTimestamp,
        updatedAt: currentTimestamp
      },
      {
        patientEmail: patientEmail,
        type: "appointment_reminder",
        title: "Upcoming Appointment Reminder ⏰",
        message: "Don't forget your appointment with Dr. Muhammad Saleem tomorrow at 23:32. Please arrive 15 minutes early.",
        doctorName: "Dr. Muhammad Saleem",
        appointmentId: "apt_1754246002091_jldmh03p",
        read: false,
        createdAt: currentTimestamp,
        timestamp: currentTimestamp,
        updatedAt: currentTimestamp
      }
    ];
    
    const createdNotifications = [];
    
    for (const notification of sampleNotifications) {
      const notificationDoc = await addDoc(notificationsRef, notification);
      createdNotifications.push(notificationDoc.id);
    }
    
    return { success: true, created: createdNotifications.length };
    
  } catch (error) {
    console.error("❌ Error creating sample notifications:", error);
    return { success: false, error: error.message };
  }
};
