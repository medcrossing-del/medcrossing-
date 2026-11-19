// Import the working Google Service Account module with error handling
let sendGmailEmail;
try {
  const gmailModule = await import("./googleServiceAccount.js");
  sendGmailEmail = gmailModule.sendGmailEmail;
} catch (importError) {
  console.error("❌ Failed to import Gmail service:", importError);
  // Create a fallback function that actually indicates failure
  sendGmailEmail = async ({ from, to, subject, htmlBody }) => {
    console.error("❌ Gmail service unavailable - email cannot be sent");
    return {
      success: false,
      error: "Gmail service unavailable",
      messageId: null,
      method: "service_unavailable",
      sentAt: new Date().toISOString(),
      note: "Email service failed to load"
    };
  };
}

// Import actual SendGrid functions
import { 
  sendVipAppointmentConfirmationToPatientSendGrid, 
  sendVipAppointmentNotificationToAdminSendGrid 
} from './sendgridService.js';


// Send VIP appointment request notification to patient using SendGrid
export const sendVipAppointmentRequestConfirmation = async (
  patientData,
  doctorData,
) => {
  try {

    // Enhanced validation with better error messages
    if (!patientData || !patientData.email || !patientData.patientName) {
      console.error("❌ Missing patient data:", { patientData });
      throw new Error(
        "Missing required patient data for email: email and patientName are required"
      );
    }

    if (!doctorData || !doctorData.fullName) {
      console.error("❌ Missing doctor data:", { doctorData });
      throw new Error(
        "Missing required doctor data for email: fullName is required",
      );
    }

    if (!sendVipAppointmentConfirmationToPatientSendGrid) {
      console.error("❌ SendGrid service not available");
      throw new Error("SendGrid service not initialized");
    }


    // Use SendGrid to send patient confirmation
    const patientEmailData = {
      patientEmail: patientData.email,
      patientName: patientData.patientName,
      doctorName: doctorData.fullName,
      specialty: doctorData.specialityDisplay || 'Specialist',
      phone: patientData.phone || 'Not provided',
      symptoms: patientData.symptoms || 'Not provided',
      requestDate: new Date().toLocaleDateString()
    };

    const emailResult = await sendVipAppointmentConfirmationToPatientSendGrid(patientEmailData);


    return emailResult;
  } catch (error) {
    console.error(
      "Error sending VIP appointment confirmation to patient:",
      error,
    );
    return { success: false, error: error.message };
  }
};

// Send VIP appointment request notification to admin using SendGrid
export const sendVipAppointmentRequestToAdmin = async (
  patientData,
  doctorData,
) => {
  try {

    // Enhanced validation
    if (!patientData || !patientData.email || !patientData.patientName) {
      console.error("❌ Missing patient data for admin email:", {
        patientData,
      });
      throw new Error("Missing required patient data for admin email");
    }

    if (!doctorData || !doctorData.fullName) {
      console.error("❌ Missing doctor data for admin email:", { doctorData });
      throw new Error("Missing required doctor data for admin email: fullName is required");
    }

    if (!sendVipAppointmentNotificationToAdminSendGrid) {
      console.error("❌ SendGrid service not available");
      throw new Error("SendGrid service not initialized");
    }


    // Use SendGrid to send admin notification
    const adminEmailData = {
      patientName: patientData.patientName,
      patientEmail: patientData.email,
      patientPhone: patientData.phone || 'Not provided',
      symptoms: patientData.symptoms || 'Not provided',
      doctorName: doctorData.fullName,
      doctorSpecialty: doctorData.specialityDisplay || 'General Medicine',
      doctorEmail: doctorData.email || 'Not available',
      requestDate: new Date().toLocaleString(),
      requestId: `VIP_${Date.now()}`
    };

    const emailResult = await sendVipAppointmentNotificationToAdminSendGrid(adminEmailData);


    return emailResult;
  } catch (error) {
    console.error("❌ Error sending VIP appointment request to admin:", error);
    console.error("❌ Error stack:", error.stack);
    return {
      success: false,
      error: error.message,
      details: error.stack,
    };
  }
};

// Main function to send both emails with enhanced error handling and retry logic
export const sendVipAppointmentEmails = async (
  patientData,
  doctorData,
  requestId,
) => {
  try {

    const results = {
      requestId,
      patientEmail: { success: false },
      adminEmail: { success: false },
      overall: { success: false },
    };

    // Send patient confirmation email
    try {
      const patientResult = await sendVipAppointmentRequestConfirmation(
        patientData,
        doctorData,
      );
      results.patientEmail = patientResult;
    } catch (error) {
      console.error("❌ Patient email failed:", error);
      results.patientEmail = { success: false, error: error.message };
    }

    // Send admin notification email
    try {
      const adminResult = await sendVipAppointmentRequestToAdmin(
        patientData,
        doctorData,
      );
      results.adminEmail = adminResult;
    } catch (error) {
      console.error("❌ Admin email failed:", error);
      results.adminEmail = { success: false, error: error.message };
    }

    // Determine overall success
    const overallSuccess =
      results.patientEmail.success || results.adminEmail.success;
    results.overall = {
      success: overallSuccess,
      message: overallSuccess
        ? "At least one email was sent successfully"
        : "Both emails failed to send",
      patientEmailSent: results.patientEmail.success,
      adminEmailSent: results.adminEmail.success,
    };


    return results;
  } catch (error) {
    console.error("❌ Critical error in VIP appointment email process:", error);
    return {
      requestId,
      patientEmail: { success: false, error: "Process failed" },
      adminEmail: { success: false, error: "Process failed" },
      overall: {
        success: false,
        error: error.message,
        message: "Critical failure in email process",
      },
    };
  }
};

// Send VIP appointment confirmation emails (for later use when slots are available)
export const sendVipAppointmentConfirmation = async (appointmentData) => {
  try {

    // Send confirmation to patient
    const patientResult =
      await sendVipAppointmentConfirmationToPatient(appointmentData);

    // Send notification to admin
    const adminResult =
      await sendVipAppointmentConfirmationToAdmin(appointmentData);

    return {
      success: patientResult.success && adminResult.success,
      patientResult,
      adminResult,
    };
  } catch (error) {
    console.error("❌ Error sending VIP appointment confirmations:", error);
    return { success: false, error: error.message };
  }
};

// Helper function for patient appointment confirmation (still using Gmail as per original code)
const sendVipAppointmentConfirmationToPatient = async (appointmentData) => {
  try {
    const subject = "🌟 VIP Appointment Confirmed - MedCrossing";

    const htmlBody = `
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <style>
            body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; margin: 0; padding: 0; background-color: #f5f5f5; }
            .container { max-width: 600px; margin: 0 auto; background-color: white; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1); }
            .header { background: linear-gradient(135deg, #8B1B1D 0%, #A52A2A 100%); color: white; padding: 30px; text-align: center; }
            .vip-badge { background: #FFD700; color: #000; padding: 8px 16px; border-radius: 20px; font-weight: bold; display: inline-block; margin-bottom: 10px; }
            .content { padding: 30px; }
            .appointment-details { background-color: #f8f9fa; padding: 25px; border-radius: 10px; margin: 20px 0; border-left: 5px solid #8B1B1D; }
            .footer { background-color: #f8f9fa; padding: 20px; text-align: center; color: #666; font-size: 14px; }
        </style>
    </head>
    <body>
        <div class="container">
            <div class="header">
                <div class="vip-badge">⭐ VIP PATIENT</div>
                <h1>🌟 VIP Appointment Confirmed!</h1>
                <p>Your premium healthcare appointment is confirmed</p>
            </div>
            <div class="content">
                <p>Dear ${appointmentData.patientName},</p>
                <p>Congratulations! Your VIP appointment with <strong>${appointmentData.doctorName}</strong> has been successfully confirmed and payment processed.</p>
                
                <div class="appointment-details">
                    <h3 style="color: #8B1B1D; margin-top: 0;">🌟 VIP Appointment Details:</h3>
                    <p><strong>👨‍⚕️ Doctor:</strong> ${appointmentData.doctorName}</p>
                    <p><strong>📅 Date:</strong> ${appointmentData.appointmentDate}</p>
                    <p><strong>🕒 Time:</strong> ${appointmentData.appointmentTime}</p>
                    <p><strong>⏱️ Duration:</strong> 15 minutes</p>
                    <p><strong>🏥 Specialty:</strong> ${appointmentData.specialty || 'General Medicine'}</p>
                    <p><strong>💰 Fee Paid:</strong> $${(appointmentData.amount / 100).toFixed(2)} USD</p>
                    <p><strong>🆔 Appointment ID:</strong> ${appointmentData.appointmentId}</p>
                </div>
                
                <div style="background-color: #e8f5e8; padding: 20px; border-radius: 10px; margin: 20px 0;">
                    <h4 style="color: #28a745; margin-top: 0;">🌟 VIP Benefits Included:</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li>Premium consultation experience</li>
                        <li>Priority scheduling and support</li>
                        <li>Extended consultation time</li>
                        <li>Direct access to top specialists</li>
                    </ul>
                </div>
                
                <p><strong>Next Steps:</strong></p>
                <ul>
                    <li>You will receive a calendar invitation shortly</li>
                    <li>Please join the consultation 5 minutes early</li>
                    <li>Have your medical history and questions ready</li>
                    <li>Check your email for the consultation link</li>
                </ul>
                
                <p>Thank you for choosing MedCrossing VIP services. We look forward to providing you with exceptional healthcare.</p>
            </div>
            <div class="footer">
                <p><strong>MedCrossing VIP Services</strong><br>
                Premium Healthcare Platform<br>
                📧 vip-support@medcrossing.com | 📞 1-800-MEDCROSS</p>
            </div>
        </div>
    </body>
    </html>
    `;

    const emailResult = await sendGmailEmail({
      from: "admin@medcrossing.com",
      to: appointmentData.patientEmail,
      subject: subject,
      htmlBody: htmlBody,
    });

    return emailResult;
  } catch (error) {
    console.error(
      "Error sending VIP appointment confirmation to patient:",
      error,
    );
    return { success: false, error: error.message };
  }
};

// Helper function for admin appointment confirmation (still using Gmail as per original code)
const sendVipAppointmentConfirmationToAdmin = async (appointmentData) => {
  try {
    const subject = `🌟 NEW VIP Appointment Booked - ${appointmentData.doctorName}`;

    const htmlBody = `
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <style>
            body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; margin: 0; padding: 0; background-color: #f5f5f5; }
            .container { max-width: 600px; margin: 0 auto; background-color: white; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1); }
            .header { background: linear-gradient(135deg, #8B1B1D 0%, #A52A2A 100%); color: white; padding: 30px; text-align: center; }
            .vip-badge { background: #FFD700; color: #000; padding: 8px 16px; border-radius: 20px; font-weight: bold; display: inline-block; margin-bottom: 10px; }
            .content { padding: 30px; }
            .appointment-details { background-color: #f8f9fa; padding: 25px; border-radius: 10px; margin: 20px 0; border-left: 5px solid #FFD700; }
            .revenue-highlight { background-color: #e8f5e8; padding: 15px; border-radius: 8px; text-align: center; margin: 15px 0; }
        </style>
    </head>
    <body>
        <div class="container">
            <div class="header">
                <div class="vip-badge">⭐ VIP BOOKING ALERT</div>
                <h1>🌟 New VIP Appointment Confirmed!</h1>
                <p>Premium appointment successfully booked and paid</p>
            </div>
            <div class="content">
                <p><strong>Admin Notification:</strong></p>
                <p>A VIP appointment has been successfully booked, confirmed, and payment has been processed through the platform.</p>
                
                <div class="appointment-details">
                    <h3 style="color: #8B1B1D; margin-top: 0;">🌟 VIP Appointment Details:</h3>
                    <p><strong>👤 Patient:</strong> ${appointmentData.patientName}</p>
                    <p><strong>📧 Patient Email:</strong> ${appointmentData.patientEmail}</p>
                    <p><strong>👨‍⚕️ Doctor:</strong> ${appointmentData.doctorName}</p>
                    <p><strong>📅 Date:</strong> ${appointmentData.appointmentDate}</p>
                    <p><strong>🕒 Time:</strong> ${appointmentData.appointmentTime}</p>
                    <p><strong>🏥 Specialty:</strong> ${appointmentData.specialty || 'General Medicine'}</p>
                    <p><strong>🆔 Appointment ID:</strong> ${appointmentData.appointmentId}</p>
                </div>
                
                <div class="revenue-highlight">
                    <h4 style="color: #28a745; margin: 0;">💰 Payment Confirmed: $${(appointmentData.amount / 100).toFixed(2)}</h4>
                    <p style="margin: 5px 0 0 0; font-size: 14px; color: #666;">VIP Premium Consultation Fee</p>
                </div>
                
                <div style="background-color: #fff3cd; padding: 15px; border-radius: 8px; border-left: 5px solid #ffc107;">
                    <h4 style="color: #856404; margin-top: 0;">📋 Action Items:</h4>
                    <ul style="margin: 0; padding-left: 20px; color: #856404;">
                        <li>Google Calendar event has been automatically created</li>
                        <li>Patient confirmation email has been sent</li>
                        <li>Doctor has been notified via calendar</li>
                        <li>VIP support team should follow up within 2 hours</li>
                    </ul>
                </div>
                
                <p style="font-size: 14px; color: #666; margin-top: 20px;">
                    <strong>Timestamp:</strong> ${new Date().toLocaleString()}<br>
                    <strong>Platform:</strong> MedCrossing VIP Services
                </p>
            </div>
        </div>
    </body>
    </html>
    `;

    const emailResult = await sendGmailEmail({
      from: "admin@medcrossing.com",
      to: "admin@medcrossing.com",
      subject: subject,
      htmlBody: htmlBody,
    });

    return emailResult;
  } catch (error) {
    console.error(
      "Error sending VIP appointment confirmation to admin:",
      error,
    );
    return { success: false, error: error.message };
  }
};