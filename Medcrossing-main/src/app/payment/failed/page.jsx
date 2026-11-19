"use client";

import { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";

function getStoredPaymentId() {
  try {
    const raw =
      localStorage.getItem("pendingAppointment") ||
      sessionStorage.getItem("pendingAppointment");
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.paymentId || null;
  } catch (error) {
    return null;
  }
}

async function checkPayFastStatus(paymentId) {
  try {
    const response = await fetch(
      `/api/payfast-status?paymentId=${encodeURIComponent(paymentId)}`,
    );
    if (!response.ok) return null;
    return await response.json();
  } catch (error) {
    return null;
  }
}

function PaymentFailedContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [paymentData, setPaymentData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [paymentProvider, setPaymentProvider] = useState("payfast");

  useEffect(() => {
    let cancelled = false;

    const resolveFailedState = async () => {
      // Check for PayFast Pakistan params
      const pfPaymentId = searchParams.get("pf_payment_id") || searchParams.get("txnrefno");
      const mPaymentId = searchParams.get("m_payment_id") || searchParams.get("order_id") || searchParams.get("basket_id");
      const pfStatus = searchParams.get("payment_status") || searchParams.get("response_code") || searchParams.get("err_code");
      const pfAmount = searchParams.get("amount_gross") || searchParams.get("txnamt") || searchParams.get("amount");
      const pfMessage = searchParams.get("response_message") || searchParams.get("pp_ResponseMessage") || searchParams.get("err_msg");

      const normalizedPfStatus = (pfStatus || "").toString().trim();

      const isActuallySuccess =
        normalizedPfStatus === "00" ||
        normalizedPfStatus === "000" ||
        normalizedPfStatus === "0" ||
        normalizedPfStatus === "COMPLETE" ||
        normalizedPfStatus === "Success" ||
        normalizedPfStatus === "success";

      if (isActuallySuccess) {
        const query = searchParams.toString();
        router.replace(`/payment/success${query ? `?${query}` : ""}`);
        return;
      }

      // JazzCash params
      const txnRef = searchParams.get("pp_TxnRefNo");
      const responseCode = searchParams.get("pp_ResponseCode");
      const responseMessage = searchParams.get("pp_ResponseMessage");
      const amount = searchParams.get("pp_Amount");
      const billRef = searchParams.get("pp_BillReference");

      const isPayFastFlow = !!(pfPaymentId || mPaymentId || pfStatus || pfMessage);
      const isAmbiguous = !isPayFastFlow && !txnRef && !responseCode;

      // The gateway redirect can occasionally arrive here with no usable query string at
      // all (observed with bank/card transactions that go through an extra 3-D Secure hop),
      // even though the payment actually succeeded and the server-to-server IPN already
      // recorded it. Before showing the patient a false "failed" screen, double-check the
      // server-recorded status using the paymentId we saved locally before the redirect.
      if (isAmbiguous) {
        const storedPaymentId = getStoredPaymentId();

        if (storedPaymentId) {
          for (let attempt = 1; attempt <= 3; attempt += 1) {
            const result = await checkPayFastStatus(storedPaymentId);

            if (result?.found && result.status === "completed") {
              if (cancelled) return;
              const recoveredParams = new URLSearchParams({
                basket_id: storedPaymentId,
                payment_status: "COMPLETE",
              });
              if (result.transactionId) {
                recoveredParams.set("pf_payment_id", result.transactionId);
              }
              if (result.amount) {
                recoveredParams.set("amount_gross", String(result.amount));
              }
              router.replace(`/payment/success?${recoveredParams.toString()}`);
              return;
            }

            if (result?.found && (result.status === "failed" || result.status === "cancelled")) {
              break;
            }

            if (attempt < 3) {
              await new Promise((resolve) => setTimeout(resolve, 1500));
            }
          }
        }
      }

      if (cancelled) return;

      setPaymentProvider(isPayFastFlow ? "payfast" : "gateway");

      if (isPayFastFlow) {
        setPaymentData({
          txnRef: pfPaymentId || mPaymentId || "N/A",
          responseCode: pfStatus || "Failed",
          responseMessage: pfMessage || "Unable to process payment at this time.",
          amount: pfAmount || "0.00",
          billRef: mPaymentId || "",
          currency: "PKR",
        });
      } else {
        setPaymentData({
          txnRef: txnRef || "N/A",
          responseCode: responseCode || "Failed",
          responseMessage: responseMessage || "Unable to process payment at this time.",
          amount: amount ? (parseInt(amount) / 100).toFixed(2) : "0.00",
          billRef: billRef || "",
          currency: "PKR",
        });
      }

      setLoading(false);
    };

    resolveFailedState();

    return () => {
      cancelled = true;
    };
  }, [searchParams, router]);

  const handleRetryPayment = () => {
    router.push("/payment");
  };

  const handleGoHome = () => {
    router.push("/");
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-red-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Processing...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto">
        <div className="bg-white rounded-2xl shadow-xl overflow-hidden">
          {/* Header */}
          <div className="bg-gradient-to-r from-red-500 to-red-600 px-8 py-12 text-center">
            <div className="w-24 h-24 mx-auto mb-6 bg-white rounded-full flex items-center justify-center">
              <svg
                className="w-12 h-12 text-red-500"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </div>
            <h1 className="text-3xl font-bold text-white mb-2">❌ Payment Failed</h1>
            <p className="text-white text-opacity-90">
              We couldn't process your {paymentProvider === "payfast" ? "PayFast Pakistan" : "online"} payment
            </p>
          </div>

          {/* Payment Details */}
          <div className="px-8 py-8">
            <div className="space-y-4">
              {paymentData?.txnRef && (
                <div className="flex justify-between items-center py-3 border-b border-gray-200">
                  <span className="text-gray-600 font-medium">Transaction Reference:</span>
                  <span className="font-mono text-sm bg-gray-100 px-3 py-1 rounded">
                    {paymentData.txnRef}
                  </span>
                </div>
              )}

              <div className="flex justify-between items-center py-3 border-b border-gray-200">
                <span className="text-gray-600 font-medium">Amount:</span>
                <span className="text-2xl font-bold text-gray-700">
                  PKR {paymentData?.amount ? parseFloat(paymentData.amount).toLocaleString() : "0"}
                </span>
              </div>

              {paymentData?.billRef && (
                <div className="flex justify-between items-center py-3 border-b border-gray-200">
                  <span className="text-gray-600 font-medium">Bill Reference:</span>
                  <span className="font-mono text-sm">{paymentData.billRef}</span>
                </div>
              )}

              {paymentData?.responseCode && (
                <div className="flex justify-between items-center py-3 border-b border-gray-200">
                  <span className="text-gray-600 font-medium">Response Code:</span>
                  <span className="font-mono text-sm px-3 py-1 rounded bg-red-100 text-red-800">
                    {paymentData.responseCode}
                  </span>
                </div>
              )}

              <div className="flex justify-between items-center py-3 border-b border-gray-200">
                <span className="text-gray-600 font-medium">Error Message:</span>
                <span className="text-sm text-red-600 text-right max-w-xs">
                  {paymentData?.responseMessage}
                </span>
              </div>

              <div className="flex justify-between items-center py-3 border-b border-gray-200">
                <span className="text-gray-600 font-medium">Payment Method:</span>
                <span className="flex items-center gap-2">
                  <>
                    <span className="font-semibold text-blue-600">PayFast Pakistan</span>
                    <span className="text-sm text-gray-500">Secure Gateway</span>
                  </>
                </span>
              </div>

              <div className="flex justify-between items-center py-3">
                <span className="text-gray-600 font-medium">Date & Time:</span>
                <span className="text-sm text-gray-700">
                  {new Date().toLocaleString("en-PK", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </span>
              </div>
            </div>

            {/* Error Explanation */}
            <div className="mt-8 bg-red-50 border border-red-200 rounded-lg p-6">
              <h3 className="text-lg font-semibold text-red-800 mb-2">
                ❌ Why did this happen?
              </h3>
              <ul className="text-sm text-red-700 space-y-2">
                <li>• Session token expired or could not be verified</li>
                <li>• Transaction was declined by issuer/bank</li>
                <li>• Request fields failed gateway validation</li>
                <li>• Temporary network or gateway interruption</li>
              </ul>
            </div>

            {/* What to do next */}
            <div className="mt-6 bg-blue-50 border border-blue-200 rounded-lg p-6">
              <h3 className="text-lg font-semibold text-blue-800 mb-2">
                💡 What should you do?
              </h3>
              <ul className="text-sm text-blue-700 space-y-2">
                <li>• Retry payment to generate a fresh gateway session token</li>
                <li>• Confirm card/wallet details and available balance</li>
                <li>• Try again after a short wait if gateway is busy</li>
                <li>• Contact MedCrossing support if issue persists</li>
              </ul>
            </div>

            {/* Action Buttons */}
            <div className="mt-8 flex gap-4">
              <button
                onClick={handleRetryPayment}
                className="flex-1 bg-gradient-to-r from-red-600 to-red-700 text-white px-6 py-3 rounded-lg font-semibold hover:from-red-700 hover:to-red-800 transition-all shadow-md hover:shadow-lg"
              >
                🔄 Retry Payment
              </button>
              <button
                onClick={handleGoHome}
                className="flex-1 bg-white text-gray-700 px-6 py-3 rounded-lg font-semibold border-2 border-gray-300 hover:border-gray-400 transition-all"
              >
                Back to Home
              </button>
            </div>
          </div>
        </div>

        {/* Help Section */}
        <div className="mt-8 text-center text-sm text-gray-600">
          <p className="font-semibold mb-2">Need immediate help?</p>
          <div className="space-y-2">
            <div>
              <span className="font-medium">MedCrossing Support:</span>{" "}
              <a href="mailto:support@medcrossing.com" className="text-red-600 hover:underline">
                support@medcrossing.com
              </a>
              {" | "}
              <a href="tel:+923001234567" className="text-red-600 hover:underline">
                +92 300 1234567
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PaymentFailed() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-gray-50">
          <div className="text-center">
            <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-red-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Loading...</p>
          </div>
        </div>
      }
    >
      <PaymentFailedContent />
    </Suspense>
  );
}
