// Appointment notification management
import { createNotification } from './notifications';

const formatPaymentAmount = (amount, currency = "USD") => {
  const numericAmount = Number(amount || 0);
  const normalizedCurrency = String(currency || "USD").toUpperCase();

  try {
    if (normalizedCurrency === "PKR") {
      return new Intl.NumberFormat("en-PK", {
        style: "currency",
        currency: "PKR",
        maximumFractionDigits: 0,
      }).format(numericAmount);
    }

    const majorAmount = Number.isInteger(numericAmount) ? numericAmount / 100 : numericAmount;
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: normalizedCurrency,
    }).format(majorAmount);
  } catch (_error) {
    return `${normalizedCurrency} ${numericAmount}`;
  }
};

export const createAppointmentNotifications = async (appointmentData) => {
  try {

    const currentTimestamp = new Date().toISOString();

    // Create appointment confirmation notification
    const appointmentNotification = {
      patientEmail: appointmentData.patientEmail,
      type: "appointment_confirmed",
      title: "Appointment Confirmed! 🎉",
      message: `Your appointment with ${appointmentData.doctorName} has been successfully booked for ${appointmentData.appointmentDate} at ${appointmentData.appointmentTime}. Payment of ${formatPaymentAmount(appointmentData.amount, appointmentData.currency)} received.`,
      doctorName: appointmentData.doctorName,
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

    const appointmentResult = await createNotification(appointmentNotification);

    // Create payment confirmation notification
    const paymentNotification = {
      patientEmail: appointmentData.patientEmail,
      type: "payment_confirmed",
      title: "Payment Successfully Processed 💳",
      message: `Payment of ${formatPaymentAmount(appointmentData.amount, appointmentData.currency)} has been successfully processed for your appointment with ${appointmentData.doctorName}. Transaction ID: ${appointmentData.transactionId}`,
      doctorName: appointmentData.doctorName,
      appointmentId: appointmentData.appointmentId,
      transactionId: appointmentData.transactionId,
      amount: appointmentData.amount,
      read: false,
      createdAt: currentTimestamp,
      timestamp: currentTimestamp,
      updatedAt: currentTimestamp
    };

    const paymentResult = await createNotification(paymentNotification);

    return {
      success: true,
      appointmentNotification: appointmentResult,
      paymentNotification: paymentResult
    };

  } catch (error) {
    console.error("❌ Error creating appointment notifications:", error);
    return {
      success: false,
      error: error.message
    };
  }
};

// Create notifications when appointment is confirmed after payment
export const createAppointmentConfirmationNotifications = async (appointmentData) => {
  try {

    const currentTimestamp = new Date().toISOString();
    const notifications = [];

    // Appointment confirmation notification
    const appointmentNotification = {
      patientEmail: appointmentData.patientEmail,
      type: "appointment_confirmed",
      title: "Appointment Confirmed! 🎉",
      message: `Your appointment with ${appointmentData.doctorName} has been successfully booked for ${appointmentData.appointmentDate} at ${appointmentData.appointmentTime}. Payment of ${formatPaymentAmount(appointmentData.amount, appointmentData.currency)} received.`,
      doctorName: appointmentData.doctorName,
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

    // Payment confirmation notification
    const paymentNotification = {
      patientEmail: appointmentData.patientEmail,
      type: "payment_confirmed", 
      title: "Payment Successfully Processed 💳",
      message: `Payment of ${formatPaymentAmount(appointmentData.amount, appointmentData.currency)} has been successfully processed for your appointment with ${appointmentData.doctorName}. Transaction ID: ${appointmentData.transactionId}`,
      doctorName: appointmentData.doctorName,
      appointmentId: appointmentData.appointmentId,
      transactionId: appointmentData.transactionId,
      amount: appointmentData.amount,
      read: false,
      createdAt: currentTimestamp,
      timestamp: currentTimestamp,
      updatedAt: currentTimestamp
    };

    // Create both notifications
    const appointmentResult = await createNotification(appointmentNotification);
    if (appointmentResult.success) {
      notifications.push(appointmentResult.id);
    } else {
      console.error("❌ Failed to create appointment notification:", appointmentResult.error);
    }

    const paymentResult = await createNotification(paymentNotification);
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
    console.error("❌ Error creating appointment confirmation notifications:", error);
    return {
      success: false,
      error: error.message
    };
  }
};

// Create reminder notification for upcoming appointments
export const createAppointmentReminder = async (appointmentData, reminderTime = "24 hours") => {
  try {
    const currentTimestamp = new Date().toISOString();

    const reminderNotification = {
      patientEmail: appointmentData.patientEmail,
      type: "appointment_reminder",
      title: "Upcoming Appointment Reminder ⏰",
      message: `Don't forget your appointment with ${appointmentData.doctorName} scheduled for ${appointmentData.appointmentDate} at ${appointmentData.appointmentTime}. Please arrive 15 minutes early.`,
      doctorName: appointmentData.doctorName,
      appointmentId: appointmentData.appointmentId,
      appointmentDate: appointmentData.appointmentDate,
      appointmentTime: appointmentData.appointmentTime,
      read: false,
      createdAt: currentTimestamp,
      timestamp: currentTimestamp,
      updatedAt: currentTimestamp
    };

    const result = await createNotification(reminderNotification);

    if (result.success) {
    } else {
      console.error("❌ Failed to create appointment reminder:", result.error);
    }

    return result;

  } catch (error) {
    console.error("❌ Error creating appointment reminder:", error);
    return {
      success: false,
      error: error.message
    };
  }
};

// Create one combined notification for successful payment + booking.
export const createCombinedAppointmentNotification = async (appointmentData) => {
  try {
    const currentTimestamp = new Date().toISOString();

    const combinedNotification = {
      patientEmail: appointmentData.patientEmail,
      type: "appointment_confirmed",
      title: "Appointment Confirmed! 🎉",
      message: `Your appointment with ${appointmentData.doctorName} is confirmed for ${appointmentData.appointmentDate} at ${appointmentData.appointmentTime}. Payment of ${formatPaymentAmount(appointmentData.amount, appointmentData.currency)} received. Transaction ID: ${appointmentData.transactionId}`,
      doctorName: appointmentData.doctorName,
      appointmentId: appointmentData.appointmentId,
      appointmentDate: appointmentData.appointmentDate,
      appointmentTime: appointmentData.appointmentTime,
      transactionId: appointmentData.transactionId,
      amount: appointmentData.amount,
      currency: appointmentData.currency,
      read: false,
      createdAt: currentTimestamp,
      timestamp: currentTimestamp,
      updatedAt: currentTimestamp,
    };

    const result = await createNotification(combinedNotification);
    return {
      success: !!result.success,
      created: result.success ? 1 : 0,
      notifications: result.success ? [result.id] : [],
      error: result.success ? null : result.error,
    };
  } catch (error) {
    console.error("❌ Error creating combined appointment notification:", error);
    return {
      success: false,
      created: 0,
      notifications: [],
      error: error.message,
    };
  }
};