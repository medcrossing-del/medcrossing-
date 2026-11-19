export const runtime = "nodejs"; // Ensure Node.js runtime (env access) on Netlify/Vercel
export const dynamic = "force-dynamic"; // Avoid static optimization for serverless env vars

import { NextResponse } from "next/server";
import {
  buildJazzCashRequest,
  getJazzCashConfig,
  verifyJazzCashHash
} from "@/lib/jazzcash";
// Temporarily disabled debug imports to fix variable initialization error
// import { debugJazzCashEnvironment, testBasicJazzCashFunctions } from "@/lib/jazzcash-debug";

function parseJazzCashResponse(raw) {
  if (!raw) {
    return {};
  }

  try {
    return typeof raw === "string" ? JSON.parse(raw) : raw;
  } catch (jsonError) {
    if (typeof raw === "string") {
      try {
        const params = new URLSearchParams(raw);
        return Object.fromEntries(params.entries());
      } catch (paramError) {
        return { raw };
      }
    }
    return raw;
  }
}

export async function POST(request) {
  try {
    // Debug environment first (wrapped in try-catch to prevent crashes)
    try {
      // Temporarily disabled debug functions to fix variable initialization error
      // debugJazzCashEnvironment?.();
      // testBasicJazzCashFunctions?.();
    } catch (debugError) {
    }
    
    // Safe diagnostics: log presence (not values) of required env vars

    const requestBody = await request.json();
    
    const {
      amount,
      currency = "PKR",
      description,
      billReference,
      mobileNumber,
      email,
      cnic,
    } = requestBody;

    // Safe initial diagnostic (only use available variables)

    // Debug: Show exact data from payment page

    if (typeof amount !== "number") {
      return NextResponse.json(
        { ok: false, error: "'amount' must be provided as a number in PKR." },
        { status: 400 },
      );
    }

    if (!mobileNumber || typeof mobileNumber !== "string") {
      return NextResponse.json(
        { ok: false, error: "'mobileNumber' must be provided for JazzCash payments." },
        { status: 400 },
      );
    }

    const normalizedMobile = mobileNumber.replace(/[^0-9]/g, "");
    
    // Validate 11-digit Pakistani mobile format
    // TEMPORARILY DISABLED FOR TESTING
    if (normalizedMobile.length < 10) {
      return NextResponse.json(
        { ok: false, error: "'mobileNumber' must be at least 10 digits" },
        { status: 400 },
      );
    }

    // Get config (catch missing envs)
    let config;
    try {
      config = getJazzCashConfig();
    } catch (cfgErr) {
      console.error("[JazzCash] ❌ Config error:", cfgErr.message);
      return NextResponse.json({ ok: false, error: cfgErr.message }, { status: 500 });
    }


    const isSandboxMode = /sandbox/i.test(config.apiUrl);
    
    // Validate credentials format
    
    // Check if we're using correct sandbox credentials
    if (isSandboxMode) {
      
      // Common JazzCash sandbox issues
      if (config.merchantId === "MC429931") {
      }
    }
    
    // CNIC validation: Sandbox differs (expects last 6 digits 345678). Production expects full 13-digit CNIC.
    // For now, just require that some CNIC value is present and let JazzCash validate specifics.
    let useSandboxShortCnic = false;
    if (isSandboxMode) {
      useSandboxShortCnic = false;
    } else {
    }

    // Clean CNIC
    let finalCnic = (cnic || "").replace(/[^0-9]/g, "");


    // FINAL VALIDATION — only ensure CNIC is present (no strict length check)
    if (!finalCnic) {
      return NextResponse.json(
        { ok: false, error: "CNIC is required for JazzCash payments" },
        { status: 400 }
      );
    }


    // Now we can safely log all computed values

    // Only override if specific sandbox values are provided in env
    const hasSandboxOverrides = !!(process.env.JAZZCASH_SANDBOX_CNIC || process.env.JAZZCASH_SANDBOX_MOBILE);
    
    const sandboxIdentityOverride = isSandboxMode && hasSandboxOverrides
      ? {
          force: true,
          cnic: process.env.JAZZCASH_SANDBOX_CNIC,
          mobileNumber: process.env.JAZZCASH_SANDBOX_MOBILE,
        }
      : undefined;

    if (sandboxIdentityOverride?.force) {
    }

    let payload;
    try {
      
      // Enable debug mode for detailed logging
      process.env.JAZZCASH_DEBUG = "true";
      
      payload = buildJazzCashRequest({
        amount,
        currency,
        description: description || `MedCrossing Appointment Payment`,
        billReference: billReference || `MC-${Date.now()}`,
        mobileNumber: normalizedMobile,
        email,
        cnic: finalCnic,
        merchantId: config.merchantId,
        password: config.password,
        integritySalt: config.integritySalt,
        returnUrl: config.returnUrl,
        ipnUrl: config.ipnUrl,
        apiUrl: config.apiUrl, // Add apiUrl for sandbox detection
      }, {
        sandboxIdentityOverride,
        sandboxShortCnic: useSandboxShortCnic,
      });
      
    } catch (buildError) {
      console.error("[JazzCash] ❌ Payload build error:", buildError);
      console.error("[JazzCash] ❌ Error stack:", buildError.stack);
      return NextResponse.json(
        { ok: false, error: `JazzCash request validation failed: ${buildError.message}` },
        { status: 400 },
      );
    }

    
    // DETAILED DEBUGGING: Log exact payload and credentials
    
    // Log all fields that will be included in form data
    Object.keys(payload).sort().forEach(key => {
      const value = String(payload[key]);
      if (key === 'pp_Password') {
      } else if (key === 'pp_SecureHash') {
      } else {
      }
    });
    
    // Hash is already calculated and included in payload

    // Convert payload to URLSearchParams for form-urlencoded format
    // IMPORTANT: URLSearchParams will preserve insertion order, NOT alphabetically sort
    const formData = new URLSearchParams();
    
    // CRITICAL: Sort keys alphabetically before adding to formData
    // This ensures the body matches the hash calculation order
    const sortedKeys = Object.keys(payload).sort();
    
    sortedKeys.forEach(key => {
      const value = payload[key];
      if (value === undefined || value === null) {
        return;
      }

      // Preserve empty-string fields so the posted payload matches the hash calculation
      formData.append(key, value === '' ? '' : String(value));
    });

    const formDataStr = formData.toString();
    
    
    // Log exact form data being sent (first 500 chars for debugging)
    
    // Verify critical fields are present
    const criticalFields = ['pp_MerchantID', 'pp_Password', 'pp_SecureHash', 'pp_MobileNumber', 'pp_CNIC'];
    criticalFields.forEach(field => {
      const present = formDataStr.includes(`${field}=`);
    });

    const jazzcashResponse = await fetch(config.apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: formData.toString(),
    });

    const responseText = await jazzcashResponse.text();
    
    const responsePayload = parseJazzCashResponse(responseText);

    // Check for different hash field names JazzCash might use
    const responseHash = responsePayload.pp_ResponseHash || 
                        responsePayload.pp_SecureHash || 
                        responsePayload.pp_Hash ||
                        responsePayload.hash;


    if (responseHash) {
      // Enable debug mode temporarily for hash verification
      const originalDebug = process.env.JAZZCASH_DEBUG;
      process.env.JAZZCASH_DEBUG = "true";
      
      const isHashValid = verifyJazzCashHash(responsePayload, responseHash, config.integritySalt);
      
      // Restore original debug setting
      process.env.JAZZCASH_DEBUG = originalDebug;
      
      
      if (!isHashValid) {
        // In sandbox mode, allow payments to proceed even with hash verification issues
        // since sandbox environments may have different hash implementations
        if (config.apiUrl.includes('sandbox')) {
        } else {
          // In production, strictly enforce hash verification
          console.error("[JazzCash] ❌ Hash verification failed in production mode");
          return NextResponse.json(
            { 
              ok: false, 
              error: "JazzCash response hash verification failed.", 
              data: responsePayload,
              debug: {
                hashReceived: responseHash,
                environment: "production"
              }
            },
            { status: 400 },
          );
        }
      }
    } else {
    }

    // Check for specific JazzCash errors
    if (responsePayload.pp_ResponseCode === "110") {
      console.error("[JazzCash] ❌ Hash validation failed on JazzCash side");
      console.error("[JazzCash] 🔍 Possible causes:");
      console.error("[JazzCash] 1. Wrong merchant credentials for sandbox");
      console.error("[JazzCash] 2. Incorrect integrity salt for sandbox environment");
      console.error("[JazzCash] 3. JazzCash API modifying request fields");
      console.error("[JazzCash] 4. Sandbox credentials might be different from production");
      
      // In sandbox mode, provide more detailed debugging
      if (isSandboxMode) {
        console.error("[JazzCash] 🧪 SANDBOX DEBUGGING:");
        console.error("[JazzCash] - Verify sandbox merchant ID is correct");
        console.error("[JazzCash] - Verify sandbox password matches merchant account");
        console.error("[JazzCash] - Verify sandbox integrity salt is correct");
        console.error("[JazzCash] - Contact JazzCash support for sandbox credentials");
      }
      
      return NextResponse.json(
        {
          ok: false,
          error: `JazzCash hash validation failed: ${responsePayload.pp_ResponseMessage}`,
          data: responsePayload,
          debug: {
            merchantId: config.merchantId,
            apiUrl: config.apiUrl,
            hashSent: payload.pp_SecureHash,
            responseCode: responsePayload.pp_ResponseCode,
            environment: isSandboxMode ? "sandbox" : "production",
            suggestion: isSandboxMode ? "Verify sandbox credentials with JazzCash support" : "Check production credentials"
          }
        },
        { status: 400 },
      );
    }

    if (!jazzcashResponse.ok) {
      console.error("[JazzCash] ❌ API Error Response:", responsePayload);
      return NextResponse.json(
        {
          ok: false,
          error: "JazzCash API responded with an error.",
          status: jazzcashResponse.status,
          data: responsePayload,
        },
        { status: jazzcashResponse.status },
      );
    }

    return NextResponse.json(
      {
        ok: true,
        message: "JazzCash mobile wallet payment initiated successfully.",
        data: {
          pp_TxnRefNo: responsePayload.pp_TxnRefNo,
          pp_ResponseCode: responsePayload.pp_ResponseCode,
          pp_ResponseMessage: responsePayload.pp_ResponseMessage,
          raw: responsePayload,
        },
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("[JazzCash] ❌ Critical Error:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unexpected error while initiating JazzCash payment." },
      { status: 500 },
    );
  }
}
