export const runtime = "nodejs"; // Ensure Node.js runtime so env vars are accessible
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { getJazzCashConfig, verifyJazzCashHash } from "@/lib/jazzcash";

async function extractRequestPayload(request) {
  const contentType = request.headers.get("content-type") || "";

  if (contentType.includes("application/json")) {
    return request.json();
  }

  if (contentType.includes("application/x-www-form-urlencoded")) {
    const formData = await request.formData();
    return Object.fromEntries(formData.entries());
  }

  const rawText = await request.text();

  try {
    return JSON.parse(rawText);
  } catch (jsonError) {
    try {
      const params = new URLSearchParams(rawText);
      return Object.fromEntries(params.entries());
    } catch (paramError) {
      return { raw: rawText };
    }
  }
}

export async function POST(request) {
  
  try {

    const payload = await extractRequestPayload(request);

    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      console.error("[JazzCash IPN] ❌ Invalid payload format");
      return NextResponse.json(
        { ok: false, error: "Unable to parse JazzCash callback payload." },
        { status: 400 },
      );
    }

    const config = getJazzCashConfig();
    const responseHash = payload.pp_ResponseHash || payload.pp_SecureHash;


    if (!responseHash) {
      console.error("[JazzCash IPN] ❌ Missing secure hash");
      return NextResponse.json(
        { ok: false, error: "JazzCash callback missing secure hash.", data: payload },
        { status: 400 },
      );
    }

    // Enable debug for hash verification in callback
    const originalDebug = process.env.JAZZCASH_DEBUG;
    process.env.JAZZCASH_DEBUG = "true";
    
    const isValid = verifyJazzCashHash(payload, responseHash, config.integritySalt);
    
    // Restore original debug setting
    process.env.JAZZCASH_DEBUG = originalDebug;

    if (!isValid) {
      console.error("[JazzCash IPN] ❌ Hash mismatch");
      return NextResponse.json(
        { ok: false, error: "JazzCash callback secure hash mismatch.", data: payload },
        { status: 400 },
      );
    }

    const isSuccessful = payload.pp_ResponseCode === "000";

    // TODO: Save transaction to database
    // TODO: Update appointment status
    // TODO: Send confirmation email
    // Example:
    // if (isSuccessful) {
    //   await savePaymentToDatabase(payload);
    //   await updateAppointmentStatus(payload.pp_BillReference, 'confirmed');
    //   await sendConfirmationEmail(payload);
    // }

    // Redirect user to success/failure page
    const redirectUrl = new URL(
      isSuccessful ? "/payment/success" : "/payment/failed",
      process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000"
    );

    // Add payment details as query params
    redirectUrl.searchParams.set("pp_TxnRefNo", payload.pp_TxnRefNo || "");
    redirectUrl.searchParams.set("pp_ResponseCode", payload.pp_ResponseCode || "");
    redirectUrl.searchParams.set("pp_ResponseMessage", payload.pp_ResponseMessage || "");
    redirectUrl.searchParams.set("pp_Amount", payload.pp_Amount || "");
    redirectUrl.searchParams.set("pp_BillReference", payload.pp_BillReference || "");


    return NextResponse.json(
      {
        ok: true,
        success: isSuccessful,
        message: payload.pp_ResponseMessage || (isSuccessful ? "Transaction approved." : "Transaction failed."),
        data: payload,
        redirectUrl: redirectUrl.toString(),
      },
      { 
        status: 200,
        headers: {
          'Location': redirectUrl.toString()
        }
      },
    );
  } catch (error) {
    console.error("[JazzCash IPN] ❌ Critical error:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unexpected error while handling JazzCash callback." },
      { status: 500 },
    );
  }
}

// Also handle GET requests (some payment gateways send callbacks via GET)
export async function GET(request) {
  
  try {
    const { searchParams } = new URL(request.url);
    const payload = Object.fromEntries(searchParams.entries());
    

    if (!payload || Object.keys(payload).length === 0) {
      console.error("[JazzCash IPN] ❌ Empty GET payload");
      return NextResponse.redirect(new URL("/payment/failed", process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000"));
    }

    const config = getJazzCashConfig();
    const responseHash = payload.pp_ResponseHash || payload.pp_SecureHash;

    if (!responseHash) {
      console.error("[JazzCash IPN] ❌ Missing hash in GET");
      return NextResponse.redirect(new URL("/payment/failed", process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000"));
    }

    const isValid = verifyJazzCashHash(payload, responseHash, config.integritySalt);

    if (!isValid) {
      console.error("[JazzCash IPN] ❌ GET Hash mismatch");
      return NextResponse.redirect(new URL("/payment/failed", process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000"));
    }

    const isSuccessful = payload.pp_ResponseCode === "000";
    
    const redirectUrl = new URL(
      isSuccessful ? "/payment/success" : "/payment/failed",
      process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000"
    );

    // Add payment details as query params
    redirectUrl.searchParams.set("pp_TxnRefNo", payload.pp_TxnRefNo || "");
    redirectUrl.searchParams.set("pp_ResponseCode", payload.pp_ResponseCode || "");
    redirectUrl.searchParams.set("pp_ResponseMessage", payload.pp_ResponseMessage || "");
    redirectUrl.searchParams.set("pp_Amount", payload.pp_Amount || "");
    redirectUrl.searchParams.set("pp_BillReference", payload.pp_BillReference || "");


    return NextResponse.redirect(redirectUrl);
  } catch (error) {
    console.error("[JazzCash IPN] ❌ GET error:", error);
    return NextResponse.redirect(new URL("/payment/failed", process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000"));
  }
}
