"use client";
import { useNotifications } from "../contexts/NotificationContext";

export const useNotification = () => {
  const { showSuccess, showError, showWarning, showInfo } = useNotifications();

  // Professional medical notification messages
  const notify = {
    success: (title = "Operation Successful", message = "Your request has been completed successfully.", options = {}) => {
      return showSuccess(title, message, options);
    },

    error: (title = "System Error", message = "We encountered an issue. Please try again or contact support.", options = {}) => {
      return showError(title, message, options);
    },

    warning: (title = "Important Notice", message = "Please review the information and try again.", options = {}) => {
      return showWarning(title, message, options);
    },

    info: (title = "Information", message = "Here's some important information for you.", options = {}) => {
      return showInfo(title, message, options);
    },

    // Medical-specific use cases for your app
    loginSuccess: (userName = "") => {
      return showSuccess(
        "Login Successful",
        "Welcome back! You have successfully logged in.",
        { duration: 1000 }
      );
    },

    patientLoginSuccess: (userName = "") => {
      return showSuccess(
        "Login Successful",
        "Welcome back! You have successfully logged in.",
        { duration: 1000 }
      );
    },

    loginError: (message = "Invalid credentials. Please verify your email and password.") => {
      return showError(
        "Authentication Failed",
        message,
        { duration: 5000 }
      );
    },

    appointmentBooked: (doctorName = "", date = "", time = "") => {
      const appointmentDetails = doctorName && date
        ? ` with ${doctorName} on ${date}${time ? ` at ${time}` : ""}`
        : "";
      return showSuccess(
        "Appointment Confirmed",
        `Your medical consultation${appointmentDetails} has been successfully scheduled. You will receive a confirmation email shortly.`,
        { duration: 5000 }
      );
    },

    appointmentError: () => {
      return showError(
        "Booking Failed",
        "We were unable to schedule your appointment. Please check your selection and try again, or contact our support team.",
        { duration: 8000 }
      );
    },

    appointmentCancelled: (doctorName = "", date = "") => {
      return showInfo(
        "Appointment Cancelled",
        `Your appointment${doctorName ? ` with ${doctorName}` : ""}${date ? ` scheduled for ${date}` : ""} has been successfully cancelled.`,
        { duration: 6000 }
      );
    },

    paymentSuccess: (amount = "") => {
      return showSuccess(
        "Payment Processed",
        `Your payment${amount ? ` of ${amount}` : ""} has been successfully processed. Your receipt has been sent to your email.`,
        { duration: 6000 }
      );
    },

    paymentError: () => {
      return showError(
        "Payment Failed",
        "Your payment could not be processed. Please verify your payment details and try again, or use a different payment method.",
        { duration: 9000 }
      );
    },

    profileUpdated: () => {
      return showSuccess(
        "Profile Updated",
        "Your medical profile information has been successfully updated and saved securely.",
        { duration: 5000 }
      );
    },

    passwordChanged: () => {
      return showSuccess(
        "Security Updated",
        "Your password has been successfully changed. Your account security has been enhanced.",
        { duration: 5000 }
      );
    },

    emailSent: (type = "notification") => {
      const emailTypes = {
        notification: "Please check your email for important updates.",
        verification: "Please check your email and click the verification link to complete the process.",
        appointment: "Appointment details and instructions have been sent to your email.",
        prescription: "Your prescription details have been sent to your registered email address."
      };
      return showInfo(
        "Email Sent",
        emailTypes[type] || emailTypes.notification,
        { duration: 6000 }
      );
    },

    dataLoading: () => {
      return showInfo(
        "Loading Medical Data",
        "Please wait while we securely retrieve your information.",
        { duration: 3000 }
      );
    },

    networkError: () => {
      return showError(
        "Connection Error",
        "Please check your internet connection and try again. If the problem persists, contact support.",
        { duration: 7000 }
      );
    },

    prescriptionAdded: (medication = "") => {
      return showSuccess(
        "Prescription Added",
        `${medication ? `${medication} has been` : "Prescription has been"} successfully added to your medical records.`,
        { duration: 6000 }
      );
    },

    medicalRecordUpdated: () => {
      return showSuccess(
        "Medical Record Updated",
        "Your medical history has been successfully updated and saved securely.",
        { duration: 5000 }
      );
    },

    appointmentReminder: (doctorName = "", time = "") => {
      return showWarning(
        "Upcoming Appointment",
        `Reminder: You have an appointment${doctorName ? ` with ${doctorName}` : ""}${time ? ` at ${time}` : " coming up"}. Please be prepared.`,
        { duration: 8000 }
      );
    },

    emergencyContact: () => {
      return showError(
        "Emergency Assistance",
        "For immediate medical emergencies, please call emergency services or visit the nearest hospital.",
        { duration: 10000 }
      );
    },

    sessionExpiring: () => {
      return showWarning(
        "Session Expiring",
        "Your session will expire soon. Please save your work and refresh the page if needed.",
        { duration: 7000 }
      );
    }
  };

  return notify;
};

export default useNotification;