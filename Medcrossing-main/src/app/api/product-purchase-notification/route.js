
import { NextRequest, NextResponse } from 'next/server';
import { sendProductPurchaseNotificationToAdmin } from '../../../lib/sendgridService.js';

export async function POST(request) {
  try {

    const body = await request.json();

    const { productData, customerData } = body;

    // Validate required data
    if (!productData || !productData.name) {
      console.error("❌ Missing product data");
      return NextResponse.json(
        { 
          success: false, 
          error: "Product data is required" 
        },
        { status: 400 }
      );
    }


    // Send email to admin
    const emailResult = await sendProductPurchaseNotificationToAdmin(productData, customerData || {});


    if (emailResult.success) {
      return NextResponse.json({
        success: true,
        message: "Product purchase notification sent to admin successfully",
        emailResult: emailResult
      });
    } else {
      console.error("❌ Failed to send product purchase notification:", emailResult.error);
      return NextResponse.json(
        {
          success: false,
          error: "Failed to send notification email",
          details: emailResult.error
        },
        { status: 500 }
      );
    }

  } catch (error) {
    console.error("❌ Product purchase notification API error:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Internal server error",
        details: error.message
      },
      { status: 500 }
    );
  }
}
