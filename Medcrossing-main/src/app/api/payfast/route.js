/**
 * PayFast Pakistan Payment API Route
 * 
 * POST: Initialize a PayFast Pakistan payment and return form data for redirect
 * Handles Pakistani Rupees (PKR) payments
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { buildPayFastPaymentData, getPayFastConfig } from "@/lib/payfast";
import { db } from "@/lib/firebase";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";

/**
 * Extract the real client IP from various headers (works on Netlify, Vercel, etc.)
 */
function getClientIp(request) {
    const headers = [
        "x-nf-client-connection-ip",  // Netlify specific - most reliable
        "x-real-ip",                    // Common proxy header
        "cf-connecting-ip",             // Cloudflare
        "x-forwarded-for",             // Standard proxy
        "x-client-ip",                 // General purpose
    ];

    for (const header of headers) {
        const value = request.headers.get(header);
        if (value) {
            // x-forwarded-for can have multiple IPs, take the first (original client)
            const ip = value.split(",")[0].trim();
            if (ip && ip !== "::1" && ip !== "::ffff:127.0.0.1") {
                return ip;
            }
        }
    }
    return "39.40.0.1"; // Fallback to a Pakistani IP range for gateway compatibility
}

/**
 * Fetch access token with retry logic
 */
async function fetchAccessTokenWithRetry(config, params, maxRetries = 2) {
    let lastError = null;
    let lastResponse = null;

    for (let attempt = 1; attempt <= maxRetries + 1; attempt++) {
        try {

            const tokenFormData = new URLSearchParams();
            tokenFormData.append("MERCHANT_ID", String(config.merchantId));
            tokenFormData.append("SECURED_KEY", String(config.securedKey || config.merchantKey));
            tokenFormData.append("TXNAMT", String(params.txnamt));
            tokenFormData.append("BASKET_ID", String(params.basketId));
            tokenFormData.append("CURRENCY_CODE", String(params.currencyCode));
            tokenFormData.append("SUCCESS_URL", String(params.successUrl));
            tokenFormData.append("FAILURE_URL", String(params.failureUrl));
            tokenFormData.append("CHECKOUT_URL", String(params.checkoutUrl));
            tokenFormData.append("CUSTOMER_EMAIL_ADDRESS", String(params.customerEmail || ""));
            tokenFormData.append("CUSTOMER_MOBILE_NO", String(params.customerMobile || ""));
            tokenFormData.append("TXNDESC", String(params.txnDesc || "Payment"));
            tokenFormData.append("ORDER_DATE", String(params.orderDate));
            tokenFormData.append("customer_ip", String(params.customerIp));

            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), 15000);

            const tokenResponse = await fetch(config.tokenApiUrl, {
                method: "POST",
                headers: {
                    "Content-Type": "application/x-www-form-urlencoded",
                },
                body: tokenFormData.toString(),
                signal: controller.signal,
            });
            clearTimeout(timeout);

            const tokenRaw = await tokenResponse.text();

            let tokenParsed = null;
            try {
                tokenParsed = JSON.parse(tokenRaw);
            } catch {
                tokenParsed = { raw: tokenRaw };
            }

            const accessToken =
                tokenParsed?.ACCESS_TOKEN ||
                tokenParsed?.access_token ||
                tokenParsed?.accessToken ||
                tokenParsed?.token ||
                tokenParsed?.AccessToken ||
                null;

            if (accessToken) {
                return { accessToken, tokenParsed, status: tokenResponse.status };
            }

            lastResponse = { tokenParsed, status: tokenResponse.status, raw: tokenRaw };

            // Check for "temporarily locked" or similar gateway errors
            const rawLower = tokenRaw.toLowerCase();
            if (rawLower.includes("locked") || rawLower.includes("blocked") || rawLower.includes("suspended")) {
                console.error("[PayFast Pakistan] \u26A0\uFE0F Account appears locked/blocked. Gateway response:", tokenRaw.substring(0, 300));
                return { accessToken: null, tokenParsed, status: tokenResponse.status, gatewayError: "ACCOUNT_LOCKED", raw: tokenRaw };
            }

            console.warn("[PayFast Pakistan] \u26A0\uFE0F No token in response, attempt " + attempt);

        } catch (err) {
            lastError = err;
            console.error("[PayFast Pakistan] \u274C Token API error on attempt " + attempt + ":", err.message);
            if (attempt <= maxRetries) {
                await new Promise(resolve => setTimeout(resolve, 1000 * attempt));
            }
        }
    }

    return { accessToken: null, error: lastError?.message, lastResponse };
}

export async function POST(request) {
    try {

        // Log environment presence

        const requestBody = await request.json();

        const {
            amount,
            amountPkr,
            itemName,
            itemDescription,
            patient = {},
            appointment = {},
        } = requestBody;

        const paymentAmount = amountPkr || amount;

        if (!paymentAmount || typeof paymentAmount !== "number" || paymentAmount <= 0) {
            return NextResponse.json(
                { ok: false, error: "'amount' must be a positive number in PKR." },
                { status: 400 }
            );
        }

        if (!itemName || typeof itemName !== "string") {
            return NextResponse.json(
                { ok: false, error: "'itemName' is required for PayFast payments." },
                { status: 400 }
            );
        }

        const paymentId = "MC-PF-" + Date.now() + "-" + Math.random().toString(36).substr(2, 9);
        const customerIp = getClientIp(request);


        let config;
        try {
            config = getPayFastConfig();
        } catch (cfgErr) {
            console.error("[PayFast Pakistan] \u274C Config error:", cfgErr.message);
            return NextResponse.json(
                { ok: false, error: cfgErr.message },
                { status: 500 }
            );
        }


        // Build payment data
        let paymentResult;
        try {
            paymentResult = buildPayFastPaymentData({
                amount: paymentAmount,
                itemName,
                itemDescription: itemDescription || "Doctor appointment on " + (appointment.appointmentDate || "scheduled date"),
                paymentId,
                patient: {
                    firstName: patient.firstName || patient.patientFirstName || "",
                    lastName: patient.lastName || patient.patientLastName || "",
                    email: patient.email || patient.patientEmail || "",
                    phone: patient.phone || patient.patientPhone || "",
                    userId: patient.userId || patient.patientId || "",
                },
                appointment: {
                    doctorId: appointment.doctorId || "",
                    appointmentDate: appointment.appointmentDate || appointment.selectedDate || "",
                    appointmentTime: appointment.appointmentTime || appointment.selectedTime || "",
                    appointmentId: appointment.appointmentId || "",
                    duration: appointment.duration || "15 Min",
                },
            });
        } catch (buildError) {
            console.error("[PayFast Pakistan] \u274C Payment data build error:", buildError);
            return NextResponse.json(
                { ok: false, error: "Failed to build payment data: " + buildError.message },
                { status: 400 }
            );
        }

        // Fetch access token from PayFast gateway with retry
        const tokenResult = await fetchAccessTokenWithRetry(config, {
            txnamt: paymentResult.paymentData.TXNAMT || String(paymentAmount),
            basketId: paymentResult.paymentData.BASKET_ID || paymentId,
            currencyCode: paymentResult.paymentData.CURRENCY_CODE || "PKR",
            successUrl: config.returnUrl,
            failureUrl: config.cancelUrl,
            checkoutUrl: config.notifyUrl,
            customerEmail: patient.email || patient.patientEmail || "",
            customerMobile: patient.phone || patient.patientPhone || "",
            txnDesc: paymentResult.paymentData.TXNDESC || "Doctor appointment booking",
            orderDate: new Date().toISOString(),
            customerIp,
        });

        if (!tokenResult.accessToken) {
            const gatewayMsg = tokenResult.gatewayError === "ACCOUNT_LOCKED"
                ? "PayFast merchant account appears temporarily locked. This can happen after multiple test transactions. Please wait 15-30 minutes and try again, or contact PayFast support."
                : "PayFast access token could not be generated. Gateway response: " + JSON.stringify(tokenResult.lastResponse?.tokenParsed || tokenResult.error || "No response").substring(0, 200);

            console.error("[PayFast Pakistan] \u274C Token generation failed:", gatewayMsg);

            return NextResponse.json(
                {
                    ok: false,
                    error: gatewayMsg,
                    debug: {
                        tokenApiUrl: config.tokenApiUrl,
                        merchantId: config.merchantId,
                        sandbox: config.sandbox,
                        customerIp,
                        gatewayStatus: tokenResult.status,
                        gatewayResponse: tokenResult.lastResponse?.tokenParsed || null,
                    },
                },
                { status: 502 }
            );
        }

        // Attach access token to payment data for form submission
        // Apps.net.pk PostTransaction expects the field name "TOKEN" (not ACCESS_TOKEN)
        paymentResult.paymentData.TOKEN = tokenResult.accessToken;

        // Ensure SECURED_KEY is never sent to the client (security: server-side secret only)
        delete paymentResult.paymentData.SECURED_KEY;

        // Add customer IP to form data so FRMS can validate consistently
        paymentResult.paymentData.customer_ip = customerIp;

        // Persist context for callback reconstruction (if gateway does not echo all custom fields).
        try {
            const appointmentDate = appointment.appointmentDate || appointment.selectedDate || "";
            const appointmentTime = appointment.appointmentTime || appointment.selectedTime || "";
            await setDoc(
                doc(db, "payfastPaymentContexts", paymentId),
                {
                    paymentId,
                    provider: "payfast_pakistan",
                    amount: paymentAmount,
                    currency: "PKR",
                    patient: {
                        userId: patient.userId || patient.patientId || "",
                        email: patient.email || patient.patientEmail || "",
                        phone: patient.phone || patient.patientPhone || "",
                        firstName: patient.firstName || patient.patientFirstName || "",
                        lastName: patient.lastName || patient.patientLastName || "",
                    },
                    appointment: {
                        doctorId: appointment.doctorId || "",
                        doctorName: appointment.doctorName || "",
                        appointmentId: appointment.appointmentId || "",
                        appointmentDate,
                        appointmentTime,
                        duration: appointment.duration || "15 Min",
                    },
                    gateway: {
                        basketId: paymentResult.paymentData.BASKET_ID || paymentId,
                    },
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp(),
                },
                { merge: true },
            );
        } catch (contextError) {
            console.error("[PayFast Pakistan] WARN Could not persist payment context:", contextError?.message || contextError);
        }

        return NextResponse.json(
            {
                ok: true,
                message: "PayFast Pakistan payment data generated successfully.",
                data: {
                    paymentId,
                    processUrl: paymentResult.processUrl,
                    formUrl: config.formUrl,
                    tokenApiUrl: config.tokenApiUrl,
                    accessToken: tokenResult.accessToken,
                    formData: paymentResult.paymentData,
                    currency: "PKR",
                    amountPkr: paymentAmount,
                },
            },
            { status: 200 }
        );
    } catch (error) {
        console.error("[PayFast Pakistan] \u274C Critical Error:", error);
        return NextResponse.json(
            { ok: false, error: error.message || "Unexpected error while initiating PayFast Pakistan payment." },
            { status: 500 }
        );
    }
}
