export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { sendContactMessageToAdmin } from "../../../lib/nodemailerService";

export async function POST(request) {
  try {
    const body = await request.json();
    const { name, email, phone, subject, message } = body || {};

    if (!name?.trim() || !email?.trim() || !subject?.trim() || !message?.trim()) {
      return NextResponse.json(
        { success: false, error: "Name, email, subject, and message are required." },
        { status: 400 },
      );
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return NextResponse.json(
        { success: false, error: "Please provide a valid email address." },
        { status: 400 },
      );
    }

    if (name.length > 120 || email.length > 254 || (phone?.length || 0) > 40 || subject.length > 100 || message.length > 5000) {
      return NextResponse.json(
        { success: false, error: "One or more fields exceed the allowed length." },
        { status: 400 },
      );
    }

    const result = await sendContactMessageToAdmin({
      name: name.trim(),
      email: email.trim(),
      phone: phone?.trim() || "Not provided",
      subject: subject.trim(),
      message: message.trim(),
    });

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: "The message could not be sent. Please try again later." },
        { status: 502 },
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Contact API error:", error);
    return NextResponse.json(
      { success: false, error: "The message could not be sent. Please try again later." },
      { status: 500 },
    );
  }
}
