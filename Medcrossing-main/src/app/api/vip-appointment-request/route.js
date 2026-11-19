
import { NextResponse } from "next/server";
import { db } from "../../../lib/firebase";
import { collection, doc, updateDoc } from "firebase/firestore";
import { sendVipAppointmentEmails } from "../../../lib/emailService";

export async function POST(request) {
  
  try {
    // Add timeout and error handling for request parsing
    const body = await Promise.race([
      request.json(),
      new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Request timeout')), 10000)
      )
    ]);
    const { requestId, patientData, doctorData } = body;


    // Enhanced validation with detailed error messages
    if (!requestId) {
      console.error("❌ Missing requestId");
      return NextResponse.json(
        { 
          success: false, 
          error: "Missing requestId",
          details: "The requestId parameter is required to process the VIP appointment request"
        },
        { status: 400 }
      );
    }

    if (!patientData) {
      console.error("❌ Missing patientData");
      return NextResponse.json(
        { 
          success: false, 
          error: "Missing patientData",
          details: "Patient information is required to send confirmation emails"
        },
        { status: 400 }
      );
    }

    if (!doctorData) {
      console.error("❌ Missing doctorData");
      return NextResponse.json(
        { 
          success: false, 
          error: "Missing doctorData",
          details: "Doctor information is required to send appointment emails"
        },
        { status: 400 }
      );
    }

    // Validate patient data fields
    if (!patientData.email) {
      console.error("❌ Missing patient email");
      return NextResponse.json(
        { 
          success: false, 
          error: "Missing patient email",
          details: "Patient email address is required to send confirmation email"
        },
        { status: 400 }
      );
    }

    if (!patientData.patientName) {
      console.error("❌ Missing patient name");
      return NextResponse.json(
        { 
          success: false, 
          error: "Missing patient name",
          details: "Patient name is required for email personalization"
        },
        { status: 400 }
      );
    }

    // Validate doctor data fields
    if (!doctorData.fullName) {
      console.error("❌ Missing doctor name");
      return NextResponse.json(
        { 
          success: false, 
          error: "Missing doctor name",
          details: "Doctor name is required for appointment emails"
        },
        { status: 400 }
      );
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(patientData.email)) {
      console.error("❌ Invalid email format:", patientData.email);
      return NextResponse.json(
        { 
          success: false, 
          error: "Invalid email format",
          details: `The email address "${patientData.email}" is not in a valid format`
        },
        { status: 400 }
      );
    }


    // Send VIP appointment emails with enhanced error handling
    let emailResults;
    try {
      emailResults = await sendVipAppointmentEmails(patientData, doctorData, requestId);
    } catch (emailError) {
      console.error("❌ Email service error:", emailError);
      emailResults = {
        requestId,
        patientEmail: { success: false, error: emailError.message },
        adminEmail: { success: false, error: emailError.message },
        overall: { success: false, message: "Email service error", error: emailError.message }
      };
    }


    // Log individual email results
    if (emailResults.patientEmail.error) {
    }
    if (emailResults.adminEmail.error) {
    }

    // Determine overall success
    const overallSuccess = emailResults.patientEmail.success || emailResults.adminEmail.success;
    const emailSent = overallSuccess;


    // Update the consultation request with detailed email status
    try {
      const requestRef = doc(db, "consultationRequests", requestId);
      
      const updateData = {
        emailSent: emailSent,
        emailSentAt: emailSent ? new Date().toISOString() : null,
        emailResults: {
          patientEmailSent: emailResults.patientEmail.success,
          adminEmailSent: emailResults.adminEmail.success,
          patientEmailError: emailResults.patientEmail.error || null,
          adminEmailError: emailResults.adminEmail.error || null,
          patientEmailMessageId: emailResults.patientEmail.messageId || null,
          adminEmailMessageId: emailResults.adminEmail.messageId || null,
          overallSuccess: overallSuccess,
          lastAttempt: new Date().toISOString()
        },
        updatedAt: new Date().toISOString()
      };

      await updateDoc(requestRef, updateData);
    } catch (updateError) {
      console.error("❌ Error updating consultation request:", updateError);
      console.error("❌ Update error details:", updateError.message);
      // Don't fail the entire request if Firestore update fails
    }

    // Prepare detailed response
    const response = {
      success: overallSuccess,
      requestId,
      emailSent,
      timestamp: new Date().toISOString(),
      results: {
        patientEmail: {
          sent: emailResults.patientEmail.success,
          recipient: patientData.email,
          messageId: emailResults.patientEmail.messageId || null,
          error: emailResults.patientEmail.error || null,
          retryCount: emailResults.patientEmail.retryCount || 0
        },
        adminEmail: {
          sent: emailResults.adminEmail.success,
          recipient: "admin@medcrossing.com",
          messageId: emailResults.adminEmail.messageId || null,
          error: emailResults.adminEmail.error || null,
          retryCount: emailResults.adminEmail.retryCount || 0
        }
      },
      message: overallSuccess 
        ? "VIP appointment request emails processed successfully" 
        : "Failed to send VIP appointment request emails",
      details: emailResults.overall.message || "Email processing completed"
    };


    // Return appropriate status code
    const statusCode = overallSuccess ? 200 : (emailResults.patientEmail.success || emailResults.adminEmail.success ? 207 : 422);
    
    return NextResponse.json(response, { status: statusCode });

  } catch (error) {
    console.error("❌ CRITICAL ERROR in VIP appointment request API:");
    console.error("❌ Error message:", error.message);
    console.error("❌ Error name:", error.name);
    console.error("❌ Error code:", error.code);
    console.error("❌ Full error:", error);
    
    // Check for specific Google API errors
    if (error.message?.includes('googleapis') || error.message?.includes('google')) {
      console.error("❌ Google API related error detected");
    }
    
    // Check for import errors
    if (error.message?.includes('import') || error.message?.includes('require')) {
      console.error("❌ Module import error detected");
    }
    
    const errorResponse = { 
      success: false, 
      error: error.message || "Internal server error",
      details: "Critical error in VIP appointment request processing",
      timestamp: new Date().toISOString(),
      errorType: error.name || "UnknownError",
      stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
    };

    return NextResponse.json(errorResponse, { status: 500 });
  }
}
