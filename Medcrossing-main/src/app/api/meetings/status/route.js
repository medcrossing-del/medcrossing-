import { NextResponse } from "next/server";
import { getAdminDb } from "../../../../lib/server/firebaseAdmin";
import {
  evaluateMeetingAccess,
  isActorAllowed,
  resolveTerminalMeetingOutcome,
} from "../../../../lib/server/meetingSecurity";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const normalize = (value) => String(value || "").trim();

const writeAuditLog = async (db, payload) => {
  await db.collection("meetingAccessLogs").add({
    ...payload,
    createdAt: new Date().toISOString(),
  });
};

export async function POST(request) {
  try {
    const body = await request.json();
    const appointmentId = normalize(body.appointmentId);
    const actorEmail = normalize(body.actorEmail).toLowerCase();
    const actorType = normalize(body.actorType).toLowerCase();
    const action = normalize(body.action || "heartbeat").toLowerCase();

    if (!appointmentId || !actorEmail || !["doctor", "patient"].includes(actorType)) {
      return NextResponse.json({ ok: false, reason: "Invalid status request" }, { status: 400 });
    }

    const db = getAdminDb();
    const appointmentRef = db.collection("appointments").doc(appointmentId);
    const appointmentSnap = await appointmentRef.get();

    if (!appointmentSnap.exists) {
      return NextResponse.json({ ok: false, reason: "Meeting not found" }, { status: 404 });
    }

    const appointmentData = appointmentSnap.data() || {};

    const actorCheck = isActorAllowed({ appointmentData, actorEmail, actorType });
    if (!actorCheck.allowed) {
      await writeAuditLog(db, {
        appointmentId,
        actorEmail,
        actorType,
        action,
        outcome: "denied",
        reason: actorCheck.reason,
      });
      return NextResponse.json({ ok: false, reason: actorCheck.reason }, { status: 403 });
    }

    const accessCheck = evaluateMeetingAccess({ appointmentData, actorType });

    if (!accessCheck.allowed && !accessCheck.hasEnded) {
      await writeAuditLog(db, {
        appointmentId,
        actorEmail,
        actorType,
        action,
        outcome: "denied",
        reason: accessCheck.reason,
      });

      return NextResponse.json(
        {
          ok: false,
          active: false,
          ended: false,
          reason: accessCheck.reason,
          remainingSeconds: accessCheck.remainingSeconds,
          shouldWarnEnding: false,
        },
        { status: 403 },
      );
    }

    const requestedManualComplete = action === "complete";
    const shouldComplete = accessCheck.hasEnded || (requestedManualComplete && accessCheck.hasEnded);

    if (shouldComplete) {
      const terminalOutcome = accessCheck.terminalOutcome || resolveTerminalMeetingOutcome(appointmentData);
      const terminalStatus = terminalOutcome.terminalStatus;

      await appointmentRef.set(
        {
          meetingStatus: "ended",
          status: terminalStatus,
          participationOutcome: terminalOutcome.participationOutcome,
          doctorNoShow: terminalOutcome.doctorNoShow,
          patientNoShow: terminalOutcome.patientNoShow,
          bothAbsent: terminalOutcome.bothAbsent,
          rescheduleEligible: terminalOutcome.rescheduleEligible,
          refundPolicy: terminalOutcome.refundPolicy,
          patientNotice: terminalOutcome.patientNotice,
          doctorNotice: terminalOutcome.doctorNotice,
          endedAt: new Date().toISOString(),
          endedBy: requestedManualComplete ? actorType : "system",
          autoEnded: action !== "complete",
          updatedAt: new Date().toISOString(),
        },
        { merge: true },
      );

      await writeAuditLog(db, {
        appointmentId,
        actorEmail,
        actorType,
        action,
        outcome: "ended",
        reason: requestedManualComplete
          ? `Manual completion (${terminalOutcome.participationOutcome})`
          : `Auto-ended by schedule (${terminalOutcome.participationOutcome})`,
      });

      return NextResponse.json({
        ok: true,
        ended: true,
        active: false,
        remainingSeconds: 0,
        shouldWarnEnding: false,
        terminalStatus,
        terminalOutcome,
      });
    }

    if (requestedManualComplete && !accessCheck.hasEnded) {
      return NextResponse.json({
        ok: true,
        ended: false,
        active: true,
        remainingSeconds: accessCheck.remainingSeconds,
        shouldWarnEnding: accessCheck.shouldWarnEnding,
        meetingEndsAt: accessCheck.meetingEnd.toISOString(),
        reason: "Meeting is still active",
      });
    }

    await writeAuditLog(db, {
      appointmentId,
      actorEmail,
      actorType,
      action,
      outcome: "active",
      reason: "Heartbeat ok",
      remainingSeconds: accessCheck.remainingSeconds,
    });

    return NextResponse.json({
      ok: true,
      ended: false,
      active: true,
      remainingSeconds: accessCheck.remainingSeconds,
      shouldWarnEnding: accessCheck.shouldWarnEnding,
      meetingEndsAt: accessCheck.meetingEnd.toISOString(),
    });
  } catch (error) {
    console.error("Meeting status error:", error);
    return NextResponse.json({ ok: false, reason: "Status service failed" }, { status: 500 });
  }
}
