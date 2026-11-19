/**
 * PayFast Pakistan Payment Status Lookup
 *
 * GET /api/payfast-status?paymentId=MC-PF-...
 *
 * The PayFast redirect back to SUCCESS_URL/FAILURE_URL can occasionally lose its query
 * string (observed with bank/card transactions that go through an extra 3-D Secure hop),
 * which makes the browser land on /payment/failed with no real gateway data even though
 * the server-to-server IPN (/api/payfast-callback) already recorded a completed payment.
 *
 * This endpoint lets the success/failed pages double-check the server-recorded truth
 * (the "payments" collection, written by the IPN webhook) before telling the patient
 * their payment failed.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { db } from "@/lib/firebase";
import {
    collection,
    query,
    where,
    getDocs,
    orderBy,
    limit,
    doc,
    getDoc,
} from "firebase/firestore";

export async function GET(request) {
    try {
        const { searchParams } = new URL(request.url);
        const paymentId = (searchParams.get("paymentId") || "").trim();

        if (!paymentId) {
            return NextResponse.json(
                { ok: false, error: "'paymentId' query parameter is required." },
                { status: 400 },
            );
        }

        const paymentsRef = collection(db, "payments");
        let paymentDoc = null;

        try {
            const byPaymentIdQuery = query(
                paymentsRef,
                where("paymentId", "==", paymentId),
                orderBy("createdAt", "desc"),
                limit(1),
            );
            const snapshot = await getDocs(byPaymentIdQuery);
            if (!snapshot.empty) {
                paymentDoc = snapshot.docs[0].data();
            }
        } catch (queryError) {
            // Fall back to an unordered query in case the composite index isn't available.
            const fallbackQuery = query(
                paymentsRef,
                where("paymentId", "==", paymentId),
                limit(1),
            );
            const fallbackSnapshot = await getDocs(fallbackQuery);
            if (!fallbackSnapshot.empty) {
                paymentDoc = fallbackSnapshot.docs[0].data();
            }
        }

        if (!paymentDoc) {
            return NextResponse.json({
                ok: true,
                found: false,
                status: "unknown",
            });
        }

        let appointmentId = null;
        if (paymentDoc.appointmentId) {
            appointmentId = paymentDoc.appointmentId;
        } else if (paymentDoc.transactionId) {
            try {
                const appointmentsRef = collection(db, "appointments");
                const appointmentQuery = query(
                    appointmentsRef,
                    where("paymentId", "==", paymentDoc.transactionId),
                    limit(1),
                );
                const appointmentSnapshot = await getDocs(appointmentQuery);
                if (!appointmentSnapshot.empty) {
                    appointmentId = appointmentSnapshot.docs[0].data()?.appointmentId || appointmentSnapshot.docs[0].id;
                }
            } catch (appointmentLookupError) {
                console.error("[PayFast Status] Could not look up appointment:", appointmentLookupError?.message || appointmentLookupError);
            }
        }

        return NextResponse.json({
            ok: true,
            found: true,
            status: paymentDoc.status || "unknown",
            transactionId: paymentDoc.transactionId || null,
            amount: paymentDoc.amount || 0,
            currency: paymentDoc.currency || "PKR",
            appointmentId,
        });
    } catch (error) {
        console.error("[PayFast Status] ERROR:", error);
        return NextResponse.json(
            { ok: false, error: error.message || "Failed to look up payment status." },
            { status: 500 },
        );
    }
}
