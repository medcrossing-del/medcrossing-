import { NextResponse } from "next/server";
import {
  ADMIN_SESSION_COOKIE,
  createAdminSession,
} from "../../../../lib/server/adminAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request) {
  try {
    const { email, password } = await request.json();
    const configuredEmail = process.env.ADMIN_EMAIL;
    const configuredPassword = process.env.ADMIN_PASSWORD;

    if (!configuredEmail || !configuredPassword) {
      console.error("Admin login is not configured: ADMIN_EMAIL or ADMIN_PASSWORD is missing.");
      return NextResponse.json(
        { success: false, error: "Admin login is not configured." },
        { status: 500 },
      );
    }

    if (
      email?.trim().toLowerCase() === configuredEmail.trim().toLowerCase() &&
      password === configuredPassword
    ) {
      const response = NextResponse.json({
        success: true,
        email: configuredEmail.trim(),
      });
      response.cookies.set({
        name: ADMIN_SESSION_COOKIE,
        value: createAdminSession(configuredEmail.trim()),
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
        path: "/",
        maxAge: 8 * 60 * 60,
      });
      return response;
    }

    return NextResponse.json(
      { success: false, error: "Invalid admin credentials" },
      { status: 401 },
    );
  } catch (error) {
    console.error("Admin login error:", error);
    return NextResponse.json(
      { success: false, error: "Unable to process admin login." },
      { status: 400 },
    );
  }
}
