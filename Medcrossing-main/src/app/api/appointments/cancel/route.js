import { NextResponse } from "next/server";
import { getAuth } from "firebase-admin/auth";
import { getAdminDb } from "../../../../lib/server/firebaseAdmin";
import { sendPatientRefundEmail } from "../../../../lib/sendgridService";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const getRefundAmounts = (appointment) => {
  const provider = String(
    appointment.paymentProvider || appointment.paymentMethod || "",
  ).toLowerCase();
  const isPayFast = provider.includes("payfast");
  const isVip = appointment.isVipAppointment === true;
  const consultationFee = Number(appointment.consultationFee);
  const amountPkr = Number(appointment.amountPkr);
  const amount = Number(appointment.amount);
  let currency;
  let grossAmount;

  if (Number.isFinite(amountPkr) && amountPkr > 0) {
    currency = "PKR";
    grossAmount = amountPkr;
  } else if (isPayFast && Number.isFinite(amount) && amount > 0) {
    currency = "PKR";
    grossAmount = amount;
  } else if (!isVip && Number.isFinite(consultationFee) && consultationFee > 0) {
    currency = "PKR";
    grossAmount = consultationFee;
  } else if (
    String(appointment.currency || "").toUpperCase() === "USD" ||
    isVip
  ) {
    currency = "USD";
    grossAmount = amount / 100;
  } else {
    currency = String(appointment.currency || "PKR").toUpperCase();
    grossAmount = amount;
  }

  if (!Number.isFinite(grossAmount) || grossAmount <= 0) return null;

  const decimalPlaces = 2;
  const factor = 10 ** decimalPlaces;
  const grossMinorUnits = Math.round(grossAmount * factor);
  const feeMinorUnits = Math.round(grossMinorUnits * 0.05);

  return {
    currency,
    grossAmount: (grossMinorUnits / factor).toFixed(decimalPlaces),
    feeAmount: (feeMinorUnits / factor).toFixed(decimalPlaces),
    refundAmount: ((grossMinorUnits - feeMinorUnits) / factor).toFixed(decimalPlaces),
  };
};

const getOwnerEmail = (appointment) =>
  String(appointment.patientEmail || appointment.email || "")
    .trim()
    .toLowerCase();

export async function POST(request) {
  const authorization = request.headers.get("authorization") || "";
  const token = authorization.startsWith("Bearer ")
    ? authorization.slice(7)
    : "";
  if (!token) {
    return NextResponse.json(
      { success: false, error: "Authentication is required." },
      { status: 401 },
    );
  }

  let decodedToken;
  try {
    const db = getAdminDb();
    decodedToken = await getAuth().verifyIdToken(token);
    const body = await request.json();
    const appointmentId =
      typeof body.appointmentId === "string" ? body.appointmentId.trim() : "";
    if (!appointmentId) {
      return NextResponse.json(
        { success: false, error: "Appointment ID is required." },
        { status: 400 },
      );
    }

    const appointmentRef = db.collection("appointments").doc(appointmentId);
    const cancellation = await db.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(appointmentRef);
      if (!snapshot.exists) {
        return { error: "Appointment not found.", status: 404 };
      }

      const appointment = snapshot.data();
      const tokenEmail = String(decodedToken.email || "").trim().toLowerCase();
      const belongsToPatient =
        appointment.patientUserId === decodedToken.uid ||
        appointment.patientId === decodedToken.uid ||
        (tokenEmail && tokenEmail === getOwnerEmail(appointment));
      if (!belongsToPatient) {
        return { error: "You cannot cancel this appointment.", status: 403 };
      }

      const status = String(appointment.status || "").toLowerCase();
      if (status === "completed" || status === "expired") {
        return {
          error: "Completed or expired appointments cannot be cancelled.",
          status: 409,
        };
      }

      if (
        status === "cancelled" &&
        appointment.refundEmailStatus === "sent"
      ) {
        return { alreadyCancelled: true, refundEmailSent: true };
      }
      const emailAttemptAge =
        Date.now() -
        new Date(appointment.refundEmailStartedAt || 0).getTime();
      if (
        appointment.refundEmailStatus === "sending" &&
        emailAttemptAge < 5 * 60 * 1000
      ) {
        return { error: "The refund email is already being processed.", status: 409 };
      }

      const refund = getRefundAmounts(appointment);
      transaction.update(appointmentRef, {
        status: "cancelled",
        cancelledAt: appointment.cancelledAt || new Date().toISOString(),
        refundEmailStatus: refund ? "sending" : "not_applicable",
        refundEmailStartedAt: refund ? new Date().toISOString() : null,
        updatedAt: new Date().toISOString(),
      });

      return { appointment, refund };
    });

    if (cancellation.error) {
      return NextResponse.json(
        { success: false, error: cancellation.error },
        { status: cancellation.status },
      );
    }
    if (cancellation.alreadyCancelled) {
      return NextResponse.json({
        success: true,
        alreadyCancelled: true,
        refundEmailSent: true,
      });
    }
    if (!cancellation.refund) {
      return NextResponse.json({
        success: true,
        refundEmailSent: false,
        refundNotApplicable: true,
      });
    }

    const appointment = cancellation.appointment;
    const emailResult = await sendPatientRefundEmail({
      patient: {
        email: getOwnerEmail(appointment) || decodedToken.email || "",
        name:
          appointment.patientName ||
          `${appointment.patientFirstName || ""} ${appointment.patientLastName || ""}`.trim(),
      },
      doctorName: appointment.doctorName,
      appointmentDate: appointment.appointmentDate,
      appointmentTime: appointment.appointmentTime,
      ...cancellation.refund,
    });

    await appointmentRef.update({
      refundEmailStatus: emailResult.success ? "sent" : "failed",
      refundEmailError: emailResult.success ? null : emailResult.error,
      refundEmailSentAt: emailResult.success ? new Date().toISOString() : null,
      updatedAt: new Date().toISOString(),
    });

    return NextResponse.json({
      success: true,
      refundEmailSent: emailResult.success,
      refundEmailError: emailResult.success
        ? null
        : "Appointment cancelled, but the refund email could not be sent.",
      refundAmount: cancellation.refund.refundAmount,
      currency: cancellation.refund.currency,
    });
  } catch (error) {
    if (
      error.code === "auth/argument-error" ||
      error.code === "auth/id-token-expired" ||
      error.code === "auth/invalid-id-token" ||
      error.code === "auth/id-token-revoked"
    ) {
      return NextResponse.json(
        { success: false, error: "Your session has expired. Please sign in again." },
        { status: 401 },
      );
    }
    console.error("Error cancelling appointment:", error);
    return NextResponse.json(
      { success: false, error: "Unable to cancel appointment right now." },
      { status: 500 },
    );
  }
}
