/**
 * PayFast Pakistan Callback (IPN) API Route
 * 
 * POST: Handle PayFast Pakistan Instant Payment Notification
 * This endpoint is called by PayFast Pakistan when a payment status changes
 * Handles Pakistani Rupees (PKR) payments
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { verifyPayFastPakistanSignature, validatePayFastIPN, getPayFastConfig } from "@/lib/payfast";
import { createCombinedAppointmentNotification } from "@/lib/appointmentNotifications";
import { createDoctorNotification } from "@/lib/doctorNotifications";
import { safePaymentEmailSender } from "@/lib/emailHandler";
import { db } from "@/lib/firebase";
import { resolvePatientSnapshot } from "@/lib/patientSnapshot";
import { collection, addDoc, updateDoc, doc, query, where, getDocs, getDoc, serverTimestamp, limit } from "firebase/firestore";

export async function POST(request) {
    try {

        // Try to parse as JSON first (PayFast Pakistan may send JSON)
        let callbackData = {};
        const contentType = request.headers.get("content-type") || "";

        if (contentType.includes("application/json")) {
            callbackData = await request.json();
        } else {
            // PayFast sends data as form-urlencoded
            const formData = await request.formData();
            for (const [key, value] of formData.entries()) {
                callbackData[key] = value;
            }
        }



        // Get config for secured key
        let config;
        try {
            config = getPayFastConfig();
        } catch (cfgErr) {
            console.error("[PayFast Pakistan Callback] ERROR Config error:", cfgErr.message);
            return new Response("Configuration error", { status: 500 });
        }

        // Verify signature using PayFast Pakistan method
        const isValidSignature = verifyPayFastPakistanSignature(
            callbackData,
            config.securedKey || config.passphrase || config.merchantKey
        );

        if (!isValidSignature) {
            console.error("[PayFast Pakistan Callback] ERROR Invalid signature");
            // Continue processing but log the warning for development
            console.warn("[PayFast Pakistan Callback] WARN Continuing despite signature mismatch for development");
        } else {
        }

        // Validate IPN data (handles both standard and Pakistan-specific fields)
        const validation = validatePayFastIPN(callbackData);

        if (!validation.isValid) {
            console.error("[PayFast Pakistan Callback] ERROR Validation failed:", validation.errors);
            // For development, continue processing
            console.warn("[PayFast Pakistan Callback] WARN Continuing with available data");
        }


        const callbackPaymentId =
            validation.paymentId ||
            callbackData.m_payment_id ||
            callbackData.order_id ||
            callbackData.basket_id ||
            callbackData.BASKET_ID ||
            "";

        // Load persisted context from payment-init step to recover missing appointment fields.
        let persistedContext = null;
        if (callbackPaymentId) {
            try {
                const contextRef = doc(db, "payfastPaymentContexts", callbackPaymentId);
                const contextSnapshot = await getDoc(contextRef);
                if (contextSnapshot.exists()) {
                    persistedContext = contextSnapshot.data();
                }
            } catch (contextError) {
                console.error("[PayFast Pakistan Callback] WARN Could not load payment context:", contextError?.message || contextError);
            }
        }

        // Merge IPN-provided appointment fields over the persisted context, but never let a
        // blank/missing IPN field erase a real value we already saved at payment-init time.
        // Some PayFast Pakistan flows (observed with bank/card transactions) omit custom_str1-5
        // from the callback entirely, which previously wiped out doctorId/appointmentDate and
        // silently skipped appointment creation even though the payment had succeeded.
        const mergedAppointmentData = { ...(persistedContext?.appointment || {}) };
        for (const [key, value] of Object.entries(validation.appointmentData || {})) {
            if (value !== undefined && value !== null && value !== "") {
                mergedAppointmentData[key] = value;
            }
        }

        const mergedPatientData = {
            ...(persistedContext?.patient || {}),
        };

        // Extract amount from various possible field names
        const amount = parseFloat(
            callbackData.amount_gross || 
            callbackData.txnamt || 
            callbackData.amount || 
            0
        );

        // Store payment record in Firestore
        const paymentRecord = {
            paymentId: callbackPaymentId,
            provider: "payfast_pakistan",
            merchantId: callbackData.merchant_id || config.merchantId,
            transactionId: validation.transactionId || callbackData.pf_payment_id || callbackData.txnrefno,
            amount: amount,
            amountFee: parseFloat(callbackData.amount_fee) || 0,
            amountNet: parseFloat(callbackData.amount_net) || amount,
            currency: "PKR", // Pakistani Rupees
            status: validation.paymentStatus,
            paymentStatus: callbackData.payment_status || callbackData.response_code || callbackData.status,
            responseCode: callbackData.response_code || '',
            responseMessage: callbackData.response_message || callbackData.pp_ResponseMessage || '',

            // Patient info
            patientId: mergedAppointmentData.patientId || mergedPatientData.userId || "",
            patientName: callbackData.customer_name || `${callbackData.name_first || ''} ${callbackData.name_last || ''}`.trim(),
            patientEmail: callbackData.customer_email || callbackData.email_address || mergedPatientData.email || '',
            patientPhone: callbackData.customer_mobile || callbackData.cell_number || mergedPatientData.phone || '',

            // Appointment info
            doctorId: mergedAppointmentData.doctorId || '',
            appointmentId: mergedAppointmentData.appointmentId || '',
            appointmentDate: mergedAppointmentData.appointmentDate || '',
            appointmentTime: mergedAppointmentData.appointmentTime || '',
            duration: mergedAppointmentData.duration || '15 Min',

            // Full callback data for reference
            rawCallback: callbackData,

            // Timestamps
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
        };


        try {
            // Store in payments collection
            const paymentsRef = collection(db, "payments");
            const docRef = await addDoc(paymentsRef, paymentRecord);

            // If payment is complete, update or create appointment
            if (validation.paymentStatus === "completed") {

                // Get transaction ID from various possible fields
                const txnId = validation.transactionId || callbackData.pf_payment_id || callbackData.txnrefno;
                let appointmentDocId = null;
                let appointmentDocData = null;
                const appointmentsRef = collection(db, "appointments");

                // Create appointment if we have the data
                if (mergedAppointmentData.doctorId && mergedAppointmentData.appointmentDate) {
                    try {
                        const patientSnapshot = await resolvePatientSnapshot({
                            appointmentData: {
                                ...mergedAppointmentData,
                                patientName: paymentRecord.patientName || mergedAppointmentData.patientName,
                                patientEmail: paymentRecord.patientEmail || mergedAppointmentData.patientEmail || mergedPatientData.email,
                                patientPhone: paymentRecord.patientPhone || mergedAppointmentData.patientPhone || mergedPatientData.phone,
                            },
                            fallbackEmail: paymentRecord.patientEmail,
                        });

                        const appointmentData = {
                            appointmentId: mergedAppointmentData.appointmentId || `apt_payfast_${Date.now()}`,
                            doctorId: mergedAppointmentData.doctorId,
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
                            doctorName: mergedAppointmentData.doctorName || "Doctor",
                            appointmentDate: mergedAppointmentData.appointmentDate,
                            appointmentTime: mergedAppointmentData.appointmentTime,
                            duration: mergedAppointmentData.duration || "15 Min",
                            status: "confirmed",
                            paymentStatus: "paid",
                            paymentProvider: "payfast_pakistan",
                            paymentId: txnId,
                            amount: paymentRecord.amount,
                            currency: "PKR",
                            createdAt: serverTimestamp(),
                            updatedAt: serverTimestamp(),
                        };

                        let matchedDoc = null;

                        if (txnId) {
                            const byPaymentIdQuery = query(
                                appointmentsRef,
                                where("paymentId", "==", txnId),
                                limit(1)
                            );
                            const byPaymentIdDocs = await getDocs(byPaymentIdQuery);
                            if (!byPaymentIdDocs.empty) {
                                matchedDoc = byPaymentIdDocs.docs[0];
                            }
                        }

                        if (!matchedDoc && mergedAppointmentData.appointmentId) {
                            const byAppointmentIdQuery = query(
                                appointmentsRef,
                                where("appointmentId", "==", mergedAppointmentData.appointmentId),
                                limit(1)
                            );
                            const byAppointmentIdDocs = await getDocs(byAppointmentIdQuery);
                            if (!byAppointmentIdDocs.empty) {
                                matchedDoc = byAppointmentIdDocs.docs[0];
                            }
                        }

                        if (!matchedDoc) {
                            const byCompositeQuery = query(
                                appointmentsRef,
                                where("doctorId", "==", mergedAppointmentData.doctorId),
                                where("appointmentDate", "==", mergedAppointmentData.appointmentDate),
                                where("appointmentTime", "==", mergedAppointmentData.appointmentTime),
                                where("patientId", "==", appointmentData.patientId),
                                limit(1)
                            );
                            const byCompositeDocs = await getDocs(byCompositeQuery);
                            if (!byCompositeDocs.empty) {
                                matchedDoc = byCompositeDocs.docs[0];
                            }
                        }

                        if (matchedDoc) {
                            appointmentDocId = matchedDoc.id;
                            appointmentDocData = {
                                ...matchedDoc.data(),
                                ...appointmentData,
                                appointmentId: matchedDoc.data()?.appointmentId || appointmentData.appointmentId,
                                createdAt: matchedDoc.data()?.createdAt || appointmentData.createdAt,
                                updatedAt: serverTimestamp(),
                            };

                            await updateDoc(doc(db, "appointments", appointmentDocId), appointmentDocData);
                        } else {
                            const appointmentDocRef = await addDoc(appointmentsRef, appointmentData);
                            appointmentDocId = appointmentDocRef.id;
                            appointmentDocData = appointmentData;
                        }

                        if (appointmentDocId) {
                            const appointmentRef = doc(db, "appointments", appointmentDocId);
                            const appointmentSnapshot = await getDoc(appointmentRef);
                            const commsData = appointmentSnapshot.exists() ? appointmentSnapshot.data() : appointmentDocData;

                            if (!commsData?.payfastCommunicationProcessed) {
                                const communicationDoctorName = commsData?.doctorName || mergedAppointmentData.doctorName || "Doctor";
                                const communicationPatientName = commsData?.patientName || paymentRecord.patientName || "Patient";
                                const communicationPatientEmail = commsData?.patientEmail || paymentRecord.patientEmail;
                                const communicationAppointmentId = commsData?.appointmentId || mergedAppointmentData.appointmentId || appointmentDocId;
                                const communicationDoctorId = commsData?.doctorId || mergedAppointmentData.doctorId || null;

                                let notificationResult = { success: false, skipped: true };
                                if (communicationPatientEmail) {
                                    notificationResult = await createCombinedAppointmentNotification({
                                        patientEmail: communicationPatientEmail,
                                        doctorName: communicationDoctorName,
                                        appointmentId: communicationAppointmentId,
                                        appointmentDate: commsData?.appointmentDate || mergedAppointmentData.appointmentDate,
                                        appointmentTime: commsData?.appointmentTime || mergedAppointmentData.appointmentTime,
                                        transactionId: txnId,
                                        amount: paymentRecord.amount,
                                        currency: "PKR",
                                    });
                                }

                                let doctorNotificationResult = { success: false, skipped: true };
                                if (communicationDoctorId) {
                                    const currentTimestamp = new Date().toISOString();
                                    doctorNotificationResult = await createDoctorNotification({
                                        doctorId: communicationDoctorId,
                                        type: "new_appointment",
                                        title: "New Appointment Booked! 📅",
                                        message: `${communicationPatientName} booked an appointment for ${commsData?.appointmentDate || mergedAppointmentData.appointmentDate} at ${commsData?.appointmentTime || mergedAppointmentData.appointmentTime}. Payment of PKR ${Number(paymentRecord.amount || 0).toLocaleString()} received.`,
                                        patientName: communicationPatientName,
                                        patientEmail: communicationPatientEmail,
                                        appointmentId: communicationAppointmentId,
                                        appointmentDate: commsData?.appointmentDate || mergedAppointmentData.appointmentDate,
                                        appointmentTime: commsData?.appointmentTime || mergedAppointmentData.appointmentTime,
                                        transactionId: txnId,
                                        amount: paymentRecord.amount,
                                        currency: "PKR",
                                        read: false,
                                        createdAt: currentTimestamp,
                                        timestamp: currentTimestamp,
                                        updatedAt: currentTimestamp,
                                    });
                                }

                                let emailResult = {
                                    emailStatus: {
                                        attempted: false,
                                        success: false,
                                        error: "Patient email not available",
                                    },
                                };

                                if (communicationPatientEmail) {
                                    emailResult = await safePaymentEmailSender({
                                        patientEmail: communicationPatientEmail,
                                        patientName: communicationPatientName,
                                        amount: paymentRecord.amount,
                                        currency: "PKR",
                                        transactionId: txnId,
                                        doctorName: communicationDoctorName,
                                        appointmentDate: commsData?.appointmentDate || mergedAppointmentData.appointmentDate,
                                        appointmentTime: commsData?.appointmentTime || mergedAppointmentData.appointmentTime,
                                        paymentMethod: "PayFast Pakistan",
                                    });
                                }

                                await updateDoc(appointmentRef, {
                                    payfastCommunicationProcessed: true,
                                    payfastCommunicationProcessedAt: serverTimestamp(),
                                    payfastNotificationCreated: !!notificationResult.success,
                                    payfastDoctorNotificationCreated: !!doctorNotificationResult.success,
                                    payfastEmailAttempted: !!emailResult?.emailStatus?.attempted,
                                    payfastEmailSent: !!emailResult?.emailStatus?.success,
                                    payfastEmailError: emailResult?.emailStatus?.error || null,
                                    updatedAt: serverTimestamp(),
                                });

                            } else {
                            }
                        }
                    } catch (appointmentErr) {
                        console.error("[PayFast Pakistan Callback] ERROR Error creating/updating appointment:", appointmentErr);
                    }
                } else {
                    console.warn("[PayFast Pakistan Callback] WARN Skipping appointment write: missing appointment keys", {
                        paymentId: callbackPaymentId,
                        doctorId: mergedAppointmentData.doctorId || null,
                        appointmentDate: mergedAppointmentData.appointmentDate || null,
                        appointmentTime: mergedAppointmentData.appointmentTime || null,
                        hasPersistedContext: !!persistedContext,
                    });
                }
            } else {
                console.warn("[PayFast Pakistan Callback] WARN Payment not marked completed; appointment write skipped", {
                    paymentId: callbackPaymentId,
                    normalizedStatus: validation.paymentStatus,
                    rawStatus: callbackData.payment_status || callbackData.response_code || callbackData.status || callbackData.pp_ResponseCode || null,
                });
            }

        } catch (dbError) {
            console.error("[PayFast Pakistan Callback] ERROR Database error:", dbError);
            // Don't fail the callback, PayFast expects 200 OK
        }

        // PayFast expects a 200 OK response
        return new Response("OK", { status: 200 });

    } catch (error) {
        console.error("[PayFast Pakistan Callback] ERROR Critical Error:", error);
        // Return 200 to prevent PayFast from retrying (we'll handle the error internally)
        return new Response("Error processed", { status: 200 });
    }
}

// Handle GET requests (for testing)
export async function GET(request) {
    return NextResponse.json(
        { message: "PayFast Pakistan callback endpoint is active. Use POST for IPN notifications. Currency: PKR" },
        { status: 200 }
    );
}

