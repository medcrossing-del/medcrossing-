"use client";

import { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";

function PaymentSuccessContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [paymentData, setPaymentData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [paymentProvider, setPaymentProvider] = useState("unknown");
  const [bookingSyncStatus, setBookingSyncStatus] = useState("idle");
  const [bookingSyncMessage, setBookingSyncMessage] = useState("");
  const [showDetails, setShowDetails] = useState(false);

  useEffect(() => {
    const pfPaymentId =
      searchParams.get("pf_payment_id") ||
      searchParams.get("txnrefno") ||
      searchParams.get("transaction_id");
    const mPaymentId =
      searchParams.get("m_payment_id") ||
      searchParams.get("order_id") ||
      searchParams.get("basket_id");
    const pfStatus =
      searchParams.get("payment_status") ||
      searchParams.get("response_code") ||
      searchParams.get("err_code");
    const pfAmount =
      searchParams.get("amount_gross") ||
      searchParams.get("txnamt") ||
      searchParams.get("transaction_amount") ||
      searchParams.get("merchant_amount") ||
      searchParams.get("amount");
    const pfMessage =
      searchParams.get("response_message") ||
      searchParams.get("err_msg") ||
      searchParams.get("pp_ResponseMessage");
    const paymentType = searchParams.get("PaymentName") || searchParams.get("PaymentType");
    const issuerName = searchParams.get("issuer_name");
    const transactionCurrency = searchParams.get("transaction_currency");
    const hasValidationHash = !!searchParams.get("validation_hash");

    const txnRef = searchParams.get("pp_TxnRefNo");
    const responseCode = searchParams.get("pp_ResponseCode");
    const responseMessage = searchParams.get("pp_ResponseMessage");
    const amount = searchParams.get("pp_Amount");
    const billRef = searchParams.get("pp_BillReference");

    const normalizedPfStatus = (pfStatus || "").toString().trim();
    const isPayFastFlow =
      !!pfPaymentId ||
      !!mPaymentId ||
      !!normalizedPfStatus ||
      !!pfMessage ||
      !!paymentType ||
      !!issuerName ||
      (transactionCurrency || "").toUpperCase() === "PKR" ||
      hasValidationHash;

    if (isPayFastFlow) {
      setPaymentProvider("payfast");
      const isSuccess =
        normalizedPfStatus === "COMPLETE" ||
        normalizedPfStatus === "00" ||
        normalizedPfStatus === "000" ||
        normalizedPfStatus === "0" ||
        normalizedPfStatus === "Success" ||
        normalizedPfStatus === "success" ||
        normalizedPfStatus === "";

      const isFailed =
        normalizedPfStatus === "FAILED" ||
        normalizedPfStatus === "01" ||
        normalizedPfStatus === "Failure" ||
        normalizedPfStatus === "failure";

      if (isFailed) {
        const query = searchParams.toString();
        router.replace("/payment/failed" + (query ? "?" + query : ""));
        return;
      }

      setPaymentData({
        txnRef: pfPaymentId || mPaymentId,
        responseCode: normalizedPfStatus || "000",
        responseMessage: isSuccess
          ? pfMessage || "Payment completed successfully"
          : pfMessage || "Payment processing",
        amount: pfAmount || "0.00",
        billRef: mPaymentId,
        status: "success",
        currency: "PKR",
        paymentType: paymentType || "Online Payment",
      });
    } else if (txnRef || responseCode) {
      setPaymentProvider("jazzcash");
      if (responseCode === "000") {
        setPaymentData({
          txnRef,
          responseCode,
          responseMessage,
          amount: amount ? (parseInt(amount) / 100).toFixed(2) : "0.00",
          billRef,
          status: "success",
          currency: "PKR",
        });
      } else {
        const query = searchParams.toString();
        router.replace("/payment/failed" + (query ? "?" + query : ""));
        return;
      }
    } else {
      setPaymentProvider("payfast");
      setPaymentData({
        txnRef: "Processing",
        responseCode: "000",
        responseMessage: "Payment completed",
        amount: "0.00",
        billRef: "",
        status: "success",
        currency: "PKR",
      });
    }

    setLoading(false);
  }, [searchParams, router]);

  useEffect(() => {
    const finalizePayFastBooking = async () => {
      if (!paymentData || paymentProvider !== "payfast" || paymentData.status !== "success") {
        return;
      }

      const transactionRef = paymentData.txnRef || searchParams.get("transaction_id") || searchParams.get("basket_id");
      const bookingSyncKey = "payfast_booking_synced_" + transactionRef;
      const payfastPaymentId =
        paymentData.billRef ||
        searchParams.get("basket_id") ||
        searchParams.get("order_id") ||
        searchParams.get("m_payment_id");
      const pendingAppointmentRaw =
        localStorage.getItem("pendingAppointment") ||
        sessionStorage.getItem("pendingAppointment");

      if (sessionStorage.getItem(bookingSyncKey) === "true") {
        setBookingSyncStatus("success");
        setBookingSyncMessage("Booking is already confirmed.");
        return;
      }

      if (!pendingAppointmentRaw && !payfastPaymentId) {
        setBookingSyncStatus("no-context");
        setBookingSyncMessage(
          "Payment successful. Please check your Dashboard for appointment details.",
        );
        return;
      }

      setBookingSyncStatus("syncing");
      setBookingSyncMessage("Confirming your appointment...");

      try {
        let appointmentDataForStorage = null;

        if (pendingAppointmentRaw) {
          const pendingAppointment = JSON.parse(pendingAppointmentRaw);
          const amountFromGateway =
            Number.parseFloat(paymentData.amount || "0") ||
            pendingAppointment.amount ||
            pendingAppointment.amountPkr ||
            0;

          appointmentDataForStorage = {
            ...pendingAppointment,
            paymentMethod: "PayFast Pakistan",
            paymentProvider: "payfast_pakistan",
            paymentId: payfastPaymentId || transactionRef,
            amount: amountFromGateway,
            amountPkr: amountFromGateway,
            currency: "PKR",
          };
        }

        let response = null;
        let result = null;
        let lastError = null;

        const maxAttempts = 3;
        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
          setBookingSyncMessage(`Confirming your appointment (attempt ${attempt}/${maxAttempts})...`);

          try {
            const requestHeaders = {
              "Content-Type": "application/json",
              "Idempotency-Key": bookingSyncKey,
            };

            if (appointmentDataForStorage) {
              // Backward compatibility for current server parser paths.
              requestHeaders["X-Appointment-Data"] = JSON.stringify(
                appointmentDataForStorage,
              );
            }

            response = await fetch("/api/create-payment-intent", {
              method: "PUT",
              headers: requestHeaders,
              body: JSON.stringify({
                payment_intent_id:
                  transactionRef || payfastPaymentId || "payfast_" + Date.now(),
                payment_id: payfastPaymentId || null,
                bill_reference: payfastPaymentId || null,
                status: "succeeded",
                payment_provider: "payfast_pakistan",
                appointmentData: appointmentDataForStorage,
              }),
            });

            result = await response.json();

            if (response.ok && result?.success) {
              lastError = null;
              break;
            }

            lastError = new Error(result?.error || `Attempt ${attempt} failed to confirm appointment.`);
          } catch (attemptError) {
            lastError = attemptError;
          }

          if (attempt < maxAttempts) {
            const waitMs = attempt * 1000;
            await new Promise((resolve) => setTimeout(resolve, waitMs));
          }
        }

        if (lastError) {
          throw lastError;
        }

        sessionStorage.setItem(bookingSyncKey, "true");
        localStorage.removeItem("pendingAppointment");
        sessionStorage.removeItem("pendingAppointment");
        localStorage.removeItem("selectedDoctorId");
        localStorage.removeItem("selectedDate");
        localStorage.removeItem("selectedTime");
        localStorage.removeItem("selectedDuration");
        localStorage.setItem("paymentSuccess", "true");

        setBookingSyncStatus("success");
        setBookingSyncMessage("Appointment confirmed successfully.");
      } catch (error) {
        console.error("[PayFast Success] Booking confirmation error:", error);
        setBookingSyncStatus("failed");
        setBookingSyncMessage(
          "Payment was successful but booking confirmation encountered an issue. Please check your dashboard or contact support.",
        );
      }
    };

    finalizePayFastBooking();
  }, [paymentData, paymentProvider, searchParams]);

  const handleGoToDashboard = () => {
    router.push("/patient-dashboard");
  };

  if (loading) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "#f9fafb", gap: 16 }}>
        <div style={{ width: 48, height: 48, border: "3px solid #e5e7eb", borderTopColor: "#8C181B", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
        <p style={{ color: "#6b7280", fontSize: 15, fontWeight: 500 }}>Verifying your payment...</p>
      </div>
    );
  }

  return (
    <>
      <style>{"\
        @keyframes spin { to { transform: rotate(360deg); } }\
        @keyframes successPopupSlideIn {\
          from { transform: scale(0.85) translateY(-30px); opacity: 0; }\
          to { transform: scale(1) translateY(0); opacity: 1; }\
        }\
        @keyframes successFadeInUp {\
          from { opacity: 0; transform: translateY(16px); }\
          to { opacity: 1; transform: translateY(0); }\
        }\
        .success-popup-overlay {\
          position: fixed;\
          top: 0; left: 0; right: 0; bottom: 0;\
          background: rgba(0, 0, 0, 0.55);\
          backdrop-filter: blur(4px);\
          display: flex;\
          align-items: center;\
          justify-content: center;\
          z-index: 10000;\
          padding: 20px;\
        }\
        .success-popup-card {\
          background: #fff;\
          border-radius: 20px;\
          max-width: 800px;\
          width: 100%;\
          box-shadow: 0 25px 60px rgba(0, 0, 0, 0.2);\
          animation: successPopupSlideIn 0.4s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;\
          display: flex;\
          overflow: hidden;\
        }\
        .success-popup-left {\
          flex: 1;\
          padding: 48px 40px;\
          display: flex;\
          flex-direction: column;\
          justify-content: center;\
        }\
        .success-popup-right {\
          flex: 0 0 300px;\
          display: flex;\
          align-items: center;\
          justify-content: center;\
          background: linear-gradient(135deg, #fef2f2 0%, #fff5f5 100%);\
          padding: 30px;\
        }\
        .success-popup-title {\
          font-family: bahnschrift, Segoe UI, system-ui, sans-serif;\
          font-size: 40px;\
          font-weight: 700;\
          color: #1a1a1a;\
          margin: 0 0 4px 0;\
          line-height: 1.1;\
        }\
        .success-popup-subtitle {\
          font-family: bahnschrift, Segoe UI, system-ui, sans-serif;\
          font-size: 40px;\
          font-weight: 700;\
          color: #8C181B;\
          margin: 0 0 20px 0;\
          line-height: 1.1;\
        }\
        .success-popup-message {\
          font-size: 15px;\
          color: #555;\
          line-height: 1.7;\
          margin: 0 0 28px 0;\
          text-align: justify;\
        }\
        .success-popup-message a {\
          color: #8C181B;\
          font-weight: 600;\
          text-decoration: none;\
        }\
        .success-popup-message a:hover {\
          text-decoration: underline;\
        }\
        .success-popup-btn {\
          display: inline-block;\
          background: linear-gradient(90deg, #8C181B 0%, #B71C1C 100%);\
          color: #fff !important;\
          padding: 14px 36px;\
          border-radius: 10px;\
          font-size: 16px;\
          font-weight: 600;\
          text-decoration: none !important;\
          border: none;\
          cursor: pointer;\
          transition: all 0.3s ease;\
          text-align: center;\
          font-family: Inter, system-ui, sans-serif;\
        }\
        .success-popup-btn:hover {\
          transform: translateY(-2px);\
          box-shadow: 0 8px 24px rgba(140, 24, 27, 0.35);\
        }\
        .success-details-toggle {\
          margin-top: 16px;\
          font-size: 14px;\
          color: #8C181B;\
          cursor: pointer;\
          font-weight: 500;\
          display: inline-flex;\
          align-items: center;\
          gap: 6px;\
          background: none;\
          border: none;\
          padding: 0;\
          transition: opacity 0.2s;\
        }\
        .success-details-toggle:hover { opacity: 0.8; }\
        .success-details-panel {\
          margin-top: 20px;\
          padding: 20px;\
          background: #f9fafb;\
          border-radius: 12px;\
          border: 1px solid #e5e7eb;\
          animation: successFadeInUp 0.3s ease forwards;\
        }\
        .success-detail-row {\
          display: flex;\
          justify-content: space-between;\
          align-items: center;\
          padding: 10px 0;\
          border-bottom: 1px solid #f0f0f0;\
          font-size: 14px;\
        }\
        .success-detail-row:last-child { border-bottom: none; }\
        .success-detail-label { color: #6b7280; font-weight: 500; }\
        .success-detail-value {\
          color: #1f2937;\
          font-weight: 600;\
          font-family: SF Mono, Fira Code, monospace;\
          font-size: 13px;\
        }\
        .success-sync-badge {\
          display: inline-flex;\
          align-items: center;\
          gap: 6px;\
          padding: 8px 16px;\
          border-radius: 8px;\
          font-size: 13px;\
          font-weight: 500;\
          margin-top: 12px;\
        }\
        .success-sync-success { background: #ecfdf5; color: #065f46; border: 1px solid #a7f3d0; }\
        .success-sync-syncing { background: #eff6ff; color: #1e40af; border: 1px solid #bfdbfe; }\
        .success-sync-failed { background: #fef2f2; color: #991b1b; border: 1px solid #fecaca; }\
        .success-support-footer {\
          text-align: center;\
          padding: 24px 20px;\
          font-size: 13px;\
          color: #9ca3af;\
        }\
        .success-support-footer a { color: #8C181B; text-decoration: none; font-weight: 500; }\
        .success-support-footer a:hover { text-decoration: underline; }\
        @media (max-width: 768px) {\
          .success-popup-card { flex-direction: column; }\
          .success-popup-left { padding: 32px 24px; }\
          .success-popup-right { flex: none; padding: 24px; order: -1; }\
          .success-popup-title, .success-popup-subtitle { font-size: 28px; text-align: center; }\
          .success-popup-message { font-size: 14px; text-align: center; }\
          .success-popup-btn { width: 100%; text-align: center; }\
          .success-details-toggle { display: flex; justify-content: center; width: 100%; }\
          .success-detail-row { flex-direction: column; gap: 4px; text-align: center; }\
        }\
      "}</style>

      <div className="success-popup-overlay">
        <div style={{ width: "100%", maxWidth: 800 }}>
          <div className="success-popup-card">
            <div className="success-popup-left">
              <h1 className="success-popup-title">Payment</h1>
              <h2 className="success-popup-subtitle">Successful!</h2>

              <p className="success-popup-message">
                {"?? Congratulations! Your appointment has been successfully booked and confirmed. Your payment of "}
                <strong>
                  {"Rs. "}
                  {paymentData?.amount ? parseFloat(paymentData.amount).toLocaleString() : "\u2014"}
                </strong>
                {" is secured and your slot is reserved. You\u2019ll receive confirmation details shortly via email. If you don\u2019t receive the email within a few minutes, please check your spam folder or contact "}
                <a href="mailto:support@medcrossing.com">support@medcrossing.com</a>
                {". We\u2019re here for you!"}
              </p>

              {bookingSyncStatus !== "idle" && (
                <div className={"success-sync-badge " + (
                  bookingSyncStatus === "success" ? "success-sync-success" :
                  bookingSyncStatus === "syncing" ? "success-sync-syncing" :
                  "success-sync-failed"
                )}>
                  {bookingSyncStatus === "success" && "\u2705 "}
                  {bookingSyncStatus === "syncing" && "\u23F3 "}
                  {bookingSyncStatus === "failed" && "\u26A0\uFE0F "}
                  {bookingSyncStatus === "no-context" && "\u2139\uFE0F "}
                  {bookingSyncMessage}
                </div>
              )}

              <div style={{ marginTop: 24 }}>
                <button className="success-popup-btn" onClick={handleGoToDashboard}>
                  Go to Patient Dashboard
                </button>
              </div>

              <button
                className="success-details-toggle"
                onClick={() => setShowDetails(!showDetails)}
              >
                {showDetails ? "\u25B2 Hide" : "\u25BC View"} Transaction Details
              </button>

              {showDetails && (
                <div className="success-details-panel">
                  <div className="success-detail-row">
                    <span className="success-detail-label">Transaction Ref</span>
                    <span className="success-detail-value">{paymentData?.txnRef || "N/A"}</span>
                  </div>
                  <div className="success-detail-row">
                    <span className="success-detail-label">Amount Paid</span>
                    <span className="success-detail-value" style={{ color: "#059669", fontWeight: 700 }}>
                      {"Rs. " + (paymentData?.amount ? parseFloat(paymentData.amount).toLocaleString() : "0")}
                    </span>
                  </div>
                  {paymentData?.billRef && (
                    <div className="success-detail-row">
                      <span className="success-detail-label">Bill Reference</span>
                      <span className="success-detail-value">{paymentData.billRef}</span>
                    </div>
                  )}
                  <div className="success-detail-row">
                    <span className="success-detail-label">Response Code</span>
                    <span className="success-detail-value" style={{ background: "#ecfdf5", color: "#065f46", padding: "2px 10px", borderRadius: 6, fontSize: 12 }}>
                      {paymentData?.responseCode || "000"}
                    </span>
                  </div>
                  <div className="success-detail-row">
                    <span className="success-detail-label">Status</span>
                    <span className="success-detail-value" style={{ color: "#059669" }}>
                      {paymentData?.responseMessage || "Success"}
                    </span>
                  </div>
                  <div className="success-detail-row">
                    <span className="success-detail-label">Payment Method</span>
                    <span className="success-detail-value">
                      {paymentProvider === "payfast" ? "PayFast Pakistan" : "JazzCash"}
                      {" \u2014 "}
                      {paymentData?.paymentType || "Online Payment"}
                    </span>
                  </div>
                  <div className="success-detail-row">
                    <span className="success-detail-label">Date & Time</span>
                    <span className="success-detail-value">
                      {new Date().toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" })}
                    </span>
                  </div>
                </div>
              )}
            </div>

            <div className="success-popup-right">
              <Image
                src="/images/thank-you.svg"
                alt="Payment successful - Thank you"
                width={280}
                height={260}
                style={{ objectFit: "contain", maxWidth: "100%", height: "auto" }}
                priority
              />
            </div>
          </div>

          <div className="success-support-footer">
            {"Need help? Contact "}
            <a href="mailto:support@medcrossing.com">support@medcrossing.com</a>
            {" \u00B7 "}
            <a href="tel:+923001234567">+92 300 1234567</a>
          </div>
        </div>
      </div>
    </>
  );
}

export default function PaymentSuccess() {
  return (
    <Suspense
      fallback={
        <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "#f9fafb", gap: 16 }}>
          <div style={{ width: 48, height: 48, border: "3px solid #e5e7eb", borderTopColor: "#8C181B", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
          <p style={{ color: "#6b7280", fontSize: 15, fontWeight: 500 }}>Loading payment details...</p>
        </div>
      }
    >
      <PaymentSuccessContent />
    </Suspense>
  );
}
