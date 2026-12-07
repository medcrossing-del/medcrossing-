/**
 * Email Handler Utility
 * 
 * This utility ensures that email failures do not break appointment creation.
 * It attempts to send emails but always returns success for appointment processing.
 * 
 * KEY PRINCIPLE: Payment success should ALWAYS result in appointment creation,
 * regardless of email sending status (SendGrid API issues, expired keys, etc.)
 */

// Safe email sending wrapper that never throws exceptions
export const safeEmailSender = async (emailFunction, emailData, emailType = "unknown") => {
  const result = {
    // Always successful for appointment creation flow
    appointmentProcessing: {
      success: true,
      message: "Appointment should be created regardless of email status"
    },
    // Actual email status
    emailStatus: {
      success: false,
      attempted: false,
      error: null,
      method: null,
      messageId: null,
      sentAt: null
    }
  };

  try {

    // Check if email function exists
    if (typeof emailFunction !== 'function') {
      console.error(`❌ [${emailType}] Email function is not valid`);
      result.emailStatus.error = "Email function is not valid";
      return result;
    }

    // Check if email data has required fields
    if (!emailData?.patientEmail && !emailData?.email && !emailData?.to) {
      console.error(`❌ [${emailType}] No recipient email provided`);
      result.emailStatus.error = "No recipient email provided";
      return result;
    }

    result.emailStatus.attempted = true;

    // Attempt to send email with timeout
    const emailPromise = emailFunction(emailData);
    const timeoutPromise = new Promise((_, reject) => 
      setTimeout(() => reject(new Error("Email timeout after 15 seconds")), 15000)
    );

    const emailResult = await Promise.race([emailPromise, timeoutPromise]);
    
    if (emailResult?.success) {
      result.emailStatus = {
        success: true,
        attempted: true,
        error: null,
        method: emailResult.method || "unknown",
        messageId: emailResult.messageId || `safe_${Date.now()}`,
        sentAt: emailResult.sentAt || new Date().toISOString()
      };
    } else {
      result.emailStatus = {
        success: false,
        attempted: true,
        error: emailResult?.error || "Unknown email service error",
        method: emailResult?.method || "unknown",
        messageId: null,
        sentAt: null
      };
      console.error(`❌ [${emailType}] Email failed:`, result.emailStatus.error);
    }

  } catch (error) {
    result.emailStatus = {
      success: false,
      attempted: true,
      error: error.message || "Email sending exception",
      method: "exception",
      messageId: null,
      sentAt: null
    };
    console.error(`❌ [${emailType}] Email exception:`, error.message);
    console.error(`❌ [${emailType}] Error stack:`, error.stack);
  }

  // Log final result

  return result;
};

// Send appointment confirmation emails safely
export const safeAppointmentEmailSender = async (appointmentData) => {
  
  const results = {
    appointmentProcessing: {
      success: true, // ALWAYS TRUE - appointment should be created
      message: "Appointment creation approved regardless of email status"
    },
    emails: {
      patient: { success: false, attempted: false, error: null },
      doctor: { success: false, attempted: false, error: null },
      payment: { success: false, attempted: false, error: null }
    },
    summary: {
      totalAttempted: 0,
      totalSuccess: 0,
      overallEmailSuccess: false,
      hasPartialSuccess: false
    }
  };

  try {
    // Import email services
    const { 
      sendAppointmentConfirmationToPatient,
      sendAppointmentConfirmationToDoctor,
      sendPaymentConfirmationEmail 
    } = await import('./sendgridService');

    // Send patient confirmation email
    const patientResult = await safeEmailSender(
      sendAppointmentConfirmationToPatient,
      appointmentData,
      "PATIENT_APPOINTMENT"
    );
    results.emails.patient = patientResult.emailStatus;
    results.summary.totalAttempted++;
    if (patientResult.emailStatus.success) results.summary.totalSuccess++;

    // Send doctor notification email (if doctor email available)
    if (appointmentData.doctorEmail && appointmentData.doctorEmail !== "doctor@example.com") {
      const doctorResult = await safeEmailSender(
        sendAppointmentConfirmationToDoctor,
        appointmentData,
        "DOCTOR_NOTIFICATION"
      );
      results.emails.doctor = doctorResult.emailStatus;
      results.summary.totalAttempted++;
      if (doctorResult.emailStatus.success) results.summary.totalSuccess++;
    } else {
      results.emails.doctor.error = "No valid doctor email address";
    }

    // Send payment confirmation email
    const paymentData = {
      patientEmail: appointmentData.patientEmail,
      patientName: appointmentData.patientName,
      amount: appointmentData.amount,
      currency: appointmentData.currency,
      consultationFee: appointmentData.consultationFee,
      isVipAppointment: appointmentData.isVipAppointment,
      transactionId: appointmentData.transactionId,
      doctorName: appointmentData.doctorName,
      appointmentDate: appointmentData.appointmentDate,
      appointmentTime: appointmentData.appointmentTime,
      paymentMethod: appointmentData.paymentMethod || "Credit Card"
    };

    const paymentResult = await safeEmailSender(
      sendPaymentConfirmationEmail,
      paymentData,
      "PAYMENT_CONFIRMATION"
    );
    results.emails.payment = paymentResult.emailStatus;
    results.summary.totalAttempted++;
    if (paymentResult.emailStatus.success) results.summary.totalSuccess++;

    // Calculate summary
    results.summary.overallEmailSuccess = results.summary.totalSuccess > 0;
    results.summary.hasPartialSuccess = results.summary.totalSuccess > 0 && results.summary.totalSuccess < results.summary.totalAttempted;


  } catch (error) {
    console.error("❌ Error in safe appointment email sender:", error);
    // Even if there's an exception, appointment should still be created
    results.appointmentProcessing.message += " - Exception occurred but appointment creation continues";
  }

  return results;
};

// Send payment confirmation email safely (for transaction success)
export const safePaymentEmailSender = async (paymentData) => {
  
  const result = {
    appointmentProcessing: {
      success: true, // ALWAYS TRUE
      message: "Transaction processing approved regardless of email status"
    },
    emailStatus: {
      success: false,
      attempted: false,
      error: null,
      method: null,
      messageId: null,
      sentAt: null
    }
  };

  try {
    const { sendPaymentConfirmationEmail } = await import('./sendgridService');
    
    const emailResult = await safeEmailSender(
      sendPaymentConfirmationEmail,
      paymentData,
      "PAYMENT_SUCCESS"
    );

    result.emailStatus = emailResult.emailStatus;


  } catch (error) {
    console.error("❌ Error in safe payment email sender:", error);
    result.emailStatus.error = error.message;
  }

  return result;
};

// VIP appointment email sender (safe version)
export const safeVipEmailSender = async (vipData) => {
  
  const results = {
    appointmentProcessing: {
      success: true, // ALWAYS TRUE for VIP appointments
      message: "VIP appointment processing approved regardless of email status"
    },
    emails: {
      patient: { success: false, attempted: false, error: null },
      admin: { success: false, attempted: false, error: null }
    },
    summary: {
      totalAttempted: 0,
      totalSuccess: 0,
      overallEmailSuccess: false
    }
  };

  try {
    const { 
      sendVipAppointmentConfirmationToPatientSendGrid,
      sendVipAppointmentNotificationToAdminSendGrid 
    } = await import('./sendgridService');

    // Send VIP patient confirmation
    const patientResult = await safeEmailSender(
      sendVipAppointmentConfirmationToPatientSendGrid,
      vipData,
      "VIP_PATIENT_CONFIRMATION"
    );
    results.emails.patient = patientResult.emailStatus;
    results.summary.totalAttempted++;
    if (patientResult.emailStatus.success) results.summary.totalSuccess++;

    // Send VIP admin notification
    const adminResult = await safeEmailSender(
      sendVipAppointmentNotificationToAdminSendGrid,
      vipData,
      "VIP_ADMIN_NOTIFICATION"
    );
    results.emails.admin = adminResult.emailStatus;
    results.summary.totalAttempted++;
    if (adminResult.emailStatus.success) results.summary.totalSuccess++;

    results.summary.overallEmailSuccess = results.summary.totalSuccess > 0;


  } catch (error) {
    console.error("❌ Error in safe VIP email sender:", error);
  }

  return results;
};

export default {
  safeEmailSender,
  safeAppointmentEmailSender,
  safePaymentEmailSender,
  safeVipEmailSender
};