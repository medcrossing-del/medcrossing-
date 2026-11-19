import { NextResponse } from "next/server";
import { getAdminDb } from "../../../../lib/server/firebaseAdmin";
import {
  buildSecureMeetUrl,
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

    if (!appointmentId || !actorEmail || !["doctor", "patient"].includes(actorType)) {
      return NextResponse.json(
        { authorized: false, reason: "Invalid authorization request" },
        { status: 400 },
      );
    }

    const db = getAdminDb();
    const appointmentRef = db.collection("appointments").doc(appointmentId);
    const appointmentSnap = await appointmentRef.get();

    if (!appointmentSnap.exists) {
      await writeAuditLog(db, {
        appointmentId,
        actorEmail,
        actorType,
        action: "authorize",
        outcome: "denied",
        reason: "Meeting not found",
      });
      return NextResponse.json({ authorized: false, reason: "Meeting not found" }, { status: 404 });
    }

    const appointmentData = appointmentSnap.data() || {};

    const actorCheck = isActorAllowed({ appointmentData, actorEmail, actorType });
    if (!actorCheck.allowed) {
      await writeAuditLog(db, {
        appointmentId,
        actorEmail,
        actorType,
        action: "authorize",
        outcome: "denied",
        reason: actorCheck.reason,
      });
      return NextResponse.json({ authorized: false, reason: actorCheck.reason }, { status: 403 });
    }

    const accessCheck = evaluateMeetingAccess({ appointmentData, actorType });
    if (!accessCheck.allowed) {
      if (accessCheck.hasEnded) {
        const terminalOutcome = accessCheck.terminalOutcome || resolveTerminalMeetingOutcome(appointmentData);
        const terminalStatus = terminalOutcome.terminalStatus;
        const shouldWriteTerminalState =
          appointmentData.meetingStatus !== "ended" || appointmentData.status !== terminalStatus;

        if (shouldWriteTerminalState) {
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
              autoEnded: true,
              endedBy: "system",
              endedAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            },
            { merge: true },
          );
        }
      }

      await writeAuditLog(db, {
        appointmentId,
        actorEmail,
        actorType,
        action: "authorize",
        outcome: "denied",
        reason: accessCheck.reason,
      });

      return NextResponse.json({
        authorized: false,
        reason: accessCheck.reason,
        remainingSeconds: accessCheck.remainingSeconds,
        hasEnded: accessCheck.hasEnded,
        terminalStatus: accessCheck.terminalStatus,
        terminalOutcome: accessCheck.terminalOutcome,
      });
    }

    const meetingUrl = normalize(appointmentData.meetLink || appointmentData.eventUrl);
    if (!meetingUrl) {
      await writeAuditLog(db, {
        appointmentId,
        actorEmail,
        actorType,
        action: "authorize",
        outcome: "denied",
        reason: "Meeting link unavailable",
      });
      return NextResponse.json({ authorized: false, reason: "Meeting link is not available" }, { status: 409 });
    }

    const nowIso = new Date().toISOString();
    const doctorJoined = actorType === "doctor" || Boolean(appointmentData.doctorJoinedAt);
    const patientJoined = actorType === "patient" || Boolean(appointmentData.patientJoinedAt);
    let meetingStatus = "patient_waiting_admit";

    if (doctorJoined && patientJoined) {
      meetingStatus = "in_progress";
    } else if (doctorJoined) {
      meetingStatus = "doctor_joined";
    }

    const updatePayload = {
      meetingStatus,
      meetingWindowStart: accessCheck.meetingStart.toISOString(),
      meetingWindowEnd: accessCheck.meetingEnd.toISOString(),
      meetingDurationMinutes: accessCheck.durationMinutes,
      updatedAt: nowIso,
    };

    if (actorType === "doctor" && !appointmentData.doctorJoinedAt) {
      updatePayload.doctorJoinedAt = nowIso;
    }
    if (actorType === "patient" && !appointmentData.patientJoinedAt) {
      updatePayload.patientJoinedAt = nowIso;
    }

    await appointmentRef.set(updatePayload, { merge: true });

    const secureMeetingUrl = buildSecureMeetUrl({
      meetUrl: meetingUrl,
      appointmentId,
      actorEmail,
      actorType,
    });

    await writeAuditLog(db, {
      appointmentId,
      actorEmail,
      actorType,
      action: "authorize",
      outcome: "allowed",
      reason: "Authorized",
      remainingSeconds: accessCheck.remainingSeconds,
    });

    return NextResponse.json({
      authorized: true,
      actorType,
      secureMeetingUrl,
      remainingSeconds: accessCheck.remainingSeconds,
      warningThresholdSeconds: 180,
      meetingEndsAt: accessCheck.meetingEnd.toISOString(),
      meetingStartsAt: accessCheck.meetingStart.toISOString(),
      durationMinutes: accessCheck.durationMinutes,
      shouldWarnEnding: accessCheck.shouldWarnEnding,
    });
  } catch (error) {
    console.error("Meeting authorize error:", error);
    return NextResponse.json(
      { authorized: false, reason: "Authorization service failed" },
      { status: 500 },
    );
  }
}
