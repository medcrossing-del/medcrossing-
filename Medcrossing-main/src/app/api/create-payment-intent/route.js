import { NextResponse } from "next/server";
import { doc, getDoc } from "firebase/firestore";
import { resolvePatientSnapshot } from "../../../lib/patientSnapshot";
import { createCombinedAppointmentNotification } from "../../../lib/appointmentNotifications";
import { createDoctorNotification } from "../../../lib/doctorNotifications";

// Check if we have valid Stripe keys
const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
const hasValidStripeKey =
  stripeSecretKey &&
  stripeSecretKey !== "sk_test_your_stripe_secret_key" &&
  stripeSecretKey.startsWith("sk_");

let stripe = null;
if (hasValidStripeKey) {
  stripe = require("stripe")(stripeSecretKey);
}

function firstNonEmptyString(...values) {
  for (const value of values) {
    if (value === null || value === undefined) {
      continue;
    }

    const trimmed = String(value).trim();
    if (trimmed) {
      return trimmed;
    }
  }

  return "";
}

function maskPhoneForLog(value) {
  const normalized = String(value || "").replace(/[^\d+]/g, "");
  if (!normalized) {
    return "";
  }

  if (normalized.length <= 4) {
    return normalized;
  }

  return `${normalized.slice(0, 4)}***${normalized.slice(-2)}`;
}

function isLikelyPlaceholderPhone(value) {
  const digitsOnly = String(value || "").replace(/\D/g, "");
  if (!digitsOnly) {
    return false;
  }

  return digitsOnly === "1234567890";
}

function normalizePhoneToE164(value, countryCode = "+92") {
  const raw = String(value || "").trim();
  if (!raw || isLikelyPlaceholderPhone(raw)) {
    return null;
  }

  const normalizedCountryCodeRaw = String(countryCode || "+92").replace(/[^\d+]/g, "") || "+92";
  const normalizedCountryCode = normalizedCountryCodeRaw.startsWith("+")
    ? normalizedCountryCodeRaw
    : `+${normalizedCountryCodeRaw.replace(/\+/g, "")}`;
  const countryDigits = normalizedCountryCode.replace(/\D/g, "");

  if (raw.startsWith("+")) {
    const e164 = `+${raw.slice(1).replace(/\D/g, "")}`;
    const digitLength = e164.replace(/\D/g, "").length;
    if (digitLength >= 10 && digitLength <= 15) {
      return e164;
    }
    return null;
  }

  if (raw.startsWith("00")) {
    const e164 = `+${raw.slice(2).replace(/\D/g, "")}`;
    const digitLength = e164.replace(/\D/g, "").length;
    if (digitLength >= 10 && digitLength <= 15) {
      return e164;
    }
    return null;
  }

  const digitsOnly = raw.replace(/\D/g, "");
  if (!digitsOnly) {
    return null;
  }

  // Pakistan local numbers like 03xxxxxxxxx -> +923xxxxxxxxx.
  if (countryDigits === "92") {
    if (digitsOnly.startsWith("92") && digitsOnly.length >= 11 && digitsOnly.length <= 12) {
      return `+${digitsOnly}`;
    }

    if (digitsOnly.startsWith("0") && digitsOnly.length === 11) {
      return `+92${digitsOnly.slice(1)}`;
    }

    if (digitsOnly.length === 10) {
      return `+92${digitsOnly}`;
    }
  }

  const fallbackE164 = `${normalizedCountryCode}${digitsOnly}`;
  const fallbackLength = fallbackE164.replace(/\D/g, "").length;
  if (fallbackLength >= 10 && fallbackLength <= 15) {
    return fallbackE164;
  }

  return null;
}

export async function POST(request) {
  try {

    // Get environment variables
    const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
    const demoMode = process.env.STRIPE_DEMO_MODE === "true";

    if (!stripeSecretKey) {
      console.error("ERROR: Stripe secret key not found");
      return NextResponse.json(
        { error: "Stripe configuration missing" },
        { status: 500 },
      );
    }

    // Parse request body
    const body = await request.json();
    let { amount, currency = "usd" } = body;

    // Enhanced amount validation and fixing

    // Convert string to number if needed
    if (typeof amount === 'string') {
      const parsed = Number(amount);
      if (!isNaN(parsed)) {
        amount = parsed;
      }
    }

    // Apply minimum amount validation with fallback
    if (!amount || isNaN(amount) || amount < 50) {
      
      amount = 5000; // Default to $50
    }

    // Ensure amount is integer (Stripe requires integer cents)
    amount = Math.round(amount);


    // Get appointment data from headers
    const appointmentDataHeader = request.headers.get("X-Appointment-Data");
    let appointmentData = null;

    if (appointmentDataHeader) {
      try {
        appointmentData = JSON.parse(appointmentDataHeader);
      } catch (error) {
        console.error("Error parsing appointment data:", error);
      }
    }

    // Final validation check (should pass now after fixes above)
    if (!amount || typeof amount !== 'number' || amount < 50) {
      console.error("ERROR: CRITICAL: Amount validation failed after fixes:", { 
        amount, 
        type: typeof amount, 
        isNumber: typeof amount === 'number',
        isAtLeastMinimum: amount >= 50,
        body: JSON.stringify(body),
        minimumRequired: 50 
      });
      
      return NextResponse.json(
        { 
          error: "CRITICAL: Amount validation failed after automated fixes.",
          details: {
            received: amount,
            type: typeof amount,
            minimum: 50,
            message: "Please contact support - payment system error",
            errorCode: "AMOUNT_VALIDATION_CRITICAL_FAILURE"
          }
        },
        { status: 400 },
      );
    }


    if (demoMode) {
      // Demo mode - return fake payment intent
      const fakePaymentIntentId = `pi_demo_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const fakeClientSecret = `${fakePaymentIntentId}_client_secret_fake${Math.random().toString(36).substr(2, 16)}`;


      return NextResponse.json({
        client_secret: fakeClientSecret,
        demo_mode: true,
        payment_intent_id: fakePaymentIntentId,
        message: "Demo payment intent created successfully",
      });
    }

    // Real Stripe integration
    const stripe = require("stripe")(stripeSecretKey);

    // Create simplified metadata to avoid 500 character limit
    const patientEmail =
      appointmentData?.patientEmail ||
      appointmentData?.email ||
      "patient@example.com";

    // Get doctor email from appointment data
    let realDoctorEmail = "kill72275@gmail.com"; // Default fallback
    if (appointmentData?.doctorEmail) {
      realDoctorEmail = appointmentData.doctorEmail;
    }

    // Get proper appointment date and time for metadata (prioritize selected values)
    const metadataAppointmentDate = appointmentData?.selectedDate || appointmentData?.appointmentDate || appointmentData?.dateTime || "unknown";
    const metadataAppointmentTime = appointmentData?.selectedTime || appointmentData?.appointmentTime || appointmentData?.time || "unknown";

    const simplifiedMetadata = {
      doctorId: appointmentData?.doctorId || "unknown",
      doctorEmail: realDoctorEmail, // Add doctor email to metadata
      patientEmail: patientEmail,
      patientName: appointmentData?.patientName || "Patient",
      doctorName:
        appointmentData?.doctorName || appointmentData?.doctor || "Dr. Smith",
      appointmentDate: metadataAppointmentDate,
      appointmentTime: metadataAppointmentTime,
      reason: appointmentData?.reason || "General Consultation", // Add reason field
      amount: amount,
      consultationFee: appointmentData?.consultationFee ?? "",
      isVipAppointment: String(!!appointmentData?.isVipAppointment),
      demo_mode: "false",
    };


    const paymentIntent = await stripe.paymentIntents.create({
      amount: parseInt(amount),
      currency: currency,
      automatic_payment_methods: {
        enabled: true,
      },
      receipt_email: patientEmail,
      metadata: simplifiedMetadata,
    });



    return NextResponse.json({
      client_secret: paymentIntent.client_secret,
      demo_mode: false,
      payment_intent_id: paymentIntent.id,
      message: "Payment intent created successfully",
    });
  } catch (error) {
    console.error("ERROR: Payment intent creation failed:", error);
    return NextResponse.json(
      {
        error: error.message || "Failed to create payment intent",
        details: "Please check your payment information and try again.",
      },
      { status: 500 },
    );
  }
}

// Handle payment completion and store appointment data
export async function PUT(request) {
  try {

    const body = await request.json();
    const {
      payment_intent_id,
      payment_id,
      bill_reference,
      status,
      payment_provider,
      appointmentData: appointmentDataFromBody,
    } = body;
    const idempotencyKey = request.headers.get("Idempotency-Key") || null;
    const resolvedPaymentId =
      payment_id || bill_reference || appointmentDataFromBody?.paymentId || null;
    const resolvedPaymentIntentId =
      payment_intent_id || resolvedPaymentId || `payfast_${Date.now()}`;

    if (idempotencyKey) {
    }

    if (status === "succeeded") {
      // Prefer JSON body for appointment payload. Keep header fallback for backward compatibility.
      const appointmentDataHeader = request.headers.get("X-Appointment-Data");
      let appointmentData =
        appointmentDataFromBody && typeof appointmentDataFromBody === "object"
          ? appointmentDataFromBody
          : null;

      // Initialize Firebase (import dynamically to avoid SSR issues)
      const { db } = await import("../../../lib/firebase");
      const {
        collection,
        addDoc,
        updateDoc,
        doc,
        query,
        where,
        getDocs,
        getDoc,
        limit,
      } = await import("firebase/firestore");

      let payfastContext = null;

      if (!appointmentData && appointmentDataHeader) {
        try {
          appointmentData = JSON.parse(appointmentDataHeader);
        } catch (error) {
          console.error("Error parsing appointment data:", error);
        }
      }

      if (payment_provider === "payfast_pakistan" && resolvedPaymentId) {
        try {
          const contextRef = doc(db, "payfastPaymentContexts", resolvedPaymentId);
          const contextSnapshot = await getDoc(contextRef);
          if (contextSnapshot.exists()) {
            payfastContext = contextSnapshot.data();
          }
        } catch (contextError) {
          console.error(
            "[Payment Completion] Error fetching PayFast context:",
            contextError,
          );
        }
      }

      if (
        (!appointmentData || typeof appointmentData !== "object") &&
        payfastContext
      ) {
        const contextAppointment = payfastContext.appointment || {};
        const contextPatient = payfastContext.patient || {};
        const reconstructedPatientName =
          `${contextPatient.firstName || ""} ${contextPatient.lastName || ""}`.trim();

        appointmentData = {
          doctorId: contextAppointment.doctorId || "",
          doctorName: contextAppointment.doctorName || "",
          appointmentId: contextAppointment.appointmentId || "",
          appointmentDate: contextAppointment.appointmentDate || "",
          appointmentTime: contextAppointment.appointmentTime || "",
          duration: contextAppointment.duration || "15 Min",
          patientEmail: contextPatient.email || "",
          patientPhone: contextPatient.phone || "",
          patientId: contextPatient.userId || "",
          patientFirstName: contextPatient.firstName || "",
          patientLastName: contextPatient.lastName || "",
          patientName: reconstructedPatientName,
          paymentId: payfastContext.paymentId || resolvedPaymentId,
          amount: payfastContext.amount,
          amountPkr: payfastContext.amount,
          currency: payfastContext.currency || "PKR",
        };
      }

      if (appointmentData && payfastContext) {
        const contextAppointment = payfastContext.appointment || {};
        const contextPatient = payfastContext.patient || {};

        appointmentData.doctorId =
          appointmentData.doctorId || contextAppointment.doctorId || "";
        appointmentData.doctorName =
          appointmentData.doctorName || contextAppointment.doctorName || "";
        appointmentData.appointmentDate =
          appointmentData.appointmentDate ||
          appointmentData.selectedDate ||
          contextAppointment.appointmentDate ||
          "";
        appointmentData.appointmentTime =
          appointmentData.appointmentTime ||
          appointmentData.selectedTime ||
          contextAppointment.appointmentTime ||
          "";
        appointmentData.duration =
          appointmentData.duration || contextAppointment.duration || "15 Min";
        appointmentData.patientEmail =
          appointmentData.patientEmail || appointmentData.email || contextPatient.email || "";
        const mergedPhone = firstNonEmptyString(
          appointmentData.patientPhone,
          appointmentData.phoneNumber,
          appointmentData.mobileNumber,
          appointmentData.phone,
          contextPatient.phone,
          contextPatient.phoneNumber,
          contextPatient.mobileNumber,
        );
        if (mergedPhone) {
          appointmentData.patientPhone = mergedPhone;
          appointmentData.phoneNumber = appointmentData.phoneNumber || mergedPhone;
        }
        appointmentData.patientCountryCode =
          appointmentData.patientCountryCode ||
          appointmentData.countryCode ||
          contextPatient.countryCode ||
          "+92";
        appointmentData.countryCode =
          appointmentData.countryCode || appointmentData.patientCountryCode;
        appointmentData.patientFirstName =
          appointmentData.patientFirstName || appointmentData.firstName || contextPatient.firstName || "";
        appointmentData.patientLastName =
          appointmentData.patientLastName || appointmentData.lastName || contextPatient.lastName || "";
        appointmentData.paymentId =
          appointmentData.paymentId || payfastContext.paymentId || resolvedPaymentId;
      }

      if (!appointmentData || typeof appointmentData !== "object") {
        console.error("[Payment Completion] Missing appointment context for successful payment:", {
          payment_intent_id: resolvedPaymentIntentId,
          payment_id: resolvedPaymentId,
          payment_provider,
          hasBodyAppointmentData: !!appointmentDataFromBody,
          hasHeaderAppointmentData: !!appointmentDataHeader,
          hasPayfastContext: !!payfastContext,
          idempotencyKey,
        });
        return NextResponse.json(
          {
            success: false,
            error: "Missing appointment context. Appointment could not be confirmed.",
            paymentIntentId: resolvedPaymentIntentId,
          },
          { status: 400 },
        );
      }

      // Get current timestamp
      const now = new Date();
      const appointmentId = `apt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      let finalAppointmentId = appointmentId;

      // Get real patient data from localStorage user data
      let realPatientFirstName = "Patient";
      let realPatientLastName = "User";
      let realPatientName = "Patient User";
      let realPatientEmail = "patient@example.com";
      let realPatientPhone = "";
      let realPatientPhoneSource = "none";

      // Try to get real patient data from various sources
      if (appointmentData?.patientFirstName && appointmentData?.patientLastName) {
        realPatientFirstName = appointmentData.patientFirstName;
        realPatientLastName = appointmentData.patientLastName;
        realPatientName = `${realPatientFirstName} ${realPatientLastName}`;
      } else if (appointmentData?.firstName && appointmentData?.lastName) {
        realPatientFirstName = appointmentData.firstName;
        realPatientLastName = appointmentData.lastName;
        realPatientName = `${realPatientFirstName} ${realPatientLastName}`;
      } else if (appointmentData?.patientName && appointmentData.patientName !== "undefined undefined") {
        realPatientName = appointmentData.patientName;
        const nameParts = realPatientName.split(' ');
        realPatientFirstName = nameParts[0] || "Patient";
        realPatientLastName = nameParts[1] || "User";
      }

      if (appointmentData?.patientEmail) {
        realPatientEmail = appointmentData.patientEmail;
      } else if (appointmentData?.email) {
        realPatientEmail = appointmentData.email;
      }

      const phoneCountryCode =
        firstNonEmptyString(
          appointmentData?.patientCountryCode,
          appointmentData?.countryCode,
          payfastContext?.patient?.countryCode,
          "+92",
        ) || "+92";
      const phoneCandidates = [
        { source: "payload.patientPhone", value: appointmentData?.patientPhone },
        { source: "payload.phoneNumber", value: appointmentData?.phoneNumber },
        { source: "payload.mobileNumber", value: appointmentData?.mobileNumber },
        { source: "payload.phone", value: appointmentData?.phone },
        { source: "context.patient.phone", value: payfastContext?.patient?.phone },
        { source: "context.patient.phoneNumber", value: payfastContext?.patient?.phoneNumber },
        { source: "context.patient.mobileNumber", value: payfastContext?.patient?.mobileNumber },
      ];

      for (const candidate of phoneCandidates) {
        const normalized = normalizePhoneToE164(candidate.value, phoneCountryCode);
        if (normalized) {
          realPatientPhone = normalized;
          realPatientPhoneSource = candidate.source;
          break;
        }
      }

      if (!realPatientPhone) {
        console.warn("[Payment Completion] No valid patient phone available", {
          payment_intent_id: resolvedPaymentIntentId,
          payment_id: resolvedPaymentId,
          source: realPatientPhoneSource,
        });
      }

      // Get real doctor data by fetching from Firestore
      let realDoctorName = "Dr. Smith";
      let realDoctorSpecialty = "General Practice";
      let realDoctorEmail = "doctor@example.com"; // Initialize doctor email

      try {
        if (appointmentData?.doctorId) {
          const doctorRef = doc(db, "doctors", appointmentData.doctorId);
          const doctorSnap = await getDoc(doctorRef);

          if (doctorSnap.exists()) {
            const doctorData = doctorSnap.data();
            realDoctorName = `Dr. ${doctorData.firstName} ${doctorData.lastName}`;
            realDoctorSpecialty = doctorData.specialization || "General Practice";
            realDoctorEmail = doctorData.email || "doctor@example.com"; // Get doctor's email
          } else {
          }
        }
      } catch (error) {
        console.error("ERROR: Error fetching doctor data:", error);
      }

      // Fallback to appointment data if doctor fetch failed
      if (realDoctorName === "Dr. Smith") {
        if (appointmentData?.doctorName && appointmentData.doctorName !== "Dr. Smith") {
          realDoctorName = appointmentData.doctorName;
        } else if (appointmentData?.doctor && appointmentData.doctor !== "Dr. Smith") {
          realDoctorName = appointmentData.doctor;
        }
      }
      // Fallback for doctor email if not fetched from Firestore
      if (realDoctorEmail === "doctor@example.com") {
        if (appointmentData?.doctorEmail) {
          realDoctorEmail = appointmentData.doctorEmail;
        }
      }


      // Get proper appointment date and time (prioritize selectedDate/selectedTime from form)
      const properAppointmentDate = appointmentData?.selectedDate || appointmentData?.appointmentDate || appointmentData?.dateTime || now.toISOString().split('T')[0];
      const properAppointmentTime = appointmentData?.selectedTime || appointmentData?.appointmentTime || appointmentData?.time || "11:00 AM";
      const properDuration = "15 Min"; // Always 15 minutes as per requirement




      const patientSnapshot = await resolvePatientSnapshot({
        appointmentData: {
          ...appointmentData,
          patientFirstName: realPatientFirstName,
          patientLastName: realPatientLastName,
          patientName: realPatientName,
          patientEmail: realPatientEmail,
          patientPhone: realPatientPhone,
          phoneNumber: realPatientPhone,
          patientCountryCode:
            appointmentData?.patientCountryCode || appointmentData?.countryCode || "+92",
          countryCode:
            appointmentData?.countryCode || appointmentData?.patientCountryCode || "+92",
        },
        fallbackEmail: realPatientEmail,
        fallbackFirstName: realPatientFirstName,
        fallbackLastName: realPatientLastName,
        fallbackPhone: realPatientPhone,
      });

      const finalNormalizedPatientPhone = normalizePhoneToE164(
        patientSnapshot?.patientPhone || patientSnapshot?.phoneNumber || realPatientPhone,
        patientSnapshot?.patientCountryCode || patientSnapshot?.countryCode || "+92",
      );


      const stablePatientId = patientSnapshot.patientId || `patient_${Date.now()}`;

      // CRITICAL: Store appointment only when payment succeeds - transaction will be created by webhook
      // Email failures should NOT prevent appointment creation
      try {
        
        // STEP 1: Create appointment first (priority)
        const appointmentDocData = {
          appointmentId: appointmentId,
          patientId: stablePatientId,
          patientUserId: patientSnapshot.patientUserId,
          patientFirstName: patientSnapshot.patientFirstName,
          patientLastName: patientSnapshot.patientLastName,
          patientName: patientSnapshot.patientName,
          patientEmail: patientSnapshot.patientEmail,
          patientPhone: finalNormalizedPatientPhone,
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
          phoneNumber: finalNormalizedPatientPhone,
          gender: patientSnapshot.gender,
          age: patientSnapshot.age,
          address: patientSnapshot.address,
          countryCode: patientSnapshot.countryCode,
          doctorId: appointmentData?.doctorId || "default_doctor",
          doctorName: realDoctorName,
          doctorEmail: realDoctorEmail,
          appointmentDate: properAppointmentDate,
          appointmentTime: properAppointmentTime,
          duration: properDuration,
          reason: appointmentData?.reason || "General Consultation",
          paymentStatus: status, // 'succeeded'
          paymentId: resolvedPaymentId || appointmentData?.paymentId || null,
          paymentIntentId: resolvedPaymentIntentId,
          transactionId: resolvedPaymentIntentId,
          amount: appointmentData?.amount || appointmentData?.amountPkr || 5000,
          amountPkr: appointmentData?.amountPkr,
          currency: (appointmentData?.currency || (payment_provider === "payfast_pakistan" ? "PKR" : "usd")).toUpperCase(),
          consultationFee: appointmentData?.consultationFee,
          isVipAppointment: appointmentData?.isVipAppointment === true,
          paymentProvider: payment_provider || "stripe",
          
          // EMAIL STATUS - Always set positive for appointment creation
          emailAttempted: false, // Will be set to true after email attempt
          emailSent: false, // Will be updated based on actual result
          emailError: null, // Will store any email errors
          emailMethod: "pending", // Will be updated with actual method
          
          // Timestamps
          createdAt: now.toISOString(),
          updatedAt: now.toISOString(),
          
          // Status
          status: "confirmed", // Appointment confirmed due to successful payment
          bookingMethod: "online_payment"
        };

        const appointmentRef = collection(db, "appointments");
        const existingByPaymentIntentQuery = query(
          appointmentRef,
          where("paymentIntentId", "==", resolvedPaymentIntentId),
          limit(1),
        );
        const existingByPaymentIntent = await getDocs(existingByPaymentIntentQuery);

        let appointmentDoc;
        if (!existingByPaymentIntent.empty) {
          const existingDoc = existingByPaymentIntent.docs[0];
          appointmentDoc = doc(db, "appointments", existingDoc.id);
          finalAppointmentId = existingDoc.data()?.appointmentId || existingDoc.id;

          await updateDoc(appointmentDoc, {
            ...appointmentDocData,
            appointmentId: finalAppointmentId,
            createdAt: existingDoc.data()?.createdAt || appointmentDocData.createdAt,
            updatedAt: now.toISOString(),
          });

        } else {
          let existingCompositeDoc = null;
          if (appointmentData?.doctorId && properAppointmentDate && properAppointmentTime && stablePatientId) {
            const existingCompositeQuery = query(
              appointmentRef,
              where("doctorId", "==", appointmentData.doctorId),
              where("appointmentDate", "==", properAppointmentDate),
              where("appointmentTime", "==", properAppointmentTime),
              where("patientId", "==", stablePatientId),
              limit(1),
            );

            const existingCompositeSnapshot = await getDocs(existingCompositeQuery);
            if (!existingCompositeSnapshot.empty) {
              existingCompositeDoc = existingCompositeSnapshot.docs[0];
            }
          }

          if (existingCompositeDoc) {
            appointmentDoc = doc(db, "appointments", existingCompositeDoc.id);
            finalAppointmentId = existingCompositeDoc.data()?.appointmentId || existingCompositeDoc.id;

            await updateDoc(appointmentDoc, {
              ...appointmentDocData,
              appointmentId: finalAppointmentId,
              paymentIntentId: resolvedPaymentIntentId,
              transactionId: resolvedPaymentIntentId,
              createdAt: existingCompositeDoc.data()?.createdAt || appointmentDocData.createdAt,
              updatedAt: now.toISOString(),
            });

          } else {
            appointmentDoc = await addDoc(appointmentRef, appointmentDocData);
            finalAppointmentId = appointmentId;
          }
        }


        // STEP 2: Attempt to send emails (non-blocking)
        
        // Import safe email handler
        let emailResults = {
          appointmentProcessing: { success: true },
          emails: { patient: { success: false }, doctor: { success: false }, payment: { success: false } },
          summary: { totalSuccess: 0, overallEmailSuccess: false }
        };

        try {
          const { safeAppointmentEmailSender } = await import("../../../lib/emailHandler");
          
          const emailData = {
            patientEmail: realPatientEmail,
            patientName: realPatientName,
            doctorName: realDoctorName,
            doctorEmail: realDoctorEmail,
            appointmentDate: properAppointmentDate,
            appointmentTime: properAppointmentTime,
            duration: properDuration,
            amount: appointmentData?.amount || appointmentData?.amountPkr || 5000,
            currency: (
              appointmentData?.currency ||
              (payment_provider === "payfast_pakistan" ? "PKR" : "USD")
            ).toUpperCase(),
            consultationFee: appointmentData?.consultationFee,
            isVipAppointment: appointmentData?.isVipAppointment,
            transactionId: resolvedPaymentIntentId,
            appointmentId: finalAppointmentId,
            paymentMethod: appointmentData?.paymentMethod || (payment_provider === "payfast_pakistan" ? "PayFast Pakistan" : "Credit Card")
          };

          emailResults = await safeAppointmentEmailSender(emailData);
          

        } catch (emailError) {
          console.error("ERROR: Email sending error:", emailError.message);
        }

        // STEP 3: Update appointment with email status
        try {
          const emailUpdateData = {
            emailAttempted: true,
            emailSent: emailResults.summary.overallEmailSuccess,
            emailError: emailResults.summary.overallEmailSuccess ? null : "Email service unavailable",
            emailMethod: emailResults.summary.overallEmailSuccess ? "sendgrid" : "failed",
            emailSentTime: emailResults.summary.overallEmailSuccess ? new Date().toISOString() : null,
            emailFailedTime: emailResults.summary.overallEmailSuccess ? null : new Date().toISOString(),
            
            // Individual email tracking
            patientEmailSent: emailResults.emails.patient.success,
            doctorEmailSent: emailResults.emails.doctor.success,
            paymentEmailSent: emailResults.emails.payment.success,
            
            updatedAt: new Date().toISOString()
          };

          await updateDoc(appointmentDoc, emailUpdateData);
          
        } catch (updateError) {
          console.error("ERROR: Error updating appointment with email status:", updateError);
          // Don't fail the appointment creation for this
        }

        // STEP 4: Create notifications (idempotent) for patient + doctor
        try {
          const appointmentSnapshot = await getDoc(appointmentDoc);
          const appointmentRecord = appointmentSnapshot.exists()
            ? appointmentSnapshot.data()
            : appointmentDocData;

          if (!appointmentRecord?.payfastCommunicationProcessed) {
            const notificationPayload = {
              patientEmail: appointmentRecord?.patientEmail || realPatientEmail,
              doctorName: appointmentRecord?.doctorName || realDoctorName,
              appointmentId:
                appointmentRecord?.appointmentId || finalAppointmentId,
              appointmentDate:
                appointmentRecord?.appointmentDate || properAppointmentDate,
              appointmentTime:
                appointmentRecord?.appointmentTime || properAppointmentTime,
              transactionId:
                appointmentRecord?.transactionId || resolvedPaymentIntentId,
              amount: appointmentRecord?.amount || appointmentData?.amount || appointmentData?.amountPkr || 0,
              currency:
                appointmentRecord?.currency ||
                appointmentData?.currency ||
                (payment_provider === "payfast_pakistan" ? "PKR" : "USD"),
            };

            const patientNotificationResult =
              await createCombinedAppointmentNotification(notificationPayload);

            let doctorNotificationResult = { success: false, skipped: true };
            if (appointmentRecord?.doctorId) {
              const currentTimestamp = new Date().toISOString();
              doctorNotificationResult = await createDoctorNotification({
                doctorId: appointmentRecord.doctorId,
                type: "new_appointment",
                title: "New Appointment Booked! 📅",
                message: `${appointmentRecord?.patientName || realPatientName} booked an appointment for ${notificationPayload.appointmentDate} at ${notificationPayload.appointmentTime}. Payment of ${String(notificationPayload.currency || "PKR").toUpperCase()} ${Number(notificationPayload.amount || 0).toLocaleString()} received.`,
                patientName: appointmentRecord?.patientName || realPatientName,
                patientEmail: notificationPayload.patientEmail,
                appointmentId: notificationPayload.appointmentId,
                appointmentDate: notificationPayload.appointmentDate,
                appointmentTime: notificationPayload.appointmentTime,
                transactionId: notificationPayload.transactionId,
                amount: notificationPayload.amount,
                currency: notificationPayload.currency,
                read: false,
                createdAt: currentTimestamp,
                timestamp: currentTimestamp,
                updatedAt: currentTimestamp,
              });
            }

            await updateDoc(appointmentDoc, {
              payfastCommunicationProcessed: true,
              payfastCommunicationProcessedAt: new Date().toISOString(),
              payfastNotificationCreated: !!patientNotificationResult?.success,
              payfastDoctorNotificationCreated: !!doctorNotificationResult?.success,
              updatedAt: new Date().toISOString(),
            });
          }
        } catch (notificationError) {
          console.error("ERROR: Error creating appointment notifications:", notificationError);
        }

        
      } catch (appointmentError) {
        console.error("ERROR: CRITICAL ERROR: Failed to create appointment despite successful payment:", appointmentError);
        
        // This is a critical error - payment succeeded but appointment failed
        // Log this for manual intervention
        try {
          const { db } = await import("../../../lib/firebase");
          const { collection, addDoc } = await import("firebase/firestore");
          
          const errorLogRef = collection(db, "criticalErrors");
          await addDoc(errorLogRef, {
            type: "payment_success_appointment_failure",
            paymentIntentId: resolvedPaymentIntentId,
            paymentId: resolvedPaymentId,
            appointmentData: appointmentData,
            error: appointmentError.message,
            timestamp: new Date().toISOString(),
            status: "requires_manual_intervention"
          });
          
        } catch (logError) {
          console.error("ERROR: Failed to log critical error:", logError);
        }

        return NextResponse.json({
          error: "Payment processed but appointment creation failed. Please contact support.",
          paymentIntentId: resolvedPaymentIntentId,
          supportNeeded: true
        }, { status: 500 });
      }

      // Doctor email is already defined above as realDoctorEmail


      return NextResponse.json({
        success: true,
        appointmentId: finalAppointmentId,
        transactionId: resolvedPaymentIntentId,
        amount: 5000,
        message: "Payment completion processed, appointment will be created by webhook"
      });
    }

    return NextResponse.json({
      success: true,
      message: "Payment status updated",
    });
  } catch (error) {
    console.error("ERROR: Payment completion error:", error);
    return NextResponse.json(
      {
        error: error.message || "Failed to process payment completion",
      },
      { status: 500 },
    );
  }
}
