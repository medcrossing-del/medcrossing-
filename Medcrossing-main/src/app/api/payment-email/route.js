export const runtime = "nodejs"; // Ensure Node.js runtime for SendGrid env
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { sendPaymentConfirmationEmail } from "../../../lib/sendgridService";

export async function POST(request) {
  
  try {
    const body = await request.json();
    const { 
      type, 
      patientEmail, 
      patientName, 
      doctorName, 
      appointmentDate, 
      appointmentTime, 
      amount, 
      currency,
      consultationFee,
      isVipAppointment,
      transactionId, 
      errorMessage,
      paymentMethod = "Credit Card"
    } = body;


    // Validate required fields
    if (!type || !patientEmail || !patientName) {
      console.error("❌ Missing required fields");
      return NextResponse.json(
        { 
          success: false, 
          error: "Missing required fields: type, patientEmail, patientName"
        },
        { status: 400 }
      );
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(patientEmail)) {
      console.error("❌ Invalid email format:", patientEmail);
      return NextResponse.json(
        { 
          success: false, 
          error: `Invalid email format: ${patientEmail}`
        },
        { status: 400 }
      );
    }

    // Safe diagnostics for SendGrid env presence

    let emailResult;

    if (type === "success") {
      // Send success email
      emailResult = await sendPaymentSuccessEmail({
        patientEmail,
        patientName,
        doctorName: doctorName || "Doctor",
        appointmentDate: appointmentDate || "To be confirmed",
        appointmentTime: appointmentTime || "To be confirmed",
        amount: amount ?? 0,
        currency,
        consultationFee,
        isVipAppointment,
        transactionId: transactionId || `demo_${Date.now()}`,
        paymentMethod
      });
    } else if (type === "failure") {
      // Send failure email
      emailResult = await sendPaymentFailureEmail({
        patientEmail,
        patientName,
        appointmentDate: appointmentDate || "To be confirmed",
        appointmentTime: appointmentTime || "To be confirmed",
        amount: amount || 0,
        errorMessage: errorMessage || "Payment processing failed",
        transactionId: transactionId || "N/A",
        paymentMethod
      });
    } else {
      console.error("❌ Invalid email type:", type);
      return NextResponse.json(
        { 
          success: false, 
          error: `Invalid email type: ${type}. Must be 'success' or 'failure'`
        },
        { status: 400 }
      );
    }


    if (emailResult.success) {
      return NextResponse.json({
        success: true,
        message: `Payment ${type} email sent successfully`,
        messageId: emailResult.messageId,
        recipient: patientEmail,
        type: type
      });
    } else {
      console.error("❌ Failed to send payment email:", emailResult.error);
      return NextResponse.json(
        {
          success: false,
          error: emailResult.error || "Failed to send email",
          details: emailResult.errorDetails
        },
        { status: 422 }
      );
    }

  } catch (error) {
    console.error("❌ CRITICAL ERROR in payment email API:", error);
    
    return NextResponse.json(
      { 
        success: false, 
        error: error.message || "Internal server error",
        details: "Critical error in payment email processing"
      }, 
      { status: 500 }
    );
  }
}

// Helper function to send payment success email
async function sendPaymentSuccessEmail(paymentData) {
  try {
    return await sendPaymentConfirmationEmail({
      patientEmail: paymentData.patientEmail,
      patientName: paymentData.patientName,
      doctorName: paymentData.doctorName,
      appointmentDate: paymentData.appointmentDate,
      appointmentTime: paymentData.appointmentTime,
      amount: paymentData.amount,
      currency: paymentData.currency,
      consultationFee: paymentData.consultationFee,
      isVipAppointment: paymentData.isVipAppointment,
      transactionId: paymentData.transactionId,
      paymentMethod: paymentData.paymentMethod || "Credit Card"
    });
  } catch (error) {
    console.error("❌ Error in sendPaymentSuccessEmail:", error);
    return {
      success: false,
      error: error.message,
      errorDetails: error.stack
    };
  }
}

// Helper function to send payment failure email
async function sendPaymentFailureEmail(paymentData) {
  try {
    // Import SendGrid service
    const sgMail = (await import("../../../lib/sendgridService")).default;

    const FROM_EMAIL = process.env.SENDGRID_FROM_EMAIL || 'noreply@medcrossing.com';
    const msg = {
      to: paymentData.patientEmail,
      from: FROM_EMAIL,
      subject: '❌ Payment Failed - MedCrossing',
      html: `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Payment Failed</title>
            <style>
                body { font-family: 'bahnschrift', sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f4f4f4; }
                .container { max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 10px; overflow: hidden; box-shadow: 0 0 20px rgba(0,0,0,0.1); }
                .header { background: linear-gradient(135deg, #dc3545 0%, #c82333 100%); color: white; padding: 30px 20px; text-align: center; }
                .header h1 { margin: 0; font-size: 28px; font-weight: bold; }
                .content { padding: 30px 20px; }
                .error-details { background-color: #f8d7da; padding: 20px; border-radius: 10px; margin: 20px 0; border-left: 4px solid #dc3545; }
                .retry-section { background-color: #e3f2fd; padding: 20px; border-radius: 10px; margin: 20px 0; text-align: center; }
                .footer { background-color: #f8f9fa; padding: 20px; text-align: center; color: #666; font-size: 14px; }
                .status-badge { background-color: #dc3545; color: white; padding: 5px 15px; border-radius: 20px; font-weight: bold; display: inline-block; margin: 10px 0; }
                .retry-button { background: linear-gradient(135deg, #28a745, #20c997); color: white; padding: 12px 24px; border: none; border-radius: 8px; text-decoration: none; display: inline-block; font-weight: bold; }
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <div style="font-size: 48px; margin-bottom: 10px;">❌</div>
                    <h1>Payment Failed</h1>
                    <p style="margin: 10px 0 0 0; opacity: 0.9;">We were unable to process your payment</p>
                </div>

                <div class="content">
                    <p>Dear <strong>${paymentData.patientName}</strong>,</p>

                    <div class="status-badge">PAYMENT FAILED</div>

                    <p>Unfortunately, we were unable to process your payment for your appointment booking. Please review the details below and try again.</p>

                    <div class="error-details">
                        <h3 style="margin-top: 0; color: #dc3545;">❌ Payment Details</h3>
                        <table style="width: 100%; border-collapse: collapse;">
                            <tr><td style="padding: 8px 0; font-weight: bold; width: 40%;">Amount:</td><td style="color: #dc3545; font-weight: bold; font-size: 18px;">$${(paymentData.amount / 100).toFixed(2)}</td></tr>
                            <tr><td style="padding: 8px 0; font-weight: bold;">Payment Method:</td><td>${paymentData.paymentMethod}</td></tr>
                            <tr><td style="padding: 8px 0; font-weight: bold;">Transaction ID:</td><td style="font-family: monospace; background: #e9ecef; padding: 4px 8px; border-radius: 4px;">${paymentData.transactionId}</td></tr>
                            <tr><td style="padding: 8px 0; font-weight: bold;">Date & Time:</td><td>${new Date().toLocaleString()}</td></tr>
                            <tr><td style="padding: 8px 0; font-weight: bold;">Error:</td><td style="color: #dc3545;">${paymentData.errorMessage}</td></tr>
                        </table>
                    </div>

                    <div style="background-color: #fff3cd; border: 1px solid #ffeaa7; border-radius: 8px; padding: 15px; margin: 20px 0;">
                        <h4 style="margin-top: 0; color: #856404;">💡 Common Solutions</h4>
                        <ul style="margin: 10px 0; padding-left: 20px;">
                            <li>Check that your card details are correct</li>
                            <li>Ensure your card has sufficient funds</li>
                            <li>Verify that your card is not expired</li>
                            <li>Contact your bank if the issue persists</li>
                        </ul>
                    </div>

                    <div class="retry-section">
                        <h3 style="color: #2196f3; margin-top: 0;">🔄 Ready to Try Again?</h3>
                        <p>Your appointment slot is still available. Click below to retry your payment:</p>
                        <a href="https://medcrossing.com/payment" class="retry-button">Retry Payment</a>
                    </div>

                    <div style="background-color: #f8f9fa; border-radius: 8px; padding: 15px; margin: 20px 0;">
                        <h4 style="margin-top: 0;">📞 Need Help?</h4>
                        <p style="margin: 5px 0;">Our support team is here to assist you:</p>
                        <p style="margin: 0;"><strong>Email:</strong> support@medcrossing.com</p>
                        <p style="margin: 0;"><strong>Phone:</strong> +1 (555) 123-4567</p>
                    </div>
                </div>

                <div class="footer">
                    <p><strong>MedCrossing - Healthcare Made Simple</strong></p>
                    <p>We apologize for the inconvenience and appreciate your patience.</p>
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
      emailType: 'payment_failure'
    };

  } catch (error) {
    console.error("❌ Error sending payment failure email:", error);
    return {
      success: false,
      error: error.message,
      errorDetails: error.response?.body || null,
      method: 'sendgrid',
      emailType: 'payment_failure'
    };
  }
}





