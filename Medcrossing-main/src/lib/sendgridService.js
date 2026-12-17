import sgMail from '@sendgrid/mail';

// Choose a verified sender address (Single Sender or authenticated domain)
const FROM_EMAIL = process.env.SENDGRID_FROM_EMAIL || 'medcrossing@gmail.com';

const escapeHtml = (value = "") =>
  String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[character]));

const formatPaymentAmount = (paymentData) => {
  const amount = Number(paymentData.amount || 0);
  const isVipAppointment =
    paymentData.isVipAppointment === true ||
    paymentData.isVipAppointment === "true";
  if (isVipAppointment) {
    return `$${(amount / 100).toFixed(2)}`;
  }
  const consultationFee = Number(paymentData.consultationFee);
  if (
    paymentData.consultationFee !== undefined &&
    paymentData.consultationFee !== null &&
    paymentData.consultationFee !== "" &&
    Number.isFinite(consultationFee)
  ) {
    return `Rs. ${consultationFee.toLocaleString()}`;
  }
  if (paymentData.currency?.toUpperCase() === "PKR") {
    return `Rs. ${amount.toLocaleString()}`;
  }
  return `Rs. ${Number(
    Math.round((amount / 100) * 280),
  ).toLocaleString()}`;
};

export const sendPatientRefundEmail = async ({
  patient,
  doctorName,
  appointmentDate,
  appointmentTime,
  grossAmount,
  feeAmount,
  refundAmount,
  currency,
}) => {
  if (!process.env.SENDGRID_API_KEY) {
    console.error("SENDGRID_API_KEY not found in environment variables");
    return {
      success: false,
      error: "SendGrid API key not configured",
      method: "sendgrid",
    };
  }

  const currencyLabel =
    currency === "PKR" ? "Rs." : currency === "USD" ? "$" : currency;
  const formatAmount = (amount) =>
    currency === "PKR"
      ? Number(amount).toLocaleString("en-US", { maximumFractionDigits: 2 })
      : Number(amount).toFixed(2);

  try {
    const response = await sgMail.send({
      to: patient.email,
      from: FROM_EMAIL,
      subject: "Appointment cancelled - refund information",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 640px; color: #333; line-height: 1.5;">
          <h2 style="color: #8C181B;">Your appointment has been cancelled</h2>
          <p>Dear ${escapeHtml(patient.name || "Patient")},</p>
          <p>Your appointment with ${escapeHtml(doctorName || "your doctor")} on ${escapeHtml(appointmentDate || "the scheduled date")} at ${escapeHtml(appointmentTime || "the scheduled time")} has been cancelled.</p>
          <p>MedCrossing will process your refund manually. Please allow up to one week to receive it.</p>
          <div style="padding: 16px; background: #f8f9fa; border-radius: 8px;">
            <p><strong>Original payment:</strong> ${escapeHtml(currencyLabel)} ${escapeHtml(formatAmount(grossAmount))}</p>
            <p><strong>5% service charge deduction:</strong> ${escapeHtml(currencyLabel)} ${escapeHtml(formatAmount(feeAmount))}</p>
            <p><strong>Expected refund:</strong> ${escapeHtml(currencyLabel)} ${escapeHtml(formatAmount(refundAmount))}</p>
          </div>
          <p>The refund has not been initiated automatically. Our team will arrange it through your original payment method.</p>
          <p>Best regards,<br><strong>MedCrossing Team</strong></p>
        </div>
      `,
    });

    return {
      success: true,
      messageId: response[0].headers["x-message-id"],
      method: "sendgrid",
      recipient: patient.email,
    };
  } catch (error) {
    console.error("Error sending refund email via SendGrid:", error);
    if (error.response) {
      console.error("SendGrid error response:", error.response.body);
    }
    return {
      success: false,
      error: error.message,
      method: "sendgrid",
    };
  }
};

// Set SendGrid API key from environment variable
if (!process.env.SENDGRID_API_KEY) {
  console.error("❌ SENDGRID_API_KEY environment variable is not set!");
  console.error("❌ Please add SENDGRID_API_KEY to your .env.local file");
} else {
  sgMail.setApiKey(process.env.SENDGRID_API_KEY);
}

// Send appointment confirmation email to patient
export const sendAppointmentConfirmationToPatient = async (appointmentData) => {
  try {

    const msg = {
      to: appointmentData.patientEmail,
      from: FROM_EMAIL, // must be verified in SendGrid
      subject: '🏥 Appointment Confirmed - MedCrossing',
      html: `
        <div style="font-family: bahnschrift, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #8C181B;">Appointment Confirmed!</h2>
          <p>Dear ${appointmentData.patientName},</p>
          <p>Your appointment has been successfully booked.</p>

          <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <h3>Appointment Details:</h3>
            <p><strong>Doctor:</strong> ${appointmentData.doctorName}</p>
            <p><strong>Date:</strong> ${appointmentData.appointmentDate}</p>
            <p><strong>Time:</strong> ${appointmentData.appointmentTime}</p>
            <p><strong>Duration:</strong> ${appointmentData.duration || '15 Min'}</p>
          </div>

          <p>Thank you for choosing MedCrossing!</p>
          <p>Best regards,<br>MedCrossing Team</p>
        </div>
      `,
    };

    const response = await sgMail.send(msg);

    return {
      success: true,
      messageId: response[0].headers['x-message-id'],
      method: 'sendgrid',
      sentAt: new Date().toISOString(),
      recipient: appointmentData.patientEmail,
      statusCode: response[0].statusCode
    };

  } catch (error) {
    console.error("❌ Error sending appointment confirmation via SendGrid:", error);

    if (error.response) {
      console.error("❌ SendGrid error response:", error.response.body);
    }

    return {
      success: false,
      error: error.message,
      errorDetails: error.response?.body || null,
      method: 'sendgrid'
    };
  }
};

// Send appointment confirmation email to doctor
export const sendAppointmentConfirmationToDoctor = async (appointmentData) => {
  try {

    const formattedFee = formatPaymentAmount(appointmentData);
    const msg = {
      to: appointmentData.doctorEmail,
      from: FROM_EMAIL,
      subject: '📅 New Appointment Booked - MedCrossing',
      html: `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>New Appointment Notification</title>
            <style>
                body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f4f4f4; }
                .container { max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 10px; overflow: hidden; box-shadow: 0 0 20px rgba(0,0,0,0.1); }
                .header { background: linear-gradient(135deg, #8B1B1D 0%, #A52A2A 100%); color: white; padding: 30px 20px; text-align: center; }
                .header h1 { margin: 0; font-size: 28px; font-weight: bold; }
                .content { padding: 30px 20px; }
                .appointment-details { background-color: #f8f9fa; padding: 20px; border-radius: 10px; margin: 20px 0; border-left: 4px solid #8B1B1D; }
                .patient-info { background-color: #e3f2fd; padding: 20px; border-radius: 10px; margin: 20px 0; border-left: 4px solid #2196f3; }
                .footer { background-color: #f8f9fa; padding: 20px; text-align: center; color: #666; font-size: 14px; }
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <h1>📅 New Appointment Booked</h1>
                    <p style="margin: 10px 0 0 0; opacity: 0.9;">A patient has booked an appointment with you</p>
                </div>

                <div class="content">
                    <p>Dear <strong>Dr. ${appointmentData.doctorName}</strong>,</p>

                    <p>You have a new appointment booking. Please review the details below:</p>

                    <div class="patient-info">
                        <h3 style="margin-top: 0; color: #2196f3;">👤 Patient Information</h3>
                        <table style="width: 100%; border-collapse: collapse;">
                            <tr><td style="padding: 8px 0; font-weight: bold; width: 30%;">Patient Name:</td><td>${appointmentData.patientName}</td></tr>
                            <tr><td style="padding: 8px 0; font-weight: bold;">Email:</td><td>${appointmentData.patientEmail}</td></tr>
                        </table>
                    </div>

                    <div class="appointment-details">
                        <h3 style="margin-top: 0; color: #8B1B1D;">📅 Appointment Details</h3>
                        <table style="width: 100%; border-collapse: collapse;">
                            <tr><td style="padding: 8px 0; font-weight: bold; width: 30%;">Date:</td><td>${appointmentData.appointmentDate}</td></tr>
                            <tr><td style="padding: 8px 0; font-weight: bold;">Time:</td><td>${appointmentData.appointmentTime}</td></tr>
                            <tr><td style="padding: 8px 0; font-weight: bold;">Duration:</td><td>${appointmentData.duration || '15 minutes'}</td></tr>
                            <tr><td style="padding: 8px 0; font-weight: bold;">Fee:</td><td>${formattedFee}</td></tr>
                            <tr><td style="padding: 8px 0; font-weight: bold;">Transaction ID:</td><td>${appointmentData.transactionId}</td></tr>
                        </table>
                    </div>

                    <div style="text-align: center; margin: 30px 0; padding: 20px; background-color: #f8f9fa; border-radius: 10px;">
                        <p><strong>Please log in to your dashboard to manage this appointment.</strong></p>
                        <p>Dashboard: <a href="https://medcrossing.com/doctor-dashboard">medcrossing.com/doctor-dashboard</a></p>
                    </div>
                </div>

                <div class="footer">
                    <p><strong>MedCrossing - Doctor Portal</strong></p>
                    <p>Managing appointments made easy.</p>
                </div>
            </div>
        </body>
        </html>
      `,
    };

    const result = await sgMail.send(msg);

    return {
      success: true,
      messageId: result[0].headers['x-message-id'],
      method: 'sendgrid',
      sentAt: new Date().toISOString(),
      recipient: appointmentData.doctorEmail,
      statusCode: result[0].statusCode
    };

  } catch (error) {
    console.error("❌ Error sending appointment confirmation to doctor via SendGrid:", error);

    return {
      success: false,
      error: error.message,
      errorDetails: error.response?.body || null,
      method: 'sendgrid'
    };
  }
};

// Send payment confirmation email
export const sendPaymentConfirmationEmail = async (paymentData) => {
  try {

    if (!process.env.SENDGRID_API_KEY) {
      console.error("❌ SENDGRID_API_KEY not found in environment variables");
      return {
        success: false,
        error: "SendGrid API key not configured",
        method: 'sendgrid'
      };
    }

    const formattedAmount = formatPaymentAmount(paymentData);

    const msg = {
      to: paymentData.patientEmail,
      from: FROM_EMAIL,
      subject: '✅ Transaction Successful - Payment Confirmed | MedCrossing',
      html: `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Transaction Successful</title>
            <style>
                body { font-family: 'bahnschrift', sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f4f4f4; }
                .container { max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 10px; overflow: hidden; box-shadow: 0 0 20px rgba(0,0,0,0.1); }
                .header { background: linear-gradient(135deg, #28a745 0%, #20c997 100%); color: white; padding: 30px 20px; text-align: center; }
                .header h1 { margin: 0; font-size: 28px; font-weight: bold; }
                .success-icon { font-size: 48px; margin-bottom: 10px; }
                .content { padding: 30px 20px; }
                .transaction-details { background-color: #f8f9fa; padding: 20px; border-radius: 10px; margin: 20px 0; border-left: 4px solid #28a745; }
                .appointment-info { background-color: #e3f2fd; padding: 20px; border-radius: 10px; margin: 20px 0; border-left: 4px solid #2196f3; }
                .amount-highlight { background: linear-gradient(135deg, #28a745, #20c997); color: white; padding: 15px; border-radius: 8px; text-align: center; font-size: 24px; font-weight: bold; margin: 20px 0; }
                .footer { background-color: #f8f9fa; padding: 20px; text-align: center; color: #666; font-size: 14px; }
                .status-badge { background-color: #28a745; color: white; padding: 5px 15px; border-radius: 20px; font-weight: bold; display: inline-block; margin: 10px 0; }
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <div class="success-icon">✅</div>
                    <h1>Transaction Successful!</h1>
                    <p style="margin: 10px 0 0 0; opacity: 0.9;">Your payment has been processed successfully</p>
                </div>

                <div class="content">
                    <p>Dear <strong>${paymentData.patientName}</strong>,</p>

                    <div class="status-badge">PAYMENT CONFIRMED</div>

                    <p>Great news! Your payment has been successfully processed. Here are your transaction details:</p>

                    <div class="amount-highlight">
                        Amount Paid: ${formattedAmount}
                    </div>

                    <div class="transaction-details">
                        <h3 style="margin-top: 0; color: #28a745;">💳 Transaction Details</h3>
                        <table style="width: 100%; border-collapse: collapse;">
                            <tr><td style="padding: 8px 0; font-weight: bold; width: 40%;">Transaction ID:</td><td style="font-family: monospace; background: #e9ecef; padding: 4px 8px; border-radius: 4px;">${paymentData.transactionId}</td></tr>
                            <tr><td style="padding: 8px 0; font-weight: bold;">Amount:</td><td style="color: #28a745; font-weight: bold; font-size: 18px;">${formattedAmount}</td></tr>
                            <tr><td style="padding: 8px 0; font-weight: bold;">Date & Time:</td><td>${new Date().toLocaleString()}</td></tr>
                            <tr><td style="padding: 8px 0; font-weight: bold;">Payment Method:</td><td>${paymentData.paymentMethod || "Credit Card"}</td></tr>
                            <tr><td style="padding: 8px 0; font-weight: bold;">Status:</td><td><span style="color: #28a745; font-weight: bold;">✅ SUCCESSFUL</span></td></tr>
                        </table>
                    </div>

                    ${paymentData.doctorName ? `
                    <div class="appointment-info">
                        <h3 style="margin-top: 0; color: #2196f3;">📅 Related Appointment</h3>
                        <table style="width: 100%; border-collapse: collapse;">
                            <tr><td style="padding: 8px 0; font-weight: bold; width: 40%;">Doctor:</td><td>${paymentData.doctorName}</td></tr>
                            <tr><td style="padding: 8px 0; font-weight: bold;">Date:</td><td>${paymentData.appointmentDate || 'To be confirmed'}</td></tr>
                            <tr><td style="padding: 8px 0; font-weight: bold;">Time:</td><td>${paymentData.appointmentTime || 'To be confirmed'}</td></tr>
                        </table>
                    </div>
                    ` : ''}

                    <div style="text-align: center; margin: 30px 0; padding: 20px; background-color: #e8f5e8; border-radius: 10px;">
                        <p><strong>🎉 Thank you for choosing MedCrossing!</strong></p>
                        <p>Your appointment has been confirmed and you will receive further details shortly.</p>
                    </div>

                    <div style="background-color: #fff3cd; border: 1px solid #ffeaa7; border-radius: 8px; padding: 15px; margin: 20px 0;">
                        <p style="margin: 0;"><strong>This serves as your official payment receipt</strong></p>
                        <p style="margin: 5px 0 0 0; font-size: 14px;">Keep this email for your records.</p>
                    </div>
                </div>

                <div class="footer">
                    <p><strong>MedCrossing - Healthcare Made Simple</strong></p>
                    <p>For any questions regarding this transaction, please contact our support team.</p>
                    <p>Email: support@medcrossing.com | Phone: +1 (555) 123-4567</p>
                </div>
            </div>
        </body>
        </html>
      `,
    };

    const response = await sgMail.send(msg);

    return {
      success: true,
      messageId: response[0].headers['x-message-id'],
      method: 'sendgrid',
      sentAt: new Date().toISOString(),
      recipient: paymentData.patientEmail,
      statusCode: response[0].statusCode,
      emailType: 'transaction_success'
    };

  } catch (error) {
    console.error('❌ ❌ TRANSACTION EMAIL FAILED ❌ ❌');
    console.error('❌ SendGrid transaction success email error:', error.message);
    console.error('❌ Error stack:', error.stack);

    if (error.response) {
      console.error("❌ SendGrid detailed error response:", JSON.stringify(error.response.body, null, 2));
    }

    return {
      success: false,
      error: error.message,
      errorDetails: error.response?.body || null,
      method: 'sendgrid',
      emailType: 'transaction_success'
    };
  }
};

// Main function to send both appointment confirmation emails
export const sendAppointmentConfirmationEmails = async (appointmentData) => {
  try {

    const results = {
      patientEmail: { success: false },
      doctorEmail: { success: false },
      overall: { success: false }
    };

    // Send patient confirmation email
    try {
      const patientResult = await sendAppointmentConfirmationToPatient(appointmentData);
      results.patientEmail = patientResult;
    } catch (error) {
      console.error("❌ Patient email failed:", error);
      results.patientEmail = { success: false, error: error.message };
    }

    // Send doctor notification email
    try {
      const doctorResult = await sendAppointmentConfirmationToDoctor(appointmentData);
      results.doctorEmail = doctorResult;
    } catch (error) {
      console.error("❌ Doctor email failed:", error);
      results.doctorEmail = { success: false, error: error.message };
    }

    // Determine overall success
    const overallSuccess = results.patientEmail.success || results.doctorEmail.success;
    results.overall = {
      success: overallSuccess,
      message: overallSuccess ? "At least one email was sent successfully" : "Both emails failed to send",
      patientEmailSent: results.patientEmail.success,
      doctorEmailSent: results.doctorEmail.success
    };


    return results;

  } catch (error) {
    console.error("❌ Critical error in appointment confirmation email process:", error);
    return {
      patientEmail: { success: false, error: "Process failed" },
      doctorEmail: { success: false, error: "Process failed" },
      overall: {
        success: false,
        error: error.message,
        message: "Critical failure in email process"
      }
    };
  }
};

// Send pharmacy product purchase notification to admin
export const sendProductPurchaseNotificationToAdmin = async (productData, customerData) => {
  try {

    const msg = {
      to: 'admin@medcrossing.com',
      from: FROM_EMAIL,
      subject: `🛒 New Product Purchase Request - ${productData.name}`,
      html: `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>New Product Purchase Request</title>
            <style>
                body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f4f4f4; }
                .container { max-width: 700px; margin: 0 auto; background-color: #ffffff; border-radius: 10px; overflow: hidden; box-shadow: 0 0 20px rgba(0,0,0,0.1); }
                .header { background: linear-gradient(135deg, #8B1B1D 0%, #A52A2A 100%); color: white; padding: 30px 20px; text-align: center; }
                .header h1 { margin: 0; font-size: 28px; font-weight: bold; }
                .content { padding: 30px 20px; }
                .product-info { background-color: #f3e5f5; padding: 20px; border-radius: 10px; margin: 20px 0; border-left: 4px solid #9c27b0; }
                .customer-info { background-color: #e3f2fd; padding: 20px; border-radius: 10px; margin: 20px 0; border-left: 4px solid #2196f3; }
                .purchase-details { background-color: #fff3e0; padding: 20px; border-radius: 10px; margin: 20px 0; border-left: 4px solid #ff9800; }
                .footer { background-color: #f8f9fa; padding: 20px; text-align: center; color: #666; font-size: 14px; }
                .urgent-badge { background-color: #FFD700; color: #000; padding: 8px 16px; border-radius: 20px; font-size: 14px; font-weight: bold; margin-top: 10px; display: inline-block; }
                .timestamp { color: #666; font-size: 14px; background-color: #f8f9fa; padding: 10px; border-radius: 5px; margin: 10px 0; }
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <h1>🛒 New Product Purchase Request</h1>
                    <div class="urgent-badge">📦 PHARMACY ORDER</div>
                    <p style="margin: 10px 0 0 0; opacity: 0.9;">Customer wants to purchase a medical product</p>
                </div>

                <div class="content">
                    <div class="timestamp">
                        <strong>📅 Request Received:</strong> ${new Date().toLocaleString("en-US", {
                          weekday: "long",
                          year: "numeric",
                          month: "long",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                          timeZoneName: "short",
                        })}
                    </div>

                    <p><strong>Dear Admin Team,</strong></p>

                    <p>A customer has expressed interest in purchasing a medical product from our pharmacy section. Please review the details below and follow up with the customer.</p>

                    <div class="product-info">
                        <h3 style="margin-top: 0; color: #9c27b0;">📦 Product Information</h3>
                        <table style="width: 100%; border-collapse: collapse;">
                            <tr><td style="padding: 8px 0; font-weight: bold; width: 30%;">Product Name:</td><td>${productData.name}</td></tr>
                            <tr><td style="padding: 8px 0; font-weight: bold;">Description:</td><td>${productData.shortDescription || 'Not provided'}</td></tr>
                            <tr><td style="padding: 8px 0; font-weight: bold;">Price:</td><td style="color: #8C181B; font-weight: bold; font-size: 18px;">${productData.price}</td></tr>
                            <tr><td style="padding: 8px 0; font-weight: bold;">Original Price:</td><td style="text-decoration: line-through; color: #999;">${productData.originalPrice || 'N/A'}</td></tr>
                            <tr><td style="padding: 8px 0; font-weight: bold;">Category:</td><td>${productData.category || 'Medical Device'}</td></tr>
                            <tr><td style="padding: 8px 0; font-weight: bold;">Brand:</td><td>${productData.brand || 'Not specified'}</td></tr>
                            <tr><td style="padding: 8px 0; font-weight: bold;">Quantity Requested:</td><td>${productData.quantity || 1}</td></tr>
                        </table>
                    </div>

                    <div class="customer-info">
                        <h3 style="margin-top: 0; color: #2196f3;">👤 Customer Information</h3>
                        <table style="width: 100%; border-collapse: collapse;">
                            <tr><td style="padding: 8px 0; font-weight: bold; width: 30%;">Customer Name:</td><td>${customerData.customerName || 'Guest User'}</td></tr>
                            <tr><td style="padding: 8px 0; font-weight: bold;">Email:</td><td>${customerData.email || 'Not provided'}</td></tr>
                            <tr><td style="padding: 8px 0; font-weight: bold;">Phone:</td><td>${customerData.phone || 'Not provided'}</td></tr>
                            <tr><td style="padding: 8px 0; font-weight: bold;">User Type:</td><td>${customerData.userType || 'Patient'}</td></tr>
                        </table>
                    </div>

                    <div class="purchase-details">
                        <h3 style="margin-top: 0; color: #ff9800;">🛍️ Purchase Request Details</h3>
                        <table style="width: 100%; border-collapse: collapse;">
                            <tr><td style="padding: 8px 0; font-weight: bold; width: 30%;">Request ID:</td><td>PROD_${Date.now()}</td></tr>
                            <tr><td style="padding: 8px 0; font-weight: bold;">Status:</td><td><span style="background-color: #ffc107; color: #000; padding: 4px 8px; border-radius: 12px; font-size: 12px;">PENDING ADMIN CONTACT</span></td></tr>
                            <tr><td style="padding: 8px 0; font-weight: bold;">Priority:</td><td>Normal</td></tr>
                            <tr><td style="padding: 8px 0; font-weight: bold;">Total Value:</td><td style="color: #28a745; font-weight: bold;">${productData.price}</td></tr>
                        </table>
                    </div>

                    <div style="background-color: #ffebee; border: 1px solid #f44336; border-radius: 8px; padding: 20px; margin: 20px 0;">
                        <h4 style="color: #f44336; margin-top: 0;">⚡ REQUIRED ACTIONS</h4>
                        <ol style="margin: 0; padding-left: 20px;">
                            <li><strong>Contact Customer:</strong> Reach out to confirm order details and payment method</li>
                            <li><strong>Check Inventory:</strong> Verify product availability in stock</li>
                            <li><strong>Process Payment:</strong> Arrange secure payment processing</li>
                            <li><strong>Arrange Delivery:</strong> Coordinate shipping or pickup options</li>
                            <li><strong>Send Confirmation:</strong> Provide order confirmation and tracking details</li>
                        </ol>
                    </div>

                    <div style="text-align: center; margin: 30px 0; padding: 20px; background-color: #f8f9fa; border-radius: 10px;">
                        <h4 style="color: #8B1B1D; margin-top: 0;">📞 Quick Contact Actions</h4>
                        <p>Contact the customer to proceed with the purchase:</p>
                        ${customerData.email ? `<p><strong>Email:</strong> <a href="mailto:${customerData.email}">${customerData.email}</a></p>` : ''}
                        ${customerData.phone ? `<p><strong>Phone:</strong> <a href="tel:${customerData.phone}">${customerData.phone}</a></p>` : ''}
                    </div>

                    <div style="border-top: 2px solid #eee; padding-top: 20px; margin-top: 30px;">
                        <h4 style="color: #8B1B1D;">⏰ Response Timeline</h4>
                        <ul style="margin: 0; padding-left: 20px;">
                            <li><strong>Within 2 hours:</strong> Contact customer to confirm interest</li>
                            <li><strong>Within 24 hours:</strong> Process order and arrange payment</li>
                            <li><strong>Within 48 hours:</strong> Complete delivery arrangements</li>
                        </ul>
                    </div>
                </div>

                <div class="footer">
                    <p><strong>MedCrossing Pharmacy Management</strong></p>
                    <p>Product Purchase Request System</p>
                    <p style="font-size: 12px; color: #999;">This request requires prompt attention. Please contact the customer within 2 hours.</p>
                </div>
            </div>
        </body>
        </html>
      `,
    };

    const result = await sgMail.send(msg);

    return {
      success: true,
      messageId: result[0].headers['x-message-id'],
      method: 'sendgrid',
      sentAt: new Date().toISOString(),
      recipient: 'admin@medcrossing.com',
      statusCode: result[0].statusCode
    };

  } catch (error) {
    console.error("❌ Error sending product purchase notification via SendGrid:", error);

    return {
      success: false,
      error: error.message,
      errorDetails: error.response?.body || null,
      method: 'sendgrid'
    };
  }
};

export default sgMail;


// Send VIP appointment request confirmation to patient
export const sendVipAppointmentConfirmationToPatientSendGrid = async (emailData) => {
  try {
    
    if (!process.env.SENDGRID_API_KEY) {
      console.error("❌ SENDGRID_API_KEY not found in environment variables");
      return {
        success: false,
        error: "SendGrid API key not configured",
        method: 'sendgrid'
      };
    }

    const msg = {
      to: emailData.patientEmail,
      from: FROM_EMAIL,
      subject: '🌟 VIP Appointment Request Confirmation - MedCrossing',
      html: `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>VIP Appointment Request Confirmation</title>
            <style>
                body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f4f4f4; }
                .container { max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 10px; overflow: hidden; box-shadow: 0 0 20px rgba(0,0,0,0.1); }
                .header { background: linear-gradient(135deg, #FFD700 0%, #FFA500 100%); color: #000; padding: 30px 20px; text-align: center; }
                .header h1 { margin: 0; font-size: 28px; font-weight: bold; }
                .content { padding: 30px 20px; }
                .vip-badge { background-color: #FFD700; color: #000; padding: 8px 16px; border-radius: 20px; font-size: 12px; font-weight: bold; margin-bottom: 20px; display: inline-block; }
                .request-details { background-color: #f8f9fa; padding: 20px; border-radius: 10px; margin: 20px 0; border-left: 4px solid #FFD700; }
                .doctor-info { background-color: #e3f2fd; padding: 20px; border-radius: 10px; margin: 20px 0; border-left: 4px solid #2196f3; }
                .footer { background-color: #f8f9fa; padding: 20px; text-align: center; color: #666; font-size: 14px; }
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <div class="vip-badge">⭐ VIP REQUEST</div>
                    <h1>🌟 VIP Appointment Request Received!</h1>
                    <p style="margin: 10px 0 0 0; opacity: 0.8;">Your premium appointment request has been submitted successfully</p>
                </div>

                <div class="content">
                    <p>Dear <strong>${emailData.patientName}</strong>,</p>

                    <p>Thank you for your VIP appointment request! We have received your premium consultation request and our support team will contact you within 24-48 hours to coordinate with the doctor.</p>

                    <div class="doctor-info">
                        <h3 style="margin-top: 0; color: #2196f3;">🩺 Requested Doctor</h3>
                        <table style="width: 100%; border-collapse: collapse;">
                            <tr><td style="padding: 8px 0; font-weight: bold; width: 30%;">Doctor:</td><td>${emailData.doctorName}</td></tr>
                            <tr><td style="padding: 8px 0; font-weight: bold;">Specialty:</td><td>${emailData.specialty}</td></tr>
                            <tr><td style="padding: 8px 0; font-weight: bold;">Request Type:</td><td>VIP Premium Consultation</td></tr>
                        </table>
                    </div>

                    <div class="request-details">
                        <h3 style="margin-top: 0; color: #FFA500;">📋 Your Request Details</h3>
                        <table style="width: 100%; border-collapse: collapse;">
                            <tr><td style="padding: 8px 0; font-weight: bold; width: 30%;">Patient Name:</td><td>${emailData.patientName}</td></tr>
                            <tr><td style="padding: 8px 0; font-weight: bold;">Email:</td><td>${emailData.patientEmail}</td></tr>
                            <tr><td style="padding: 8px 0; font-weight: bold;">Phone:</td><td>${emailData.phone}</td></tr>
                            <tr><td style="padding: 8px 0; font-weight: bold;">Symptoms:</td><td>${emailData.symptoms}</td></tr>
                            <tr><td style="padding: 8px 0; font-weight: bold;">Request Date:</td><td>${emailData.requestDate}</td></tr>
                        </table>
                    </div>

                    <div style="background-color: #fff3cd; border: 1px solid #ffeaa7; border-radius: 8px; padding: 20px; margin: 20px 0;">
                        <h4 style="color: #8B1B1D; margin-top: 0;">⏰ Next Steps</h4>
                        <ol style="margin: 0; padding-left: 20px;">
                            <li><strong>Review:</strong> Our team will review your request and doctor availability</li>
                            <li><strong>Contact:</strong> We'll call you within 24-48 hours to schedule your appointment</li>
                            <li><strong>Confirmation:</strong> You'll receive appointment confirmation with date & time</li>
                            <li><strong>Premium Service:</strong> Enjoy your VIP consultation experience</li>
                        </ol>
                    </div>

                    <div style="text-align: center; margin: 30px 0; padding: 20px; background-color: #f8f9fa; border-radius: 10px;">
                        <p><strong>🌟 Thank you for choosing MedCrossing VIP!</strong></p>
                        <p>We're committed to providing you with premium healthcare services.</p>
                    </div>
                </div>

                <div class="footer">
                    <p><strong>MedCrossing - VIP Healthcare Services</strong></p>
                    <p>For any questions, contact our VIP support: support@medcrossing.com</p>
                </div>
            </div>
        </body>
        </html>
      `,
    };

    const response = await sgMail.send(msg);

    return {
      success: true,
      messageId: response[0].headers['x-message-id'],
      method: 'sendgrid',
      sentAt: new Date().toISOString(),
      recipient: emailData.patientEmail,
      statusCode: response[0].statusCode,
      emailType: 'vip_patient_confirmation'
    };

  } catch (error) {
    console.error('❌ ❌ VIP PATIENT EMAIL FAILED ❌ ❌');
    console.error('❌ SendGrid VIP patient email error:', error.message);
    console.error('❌ Error stack:', error.stack);

    if (error.response) {
      console.error("❌ SendGrid detailed error response:", JSON.stringify(error.response.body, null, 2));
    }

    return {
      success: false,
      error: error.message,
      errorDetails: error.response?.body || null,
      method: 'sendgrid',
      emailType: 'vip_patient_confirmation'
    };
  }
};

// Send VIP appointment request notification to admin
export const sendVipAppointmentNotificationToAdminSendGrid = async (emailData) => {
  try {
    
    if (!process.env.SENDGRID_API_KEY) {
      console.error("❌ SENDGRID_API_KEY not found in environment variables");
      return {
        success: false,
        error: "SendGrid API key not configured",
        method: 'sendgrid'
      };
    }

    const msg = {
      to: 'admin@medcrossing.com',
      from: FROM_EMAIL,
      subject: '🌟 VIP Appointment Request - Requires Immediate Attention',
      html: `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>VIP Appointment Request</title>
            <style>
                body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f4f4f4; }
                .container { max-width: 700px; margin: 0 auto; background-color: #ffffff; border-radius: 10px; overflow: hidden; box-shadow: 0 0 20px rgba(0,0,0,0.1); }
                .header { background: linear-gradient(135deg, #8B1B1D 0%, #A52A2A 100%); color: white; padding: 30px 20px; text-align: center; }
                .header h1 { margin: 0; font-size: 28px; font-weight: bold; }
                .content { padding: 30px 20px; }
                .patient-info { background-color: #e3f2fd; padding: 20px; border-radius: 10px; margin: 20px 0; border-left: 4px solid #2196f3; }
                .doctor-info { background-color: #f3e5f5; padding: 20px; border-radius: 10px; margin: 20px 0; border-left: 4px solid #9c27b0; }
                .request-details { background-color: #fff3e0; padding: 20px; border-radius: 10px; margin: 20px 0; border-left: 4px solid #ff9800; }
                .footer { background-color: #f8f9fa; padding: 20px; text-align: center; color: #666; font-size: 14px; }
                .urgent-badge { background-color: #FFD700; color: #000; padding: 8px 16px; border-radius: 20px; font-size: 14px; font-weight: bold; margin-top: 10px; display: inline-block; }
                .timestamp { color: #666; font-size: 14px; background-color: #f8f9fa; padding: 10px; border-radius: 5px; margin: 10px 0; }
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <h1>🌟 VIP Appointment Request</h1>
                    <div class="urgent-badge">🚨 REQUIRES IMMEDIATE ATTENTION</div>
                    <p style="margin: 10px 0 0 0; opacity: 0.9;">New VIP consultation request received</p>
                </div>

                <div class="content">
                    <div class="timestamp">
                        <strong>📅 Request Received:</strong> ${emailData.requestDate}
                    </div>

                    <p><strong>Dear Admin Team,</strong></p>

                    <p>A new VIP appointment request has been submitted and requires immediate attention. Please coordinate with the requested doctor and contact the patient within 24-48 hours.</p>

                    <div class="patient-info">
                        <h3 style="margin-top: 0; color: #2196f3;">👤 Patient Information</h3>
                        <table style="width: 100%; border-collapse: collapse;">
                            <tr><td style="padding: 8px 0; font-weight: bold; width: 30%;">Patient Name:</td><td>${emailData.patientName}</td></tr>
                            <tr><td style="padding: 8px 0; font-weight: bold;">Email:</td><td>${emailData.patientEmail}</td></tr>
                            <tr><td style="padding: 8px 0; font-weight: bold;">Phone:</td><td>${emailData.patientPhone}</td></tr>
                            <tr><td style="padding: 8px 0; font-weight: bold;">Symptoms/Reason:</td><td>${emailData.symptoms}</td></tr>
                        </table>
                    </div>

                    <div class="doctor-info">
                        <h3 style="margin-top: 0; color: #9c27b0;">🩺 Requested Doctor</h3>
                        <table style="width: 100%; border-collapse: collapse;">
                            <tr><td style="padding: 8px 0; font-weight: bold; width: 30%;">Doctor Name:</td><td>${emailData.doctorName}</td></tr>
                            <tr><td style="padding: 8px 0; font-weight: bold;">Specialty:</td><td>${emailData.doctorSpecialty}</td></tr>
                            <tr><td style="padding: 8px 0; font-weight: bold;">Email:</td><td>${emailData.doctorEmail}</td></tr>
                        </table>
                    </div>

                    <div class="request-details">
                        <h3 style="margin-top: 0; color: #ff9800;">📋 Request Details</h3>
                        <table style="width: 100%; border-collapse: collapse;">
                            <tr><td style="padding: 8px 0; font-weight: bold; width: 30%;">Request Type:</td><td>VIP Premium Consultation</td></tr>
                            <tr><td style="padding: 8px 0; font-weight: bold;">Priority:</td><td><span style="background-color: #ff4444; color: white; padding: 4px 8px; border-radius: 12px; font-size: 12px;">HIGH PRIORITY</span></td></tr>
                            <tr><td style="padding: 8px 0; font-weight: bold;">Status:</td><td><span style="background-color: #ffc107; color: #000; padding: 4px 8px; border-radius: 12px; font-size: 12px;">PENDING COORDINATION</span></td></tr>
                            <tr><td style="padding: 8px 0; font-weight: bold;">Request ID:</td><td>${emailData.requestId}</td></tr>
                        </table>
                    </div>

                    <div style="background-color: #ffebee; border: 1px solid #f44336; border-radius: 8px; padding: 20px; margin: 20px 0;">
                        <h4 style="color: #f44336; margin-top: 0;">⚡ REQUIRED ACTIONS</h4>
                        <ol style="margin: 0; padding-left: 20px;">
                            <li><strong>Contact Doctor:</strong> Verify availability and coordinate appointment slots</li>
                            <li><strong>Contact Patient:</strong> Call within 24-48 hours to schedule appointment</li>
                            <li><strong>Schedule Appointment:</strong> Arrange convenient time for both parties</li>
                            <li><strong>Send Confirmation:</strong> Provide appointment details to patient and doctor</li>
                            <li><strong>VIP Setup:</strong> Ensure premium service arrangements are in place</li>
                        </ol>
                    </div>

                    <div style="text-align: center; margin: 30px 0; padding: 20px; background-color: #f8f9fa; border-radius: 10px;">
                        <h4 style="color: #8B1B1D; margin-top: 0;">📞 Contact Information</h4>
                        <p><strong>Patient:</strong> ${emailData.patientName}</p>
                        <p><strong>Email:</strong> <a href="mailto:${emailData.patientEmail}">${emailData.patientEmail}</a></p>
                        <p><strong>Phone:</strong> <a href="tel:${emailData.patientPhone}">${emailData.patientPhone}</a></p>
                    </div>

                    <div style="border-top: 2px solid #eee; padding-top: 20px; margin-top: 30px;">
                        <h4 style="color: #8B1B1D;">⏰ Response Timeline</h4>
                        <ul style="margin: 0; padding-left: 20px;">
                            <li><strong>Within 4 hours:</strong> Contact doctor to check availability</li>
                            <li><strong>Within 24 hours:</strong> Contact patient with available slots</li>
                            <li><strong>Within 48 hours:</strong> Confirm appointment and send details</li>
                        </ul>
                    </div>
                </div>

                <div class="footer">
                    <p><strong>MedCrossing VIP Service Management</strong></p>
                    <p>VIP Appointment Coordination System</p>
                    <p style="font-size: 12px; color: #999;">This is a high-priority VIP request. Please handle with premium care and attention.</p>
                </div>
            </div>
        </body>
        </html>
      `,
    };

    const response = await sgMail.send(msg);

    return {
      success: true,
      messageId: response[0].headers['x-message-id'],
      method: 'sendgrid',
      sentAt: new Date().toISOString(),
      recipient: 'admin@medcrossing.com',
      statusCode: response[0].statusCode,
      emailType: 'vip_admin_notification'
    };

  } catch (error) {
    console.error('❌ ❌ VIP ADMIN EMAIL FAILED ❌ ❌');
    console.error('❌ SendGrid VIP admin email error:', error.message);
    console.error('❌ Error stack:', error.stack);

    if (error.response) {
      console.error("❌ SendGrid detailed error response:", JSON.stringify(error.response.body, null, 2));
    }

    return {
      success: false,
      error: error.message,
      errorDetails: error.response?.body || null,
      method: 'sendgrid',
      emailType: 'vip_admin_notification'
    };
  }
};
// Send doctor application approval decision email
export const sendDoctorApplicationApprovedEmail = async (doctorData) => {
  try {
    const doctorName = `${doctorData.firstName || ""} ${doctorData.lastName || ""}`.trim() || "Doctor";
    const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://medcrossing.com").replace(/\/+$/, "");
    const loginUrl = `${appUrl}/login?type=doctor`;

    const msg = {
      to: doctorData.email,
      from: { email: 'medcrossing@gmail.com', name: 'MedCrossing' },
      replyTo: { email: 'medcrossing@gmail.com', name: 'MedCrossing' },
      subject: '🎉 Welcome to MedCrossing – Your Doctor Account Has Been Approved',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333;">
          <div style="background: linear-gradient(135deg, #8B1B1D 0%, #A52A2A 100%); color: #fff; padding: 28px 20px; text-align: center;">
            <h1 style="margin: 0;">Welcome to MedCrossing</h1>
            <p style="margin: 8px 0 0;">Your doctor application has been approved</p>
          </div>
          <div style="padding: 28px 22px;">
          <p>Dear Dr. ${doctorName},</p>
          <p>We are pleased to inform you that your application to join <strong>MedCrossing</strong> has been approved.</p>
          <p><strong>Welcome onboard!</strong></p>

          <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <h3>Next Steps:</h3>
            <p>You can now log in to your doctor dashboard using the email and password you registered with.</p>
            <p style="text-align: center; margin: 24px 0;">
              <a href="${loginUrl}" style="display: inline-block; background: #8C181B; color: #fff; padding: 13px 24px; border-radius: 6px; text-decoration: none; font-weight: bold;">Sign In to MedCrossing</a>
            </p>
          </div>

          <p>From your dashboard, you can set your availability, manage appointments, and start accepting patients on MedCrossing.</p>

          <p>If you have any questions or need assistance, please reply directly to this email.</p>
          <p>Regards,<br><strong>MedCrossing Team</strong><br>medcrossing@gmail.com</p>
          </div>
        </div>
      `,
    };

    const response = await sgMail.send(msg);

    return {
      success: true,
      messageId: response[0].headers['x-message-id'],
      method: 'sendgrid',
      sentAt: new Date().toISOString(),
      recipient: doctorData.email,
      statusCode: response[0].statusCode,
      emailType: 'doctor_application_approved',
    };
  } catch (error) {
    console.error("❌ Error sending doctor approval email via SendGrid:", error);
    if (error.response) {
      console.error("❌ SendGrid error response:", error.response.body);
    }
    return {
      success: false,
      error: error.message,
      errorDetails: error.response?.body || null,
      method: 'sendgrid',
      emailType: 'doctor_application_approved',
    };
  }
};

// Send doctor application rejection decision email
export const sendDoctorApplicationRejectedEmail = async (doctorData, reason) => {
  try {
    const doctorName = `${doctorData.firstName || ""} ${doctorData.lastName || ""}`.trim() || "Doctor";
    const msg = { to: doctorData.email, from: FROM_EMAIL, subject: 'Update on Your MedCrossing Doctor Application', html: `<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;"><h2 style="color: #8C181B;">Application Update</h2><p>Dear Dr. ${doctorName},</p><p>Thank you for your interest in joining MedCrossing. After reviewing your application, we're unable to approve it at this time.</p>${reason ? `<div style="background: #f8f9fa; padding: 20px;"><h3>Reason provided:</h3><p>${reason}</p></div>` : ''}<p>Please contact MedCrossing support if you have questions.</p><p>Best regards,<br>MedCrossing Team</p></div>` };
    const response = await sgMail.send(msg); return { success: true, messageId: response[0].headers['x-message-id'], method: 'sendgrid', sentAt: new Date().toISOString(), recipient: doctorData.email, statusCode: response[0].statusCode, emailType: 'doctor_application_rejected' };
  } catch (error) { console.error("? Error sending doctor rejection email via SendGrid:", error); return { success: false, error: error.message, errorDetails: error.response?.body || null, method: 'sendgrid', emailType: 'doctor_application_rejected' }; }
};

export const sendDoctorApplicationQuestionsEmail = async (doctorData, message) => {
  try {
    const doctorName = `${doctorData.firstName || ""} ${doctorData.lastName || ""}`.trim() || "Doctor";
    const msg = { to: doctorData.email, from: "medcrossing@gmail.com", replyTo: "medcrossing@gmail.com", subject: "Questions about your MedCrossing Doctor Application", html: `<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333;"><div style="background: #8B1B1D; color: #fff; padding: 24px; text-align: center;"><h1>MedCrossing</h1><p>Doctor Application Review</p></div><div style="padding: 28px 22px;"><p>Dear Dr. ${doctorName},</p><p>Our team has a question about your doctor application:</p><div style="background: #f8f9fa; border-left: 4px solid #8B1B1D; padding: 16px; white-space: pre-wrap;">${message}</div><p>Please reply to this email with the requested information.</p><p>Best regards,<br>MedCrossing Team</p></div></div>` };
    const response = await sgMail.send(msg); return { success: true, messageId: response[0].headers["x-message-id"], method: "sendgrid", sentAt: new Date().toISOString(), recipient: doctorData.email, statusCode: response[0].statusCode, emailType: "doctor_application_questions" };
  } catch (error) { console.error("? Error sending doctor application questions via SendGrid:", error); return { success: false, error: error.message, errorDetails: error.response?.body || null, method: "sendgrid", emailType: "doctor_application_questions" }; }
};
