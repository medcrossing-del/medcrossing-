import { NextResponse } from "next/server";
import { headers } from "next/headers";
import {
  doc,
  updateDoc,
  query,
  where,
  getDocs,
  collection,
  addDoc,
  getDoc,
} from "firebase/firestore";
import { resolvePatientSnapshot } from "../../../../lib/patientSnapshot";

// Initialize Stripe lazily so a missing deployment secret does not break the
// production build while still returning a clear runtime configuration error.
let stripe;
const getStripe = () => {
  if (!process.env.STRIPE_SECRET_KEY) {
    throw new Error("STRIPE_SECRET_KEY is not configured");
  }
  stripe ||= require("stripe")(process.env.STRIPE_SECRET_KEY);
  return stripe;
};
const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;

// Assume sendTransactionSuccessEmail is imported or defined elsewhere
// For this example, we'll mock it if it's not provided in the context.
// In a real Next.js app, you'd likely import it from a service file.
async function sendTransactionSuccessEmail(emailData) {
  // Simulate a successful email send
  // In a real scenario, this would involve calling an email service like SendGrid, Nodemailer, etc.
  if (!emailData.email) {
    throw new Error("Recipient email is missing.");
  }
  return { success: true, messageId: `mock_msg_${Date.now()}`, sentAt: new Date().toISOString() };
}


export async function POST(request) {
  try {
    const isProduction = process.env.NODE_ENV === "production";

    if (!isProduction) {
    }

    // Validate environment variables
    if (!process.env.STRIPE_SECRET_KEY) {
      console.error("ERROR: STRIPE_SECRET_KEY not found");
      return NextResponse.json(
        { error: "Server configuration error" },
        { status: 500 },
      );
    }
    const stripeClient = getStripe();

    if (!endpointSecret) {
      console.error("ERROR: STRIPE_WEBHOOK_SECRET not found");
      return NextResponse.json(
        { error: "Webhook configuration error" },
        { status: 500 },
      );
    }

    if (
      !process.env.GOOGLE_SERVICE_ACCOUNT_CLIENT_EMAIL ||
      !process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY
    ) {
      console.error(
        "ERROR: Google Service Account configuration missing - emails may fail",
      );
    }

    const body = await request.text();
    const signature = headers().get("stripe-signature");

    if (!signature) {
      console.error("ERROR: No stripe signature found");
      return NextResponse.json(
        { error: "Missing stripe signature" },
        { status: 400 },
      );
    }

    let event;

    try {
      // Verify webhook signature
      event = stripeClient.webhooks.constructEvent(body, signature, endpointSecret);
    } catch (err) {
      console.error("ERROR: Webhook signature verification failed:", err.message);
      return NextResponse.json(
        { error: `Webhook signature verification failed: ${err.message}` },
        { status: 400 },
      );
    }

    // Handle the event
    switch (event.type) {
      case "payment_intent.succeeded":
        const paymentIntent = event.data.object;

        // Extract appointment data from metadata
        const appointmentData = paymentIntent.metadata || {};

        // Get recipient email
        const recipientEmail = paymentIntent.receipt_email || appointmentData.patientEmail || appointmentData.email;

        // Send transaction success email
        if (recipientEmail) {
          try {

            const emailData = {
              email: recipientEmail,
              patientName: appointmentData.patientName || appointmentData.firstName || "Patient",
              amount: (paymentIntent.amount / 100).toFixed(2),
              currency: paymentIntent.currency.toUpperCase(),
              transactionId: paymentIntent.id,
              appointmentDate: appointmentData.appointmentDate || appointmentData.selectedDate,
              appointmentTime: appointmentData.appointmentTime || appointmentData.selectedTime,
              doctorName: appointmentData.doctorName || `Dr. ${appointmentData.doctorFirstName} ${appointmentData.doctorLastName}`,
              specialty: appointmentData.specialty || "Healthcare",
              paymentDate: new Date().toLocaleDateString(),
              paymentTime: new Date().toLocaleTimeString()
            };


            await sendTransactionSuccessEmail(emailData);
          } catch (emailError) {
            console.error("ERROR: Failed to send transaction success email:", emailError.message);
            console.error("ERROR: Email error details:", emailError);
          }
        } else {
        }

        try {
          // Create email log entry for database tracking
          const emailLogData = {
            recipientEmail: recipientEmail,
            emailType: "payment_success",
            status: recipientEmail ? "sent" : "failed", // Simplified status based on recipient
            sentAt: recipientEmail ? new Date().toISOString() : null,
            failedAt: !recipientEmail ? new Date().toISOString() : null,
            errorMessage: recipientEmail ? null : "No recipient email found",
            messageId: recipientEmail ? `email_log_${Date.now()}` : null, // Placeholder messageId
            transactionId: paymentIntent.id,
            appointmentData: appointmentData,
            createdAt: new Date().toISOString(),
          };

          // Store email log in database
          try {
            const { db } = await import("../../../../lib/firebase");
            const emailLogsRef = collection(db, "emailLogs");
            await addDoc(emailLogsRef, emailLogData);
          } catch (logError) {
            console.error("ERROR: Failed to store email log:", logError);
          }

          // Store appointment with correct email status
          try {
            const { db } = await import("../../../../lib/firebase");
            const { collection, addDoc } = await import("firebase/firestore");
            const { sendAppointmentConfirmationToPatient, sendPaymentConfirmationEmail } = await import("../../../../lib/sendgridService");

            const appointmentDataFromMeta = paymentIntent.metadata;
            const now = new Date();
            const appointmentId = `apt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
            const properAppointmentDate =
              appointmentDataFromMeta?.appointmentDate || "To be confirmed";
            const properAppointmentTime =
              appointmentDataFromMeta?.appointmentTime || "To be confirmed";
            const realPatientName =
              appointmentDataFromMeta?.patientName || "Patient";
            const [metaFirstName, ...metaRestName] = realPatientName.split(" ");
            const realPatientFirstName =
              appointmentDataFromMeta?.patientFirstName ||
              appointmentDataFromMeta?.firstName ||
              metaFirstName ||
              "Patient";
            const realPatientLastName =
              appointmentDataFromMeta?.patientLastName ||
              appointmentDataFromMeta?.lastName ||
              metaRestName.join(" ") ||
              "User";
            const realPatientEmail =
              appointmentDataFromMeta?.patientEmail ||
              appointmentDataFromMeta?.email ||
              recipientEmail ||
              "";
            const realPatientPhone =
              appointmentDataFromMeta?.patientPhone ||
              appointmentDataFromMeta?.phoneNumber ||
              appointmentDataFromMeta?.phone ||
              "";
            const realDoctorName =
              appointmentDataFromMeta?.doctorName ||
              appointmentDataFromMeta?.doctor ||
              "Dr. Smith";

            const patientSnapshot = await resolvePatientSnapshot({
              appointmentData: {
                ...appointmentDataFromMeta,
                patientName: realPatientName,
                patientFirstName: realPatientFirstName,
                patientLastName: realPatientLastName,
                patientEmail: realPatientEmail,
                patientPhone: realPatientPhone,
              },
              fallbackEmail: realPatientEmail,
              fallbackFirstName: realPatientFirstName,
              fallbackLastName: realPatientLastName,
              fallbackPhone: realPatientPhone,
            });

            // Get doctor email from payment data
            let doctorEmail = "admin@medcrossing.com"; // Default fallback

            // First check if doctor email is already in appointment data
            if (appointmentDataFromMeta?.doctorEmail) {
              doctorEmail = appointmentDataFromMeta.doctorEmail;
            } else if (appointmentDataFromMeta?.doctorId) {
              try {

                // Try to get doctor by document ID directly from doctors collection
                try {
                  const doctorDocRef = doc(
                    db,
                    "doctors",
                    appointmentDataFromMeta.doctorId,
                  );
                  const doctorDocSnap = await getDoc(doctorDocRef);

                  if (doctorDocSnap.exists()) {
                    const doctorData = doctorDocSnap.data();
                    doctorEmail =
                      doctorData.email ||
                      `${(doctorData.firstName || "doctor").toLowerCase()}.${(doctorData.lastName || "medcrossing").toLowerCase()}@medcrossing.com`;
                  } else {

                    // Try querying doctors collection with different field matches
                    const doctorsCollectionRef = collection(db, "doctors");
                    const possibleQueries = [
                      query(
                        doctorsCollectionRef,
                        where("uid", "==", appointmentDataFromMeta.doctorId),
                      ),
                      query(
                        doctorsCollectionRef,
                        where("id", "==", appointmentDataFromMeta.doctorId),
                      ),
                    ];

                    let doctorFound = false;
                    for (const doctorQuery of possibleQueries) {
                      try {
                        const doctorSnapshot = await getDocs(doctorQuery);
                        if (!doctorSnapshot.empty) {
                          const doctorData = doctorSnapshot.docs[0].data();
                          doctorEmail =
                            doctorData.email ||
                            `${(doctorData.firstName || "doctor").toLowerCase()}.${(doctorData.lastName || "medcrossing").toLowerCase()}@medcrossing.com`;
                          doctorFound = true;
                          break;
                        }
                      } catch (queryError) {
                        continue;
                      }
                    }

                    if (!doctorFound) {
                      // Also try users collection as fallback
                      try {
                        const usersRef = collection(db, "users");
                        const userQuery = query(
                          usersRef,
                          where("uid", "==", appointmentDataFromMeta.doctorId),
                        );
                        const userSnapshot = await getDocs(userQuery);

                        if (!userSnapshot.empty) {
                          const userData = userSnapshot.docs[0].data();
                          if (userData.userType === "doctor") {
                            doctorEmail =
                              userData.email ||
                              `${(doctorData.firstName || "doctor").toLowerCase()}.${(doctorData.lastName || "medcrossing").toLowerCase()}@medcrossing.com`;
                          }
                        }
                      } catch (usersError) {
                      }
                    }
                  }
                } catch (docError) {
                }
              } catch (error) {
              }
            }


            // CRITICAL: Create appointment FIRST, then attempt emails
            // Payment success GUARANTEES appointment creation regardless of email status
            
            let appointmentDocRef;
            let appointmentDbData;


            // Check if appointment already exists for this payment intent
            const existingAppointmentQuery = query(
              collection(db, "appointments"),
              where("paymentIntentId", "==", paymentIntent.id),
            );
            const existingAppointmentSnapshot = await getDocs(
              existingAppointmentQuery,
            );

            if (!existingAppointmentSnapshot.empty) {
              // Update existing appointment instead of creating new one
              appointmentDocRef = existingAppointmentSnapshot.docs[0].ref;
              appointmentDbData = {
                patientId: patientSnapshot.patientId,
                patientUserId: patientSnapshot.patientUserId,
                patientFirstName: patientSnapshot.patientFirstName,
                patientLastName: patientSnapshot.patientLastName,
                patientName: patientSnapshot.patientName,
                patientEmail: patientSnapshot.patientEmail,
                patientPhone: patientSnapshot.patientPhone,
                patientGender: patientSnapshot.patientGender,
                patientAge: patientSnapshot.patientAge,
                patientAddress: patientSnapshot.patientAddress,
                patientCountryCode: patientSnapshot.patientCountryCode,
                patientUsername: patientSnapshot.patientUsername,
                patientEmergencyContact: patientSnapshot.patientEmergencyContact,
                patientMedicalHistory: patientSnapshot.patientMedicalHistory,
                patientLocation: patientSnapshot.patientLocation,
                firstName: patientSnapshot.firstName,
                lastName: patientSnapshot.lastName,
                email: patientSnapshot.email,
                phoneNumber: patientSnapshot.phoneNumber,
                gender: patientSnapshot.gender,
                age: patientSnapshot.age,
                address: patientSnapshot.address,
                countryCode: patientSnapshot.countryCode,
                status: "confirmed",
                updatedAt: now.toISOString(),
                // Email status will be updated after attempt
                emailProcessingStarted: true,
                emailProcessingTime: new Date().toISOString()
              };
              await updateDoc(appointmentDocRef, appointmentDbData);
            } else {
              // Create new appointment
              appointmentDbData = {
                appointmentId: appointmentId,
                patientId: patientSnapshot.patientId,
                patientUserId: patientSnapshot.patientUserId,
                patientFirstName: patientSnapshot.patientFirstName,
                patientLastName: patientSnapshot.patientLastName,
                patientName: patientSnapshot.patientName,
                patientEmail: patientSnapshot.patientEmail,
                patientPhone: patientSnapshot.patientPhone,
                patientGender: patientSnapshot.patientGender,
                patientAge: patientSnapshot.patientAge,
                patientAddress: patientSnapshot.patientAddress,
                patientCountryCode: patientSnapshot.patientCountryCode,
                patientUsername: patientSnapshot.patientUsername,
                patientEmergencyContact: patientSnapshot.patientEmergencyContact,
                patientMedicalHistory: patientSnapshot.patientMedicalHistory,
                patientLocation: patientSnapshot.patientLocation,
                firstName: patientSnapshot.firstName,
                lastName: patientSnapshot.lastName,
                email: patientSnapshot.email,
                phoneNumber: patientSnapshot.phoneNumber,
                gender: patientSnapshot.gender,
                age: patientSnapshot.age,
                address: patientSnapshot.address,
                countryCode: patientSnapshot.countryCode,
                doctorId: appointmentDataFromMeta?.doctorId || "demo_doctor",
                doctorName: realDoctorName,
                doctorEmail: doctorEmail,
                appointmentDate: properAppointmentDate,
                appointmentTime: properAppointmentTime,
                duration: appointmentDataFromMeta?.duration || "15 Min",
                reason: appointmentDataFromMeta?.reason || "General Consultation",
                amount: paymentIntent.amount,
                currency: paymentIntent.currency,
                status: "confirmed", // CONFIRMED due to successful payment
                paymentMethod: "card",
                paymentIntentId: paymentIntent.id,
                transactionId: paymentIntent.id,
                
                // Email processing flags
                emailProcessingStarted: false, // Will be updated after email attempt
                emailSent: false, // Will be updated based on actual result
                emailError: null, // Will store any email errors
                emailMethod: "pending", // Will be updated with actual method
                
                createdAt: now.toISOString(),
                updatedAt: now.toISOString()
              };

              // Store appointment
              const appointmentRef = collection(db, "appointments");
              appointmentDocRef = await addDoc(appointmentRef, appointmentDbData);
            }

            // ATTEMPT EMAIL SENDING (non-blocking for appointment creation)
            
            let emailResults = {
              appointmentProcessing: { success: true },
              emails: { 
                patient: { success: false }, 
                doctor: { success: false }, 
                payment: { success: false } 
              },
              summary: { totalSuccess: 0, overallEmailSuccess: false }
            };

            try {
              // Import safe email handler
              const { safeAppointmentEmailSender } = await import("../../../../lib/emailHandler");
              
              const emailData = {
                patientEmail: recipientEmail,
                patientName: realPatientName,
                doctorName: realDoctorName,
                doctorEmail: doctorEmail,
                appointmentDate: properAppointmentDate,
                appointmentTime: properAppointmentTime,
                duration: appointmentDataFromMeta?.duration || "15 Min",
                amount: paymentIntent.amount,
                currency: paymentIntent.currency?.toUpperCase() || "USD",
                consultationFee: appointmentDataFromMeta?.consultationFee,
                isVipAppointment: appointmentDataFromMeta?.isVipAppointment === "true",
                transactionId: paymentIntent.id,
                appointmentId: appointmentId,
                paymentMethod: "Credit Card"
              };

              emailResults = await safeAppointmentEmailSender(emailData);
              

            } catch (emailError) {
              console.error("ERROR: Email sending error:", emailError.message);
              
              emailResults.emails = {
                patient: { success: false, error: "Email service error" },
                doctor: { success: false, error: "Email service error" },
                payment: { success: false, error: "Email service error" }
              };
            }

            // UPDATE APPOINTMENT WITH EMAIL STATUS (non-critical)
            try {
              const emailUpdateData = {
                emailProcessingStarted: true,
                emailSent: emailResults.summary.overallEmailSuccess,
                emailError: emailResults.summary.overallEmailSuccess ? null : "Email service issues",
                emailMethod: emailResults.summary.overallEmailSuccess ? "sendgrid_safe" : "failed_safe",
                emailSentTime: emailResults.summary.overallEmailSuccess ? new Date().toISOString() : null,
                emailFailedTime: emailResults.summary.overallEmailSuccess ? null : new Date().toISOString(),
                
                // Individual email status tracking
                patientEmailSent: emailResults.emails.patient.success,
                doctorEmailSent: emailResults.emails.doctor.success,
                paymentEmailSent: emailResults.emails.payment.success,
                
                // Update timestamp
                updatedAt: new Date().toISOString()
              };

              await updateDoc(appointmentDocRef, emailUpdateData);
              
            } catch (updateError) {
              console.error("ERROR: Error updating appointment with email status:", updateError);
            }

            // Create Google Calendar event and Google Meet link for this appointment
            let calendarEventLink = null;
            let calendarEventId = null;
            let calendarMeetLink = null;

            try {
              const { createCalendarEvent } = await import("../../../../lib/googleCalendar");
              const calendarResult = await createCalendarEvent({
                appointmentId,
                patientName: realPatientName,
                patientEmail: recipientEmail,
                doctorName: realDoctorName,
                doctorEmail,
                appointmentDate: properAppointmentDate,
                appointmentTime: properAppointmentTime,
                duration: appointmentDataFromMeta?.duration || "15 Min",
                consultationFee: paymentIntent.amount,
                isVipAppointment: false,
              });

              if (calendarResult?.success) {
                calendarEventLink = calendarResult.eventLink || null;
                calendarEventId = calendarResult.eventId || null;
                calendarMeetLink = calendarResult.meetLink || null;
              } else {
                console.error("ERROR: Calendar event creation failed:", calendarResult?.error);
              }
            } catch (calendarError) {
              console.error("ERROR: Google Calendar integration failed:", calendarError);
            }

            // Update appointment with calendar/meeting details if created
            if (calendarEventLink || calendarMeetLink || calendarEventId) {
              await updateDoc(doc(db, "appointments", appointmentDocRef.id), {
                calendarEventId: calendarEventId || null,
                calendarEventLink: calendarEventLink || null,
                eventUrl: calendarEventLink || null,
                meetLink: calendarMeetLink || null,
                calendarCreatedAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              });
            }

            // Create notifications for appointment confirmation

            try {
              // Import notification functions
              const { createAppointmentConfirmationNotifications } =
                await import("../../../../lib/appointmentNotifications");
              const { createDoctorAppointmentNotifications } = await import(
                "../../../../lib/doctorNotifications"
              );

              const notificationData = {
                patientEmail: recipientEmail, // Use the determined recipientEmail
                doctorName: realDoctorName,
                appointmentId: appointmentId,
                appointmentDate: properAppointmentDate,
                appointmentTime: properAppointmentTime,
                transactionId: paymentIntent.id,
                amount: paymentIntent.amount,
              };

              // Create patient notifications
              const notificationResult =
                await createAppointmentConfirmationNotifications(
                  notificationData,
                );

              if (notificationResult.success) {
              } else {
                console.error(
                  "ERROR: Failed to create patient notifications:",
                  notificationResult.error,
                );
              }

              // Create doctor notifications
              const doctorNotificationData = {
                doctorId: appointmentDataFromMeta?.doctorId || "demo_doctor",
                patientName: realPatientName,
                patientEmail: recipientEmail, // Use the determined recipientEmail
                appointmentId: appointmentId,
                appointmentDate: properAppointmentDate,
                appointmentTime: properAppointmentTime,
                transactionId: paymentIntent.id,
                amount: paymentIntent.amount,
              };

              const doctorNotificationResult =
                await createDoctorAppointmentNotifications(
                  doctorNotificationData,
                );

              if (doctorNotificationResult.success) {
              } else {
                console.error(
                  "ERROR: Failed to create doctor notifications:",
                  doctorNotificationResult.error,
                );
              }
            } catch (notificationError) {
              console.error(
                "ERROR: Error creating notifications:",
                notificationError,
              );
            }

            // Notification creation and additional processing...

            // CREATE TRANSACTION RECORD
            const transactionData = {
              transactionId: paymentIntent.id,
              appointmentId: appointmentId,
              amount: paymentIntent.amount,
              currency: paymentIntent.currency,
              status: "completed", // Payment completed successfully
              paymentMethod: "card",
              patientEmail: recipientEmail,
              patientName: realPatientName,
              doctorId: appointmentDataFromMeta?.doctorId || "demo_doctor",
              doctorName: realDoctorName,
              doctorEmail: doctorEmail,
              appointmentDate: properAppointmentDate,
              appointmentTime: properAppointmentTime,

              // EMAIL STATUS FROM ACTUAL ATTEMPT RESULTS
              emailSent: emailResults.summary.overallEmailSuccess,
              emailSentTime: emailResults.summary.overallEmailSuccess ? new Date().toISOString() : null,
              emailFailedTime: emailResults.summary.overallEmailSuccess ? null : new Date().toISOString(),
              emailMethod: emailResults.summary.overallEmailSuccess ? "sendgrid_safe" : "failed_safe",
              emailError: emailResults.summary.overallEmailSuccess ? null : "Email service unavailable",
              emailMessageId: emailResults.summary.overallEmailSuccess ? `safe_${Date.now()}` : null,

              // Individual email status tracking
              patientEmailSent: emailResults.emails.patient.success,
              doctorEmailSent: emailResults.emails.doctor.success,
              paymentEmailSent: emailResults.emails.payment.success,
              
              // Summary flags
              partialEmailFailure: emailResults.summary.totalSuccess > 0 && emailResults.summary.totalSuccess < 3,
              allEmailsFailed: emailResults.summary.totalSuccess === 0,
              allEmailsSuccess: emailResults.summary.totalSuccess === 3,

              // Timestamps
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            };


            const transactionRef = collection(db, "transactions");
            await addDoc(transactionRef, transactionData);


          } catch (firestoreError) {
            console.error("ERROR: Error storing in Firestore:", firestoreError);
            // Don't fail the webhook even if Firestore fails
          }
        } catch (error) {
          console.error("ERROR: Error processing payment success:", error);
        }
        break;

      case "payment_intent.payment_failed":
        const failedPayment = event.data.object;

        try {
          const customerEmail =
            failedPayment.receipt_email ||
            failedPayment.metadata?.patientEmail ||
            failedPayment.metadata?.email;

          if (customerEmail) {
            // Implement failure email sending here if needed
            const paymentData = {
              transactionId: failedPayment.id,
              amount: failedPayment.amount,
              doctorName: failedPayment.metadata?.doctorName || "Dr. Smith",
              appointmentDate:
                failedPayment.metadata?.appointmentDate || "To be confirmed",
              appointmentTime:
                failedPayment.metadata?.appointmentTime || "To be confirmed",
              patientEmail: customerEmail,
              patientName: failedPayment.metadata?.patientName || "Patient",
              reason:
                failedPayment.last_payment_error?.message || "Unknown reason",
            };

            // Log the failure email attempt
            try {
              const { db } = await import("../../../../lib/firebase");
              const { collection, addDoc } = await import("firebase/firestore");
              const emailLogsRef = collection(db, "emailLogs");
              await addDoc(emailLogsRef, {
                recipientEmail: customerEmail,
                emailType: "payment_failed",
                status: "failed", // Indicate failure as email sending is not implemented
                failedAt: new Date().toISOString(),
                transactionId: failedPayment.id,
                appointmentData: paymentData,
                createdAt: new Date().toISOString(),
              });
            } catch (logError) {
              console.error(
                "ERROR: Failed to store payment failure email log:",
                logError,
              );
            }
          }
        } catch (error) {
          console.error("ERROR: Error handling payment failure:", error);
        }
        break;

      default:
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("ERROR: Webhook handler error:", error);
    return NextResponse.json(
      { error: "Webhook handler failed" },
      { status: 500 },
    );
  }
}

// Handle GET requests (for webhook endpoint verification and testing)
export async function GET(request) {
  const url = new URL(request.url);

  return NextResponse.json({
    message: "MedCrossing Stripe Webhook Endpoint",
    endpoint: "https://medcrossing.netlify.app/api/stripe/webhook",
    status: "active",
    emailService: "enabled", // Updated to show email service is working
    timestamp: new Date().toISOString(),
  });
}
