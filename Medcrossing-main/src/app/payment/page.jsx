"use client";
import React, { useState, useEffect } from "react";
import { loadStripe } from "@stripe/stripe-js";
import {
  Elements,
  CardElement,
  CardNumberElement,
  CardExpiryElement,
  CardCvcElement,
  useStripe,
  useElements,
} from "@stripe/react-stripe-js";
import { useRouter, useSearchParams } from "next/navigation";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../../lib/firebase";
import Image from "next/image";
import { useNotification } from "../../hooks/useNotification";
import { requireAuth, redirectToLogin } from "../../lib/authMiddleware";

// Stripe public key from environment variables
const stripePromise = loadStripe(
  process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || "pk_test_51QtVaDEZ9yLiaiGhf5C4Iks9JB4dKo4rRCg2NNLzUWEiY3HiDjYBdnEOvJDEFx84vZHRUk29AqvHDK0yJYi0HpF5005gxwkr0O",
);

// Stripe Elements styling
const elementOptions = {
  style: {
    base: {
      fontSize: "14px",
      color: "#1A1A1A",
      fontFamily: "Inter, sans-serif",
      "::placeholder": {
        color: "#aab7c4",
      },
      lineHeight: "29px",
    },
    invalid: {
      color: "#fa755a",
      iconColor: "#fa755a",
    },
  },
};

 function PaymentForm({ isEmbedded = false }) {
  // Use hooks after the 'use client' directive
  const stripe = useStripe();
  const elements = useElements();

  // Initialize notification hook with fallback
  let showNotification;
  try {
    const notificationHook = useNotification();
    showNotification =
      notificationHook?.showNotification ||
      ((message, type) => {
      });
  } catch (error) {
    // Fallback notification function
    showNotification = (message, type) => {
      alert(message);
    };
  }

  // State for form inputs
  const [method, setMethod] = useState("payfast");
  const [cardName, setCardName] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  const [showPopup, setShowPopup] = useState(false);
  const [amount, setAmount] = useState(null); // Stripe amount in cents, derived from appointment
  const [displayAmount, setDisplayAmount] = useState("Rs. --"); // For display purposes
  const [currency, setCurrency] = useState("USD"); // Currency for display
  const [cardComplete, setCardComplete] = useState({
    cardNumber: false,
    cardExpiry: false,
    cardCvc: false,
  });
  const [userData, setUserData] = useState(null); // To store user data
  // `isEmbedded` is now a prop passed in from the parent (see PaymentPage below),
  // not local state — removed the old useState + iframe-detection effect that
  // used to try to derive this on their own (see notes below).

  // EasyPaisa form states
  const [easypaisaPhone, setEasypaisaPhone] = useState("");
  const [easypaisaPin, setEasypaisaPin] = useState("");

  // JazzCash form states
  const [jazzcashPhone, setJazzcashPhone] = useState("");
  const [jazzcashPin, setJazzcashPin] = useState("");
  const [jazzcashCnic, setJazzcashCnic] = useState("");
  const [jazzcashAmountPkr, setJazzcashAmountPkr] = useState(null);
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedTime, setSelectedTime] = useState("");

  // PayFast Pakistan state (PKR)
  const [payfastAmountPkr, setPayfastAmountPkr] = useState(null);

  useEffect(() => {
    // Check authentication first
    const authCheck = requireAuth();

    if (!authCheck.authorized) {
      redirectToLogin();
      return;
    }

    // Payment page should only be accessible from proper flow, not directly
    const pendingAppointment = localStorage.getItem("pendingAppointment");
    let derivedDate = "";
    let derivedTime = "";
    let derivedAmountPkr = null;
    let derivedAmountUsdCents = null;
    if (!pendingAppointment && !isEmbedded) {
      window.location.href = '/';
      return;
    }

    // Parse appointment data to get currency and amount information
    if (pendingAppointment) {
      try {
        const appointmentData = JSON.parse(pendingAppointment);


        const exchangeRate = Number(appointmentData.exchangeRate) || 280;
        const parsedAppointmentAmount = Number(appointmentData.amount);
        const parsedConsultationFeeUsd = Number(appointmentData.consultationFeeUSD);
        const parsedConsultationFeePkr = Number(appointmentData.consultationFee);

        if (!Number.isNaN(parsedAppointmentAmount) && parsedAppointmentAmount > 0) {
          derivedAmountUsdCents = Math.round(parsedAppointmentAmount);
        } else if (!Number.isNaN(parsedConsultationFeeUsd) && parsedConsultationFeeUsd > 0) {
          derivedAmountUsdCents = Math.max(Math.round(parsedConsultationFeeUsd * 100), 1);
        } else {
          console.warn("WARN: No valid USD amount found in appointment data.");
        }

        if (!Number.isNaN(parsedConsultationFeePkr) && parsedConsultationFeePkr > 0) {
          derivedAmountPkr = Math.round(parsedConsultationFeePkr);
        } else if (derivedAmountUsdCents) {
          derivedAmountPkr = Math.round((derivedAmountUsdCents / 100) * exchangeRate);
        }

        derivedDate = appointmentData.selectedDate || appointmentData.appointmentDate || "";
        derivedTime = appointmentData.selectedTime || appointmentData.appointmentTime || "";
      } catch (e) {
        console.error("Could not parse pendingAppointment:", e);
      }
    }

    if (!derivedDate || !derivedTime) {
      const urlParams = new URLSearchParams(window.location.search);
      derivedDate =
        derivedDate ||
        urlParams.get("date") ||
        localStorage.getItem("selectedDate") ||
        "";
      derivedTime =
        derivedTime ||
        urlParams.get("time") ||
        localStorage.getItem("selectedTime") ||
        "";
    }

    if (derivedDate) {
      setSelectedDate(derivedDate);
    }

    if (derivedTime) {
      setSelectedTime(derivedTime);
    }

    if (derivedAmountPkr) {
      setJazzcashAmountPkr(derivedAmountPkr);
      // PayFast Pakistan uses PKR directly - no conversion needed
      setPayfastAmountPkr(derivedAmountPkr); // PKR amount for PayFast Pakistan
    }

    setUserData(authCheck.userData);

    if (derivedAmountUsdCents) {
      setAmount(derivedAmountUsdCents);
    } else {
      setAmount(null);
      console.warn("WARN: No valid Stripe amount available. Card payments will remain disabled until the booking data is refreshed.");
    }
  }, []);
  const getPaymentContext = () => {
    const pendingAppointment = localStorage.getItem("pendingAppointment");
    let appointmentFormData = {};

    if (pendingAppointment) {
      try {
        appointmentFormData = JSON.parse(pendingAppointment);
      } catch (error) {
        console.error("Error parsing appointment data:", error);
      }
    } else {
    }

    const urlParams = new URLSearchParams(window.location.search);
    const doctorId =
      appointmentFormData.doctorId ||
      urlParams.get("doctorId") ||
      localStorage.getItem("selectedDoctorId");

    const appointmentDate =
      appointmentFormData.selectedDate ||
      appointmentFormData.appointmentDate ||
      urlParams.get("date") ||
      localStorage.getItem("selectedDate");

    const appointmentTime =
      appointmentFormData.selectedTime ||
      appointmentFormData.appointmentTime ||
      urlParams.get("time") ||
      localStorage.getItem("selectedTime");

    const duration = "15 Min";


    const userDataFromStorage = localStorage.getItem("userData");
    let patientData = {
      patientName: "Patient User",
      patientFirstName: "Patient",
      patientLastName: "User",
      patientUserId: "",
      patientEmail: "",
      patientPhone: "",
      patientGender: "",
      patientAge: null,
      patientAddress: "",
      patientCountryCode: "",
      patientUsername: "",
      patientEmergencyContact: "",
      patientMedicalHistory: [],
      firstName: "Patient",
      lastName: "User",
      uid: "",
      email: "",
      phoneNumber: "",
      gender: "",
      age: null,
      address: "",
      countryCode: "",
      username: "",
      emergencyContact: "",
      medicalHistory: [],
    };

    if (userDataFromStorage) {
      try {
        const user = JSON.parse(userDataFromStorage);
        const firstName = user.firstName || user.first_name || "Patient";
        const lastName = user.lastName || user.last_name || "User";
        patientData = {
          patientName: `${firstName} ${lastName}`.trim(),
          patientFirstName: firstName,
          patientLastName: lastName,
          patientUserId: user.uid || user.id || "",
          patientEmail: user.email || user.emailAddress || "",
          patientPhone:
            user.phoneNumber || user.phone || user.mobileNumber || "",
          patientGender: user.gender || "",
          patientAge: user.age ?? null,
          patientAddress: user.address || "",
          patientCountryCode: user.countryCode || "",
          patientUsername: user.username || "",
          patientEmergencyContact: user.emergencyContact || "",
          patientMedicalHistory: Array.isArray(user.medicalHistory) ? user.medicalHistory : [],
          firstName: firstName,
          lastName: lastName,
          uid: user.uid || user.id || "",
          email: user.email || user.emailAddress || "",
          phoneNumber:
            user.phoneNumber || user.phone || user.mobileNumber || "",
          gender: user.gender || "",
          age: user.age ?? null,
          address: user.address || "",
          countryCode: user.countryCode || "",
          username: user.username || "",
          emergencyContact: user.emergencyContact || "",
          medicalHistory: Array.isArray(user.medicalHistory) ? user.medicalHistory : [],
        };
      } catch (error) {
        console.error("Error parsing user data:", error);
      }
    }

    return {
      pendingAppointment,
      appointmentFormData,
      doctorId,
      appointmentDate,
      appointmentTime,
      duration,
      patientData,
    };
  };

  const handleStripePayment = async () => {
    if (!stripe || !elements) {
      console.error("Stripe has not loaded yet.");
      showNotification("Error: Stripe has not loaded yet.", "error"); // Show notification
      return;
    }

    setIsProcessing(true);

    try {
      // Validate form data
      if (!cardName.trim()) {
        throw new Error("Please enter cardholder name");
      }

      // Check if all card elements are complete
      const cardNumberElement = elements.getElement(CardNumberElement);
      const cardExpiryElement = elements.getElement(CardExpiryElement);
      const cardCvcElement = elements.getElement(CardCvcElement);

      if (!cardNumberElement || !cardExpiryElement || !cardCvcElement) {
        throw new Error("Card elements not found");
      }

      const {
        pendingAppointment,
        appointmentFormData,
        doctorId,
        appointmentDate,
        appointmentTime,
        duration,
        patientData,
      } = getPaymentContext();

      // Debug amount value

      if (!amount || typeof amount !== "number" || amount < 1) {
        throw new Error("Invalid payment amount detected. Please restart the booking process.");
      }

      const safeAmount = Math.round(amount);

      if (appointmentDate) {
        setSelectedDate(appointmentDate);
      }

      if (appointmentTime) {
        setSelectedTime(appointmentTime);
      }

      // Create payment intent on server
      const response = await fetch("/api/create-payment-intent", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Appointment-Data": JSON.stringify({
            doctorId,
            appointmentDate: appointmentDate,
            appointmentTime: appointmentTime,
            duration: "15 Min", // Always 15 minutes
            selectedDate: appointmentDate,
            selectedTime: appointmentTime,
            ...patientData,
            ...appointmentFormData,
          }),
        },
        body: JSON.stringify({
          amount: safeAmount, // Use validated safe amount
          currency: "usd",
          payment_method_types: ["card"],
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to create payment intent");
      }

      const { client_secret, demo_mode } = await response.json();

      if (!client_secret) {
        throw new Error("No client secret received from server");
      }


      // Check if we're in demo mode
      if (demo_mode || client_secret.includes("pi_demo_")) {

        // Extract payment intent ID from client secret
        const paymentIntentId = client_secret.split("_client_secret")[0];

        // Demo: Simulate payment processing with realistic delay
        setTimeout(async () => {
          try {
            // Get patient and appointment data for storage
            const userData = localStorage.getItem("userData");
            const pendingAppointment =
              localStorage.getItem("pendingAppointment");

            let appointmentDataForStorage = {
              doctorId,
              appointmentDate: appointmentDate,
              appointmentTime: appointmentTime,
              duration: "15 Min", // Always 15 minutes
              selectedDate: appointmentDate,
              selectedTime: appointmentTime,
            };

            let recipientEmail = "";
            let realPatientName = "";
            let realDoctorName = "";

            if (userData) {
              try {
                const user = JSON.parse(userData);
                appointmentDataForStorage.patientName =
                  `${user.firstName || ""} ${user.lastName || ""}`.trim() ||
                  user.fullName ||
                  "Patient";
                appointmentDataForStorage.patientEmail = user.email || "";
                appointmentDataForStorage.patientPhone = user.phoneNumber || "";

                recipientEmail = user.email || "";
                realPatientName = appointmentDataForStorage.patientName;
              } catch (error) {
                console.error("Error parsing user data:", error);
              }
            }

            if (pendingAppointment) {
              try {
                const formData = JSON.parse(pendingAppointment);
                appointmentDataForStorage = {
                  ...appointmentDataForStorage,
                  ...formData,
                };
                // Extract doctor name if available in formData
                realDoctorName = formData.doctorName || formData.doctor?.name;
              } catch (error) {
                console.error("Error parsing appointment data:", error);
              }
            }


            // Simulate webhook call for payment completion with appointment data
            await fetch("/api/create-payment-intent", {
              method: "PUT",
              headers: {
                "Content-Type": "application/json",
                "X-Appointment-Data": JSON.stringify(appointmentDataForStorage),
              },
              body: JSON.stringify({
                payment_intent_id: paymentIntentId,
                status: "succeeded",
              }),
            });

            // Send payment success email via SendGrid
            try {
              const emailResponse = await fetch("/api/payment-email", {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({
                  type: "success",
                  patientEmail: appointmentDataForStorage.patientEmail || recipientEmail,
                  patientName: appointmentDataForStorage.patientName || realPatientName,
                  doctorName: appointmentDataForStorage.doctorName || realDoctorName || "Doctor",
                  appointmentDate: appointmentDate,
                  appointmentTime: appointmentTime,
                  amount: amount,
                  currency: "USD",
                  consultationFee: appointmentDataForStorage.consultationFee,
                  isVipAppointment: appointmentDataForStorage.isVipAppointment,
                  transactionId: paymentIntentId,
                  paymentMethod: "Demo Card Payment"
                }),
              });

              const emailResult = await emailResponse.json();
              if (emailResult.success) {
              } else {
                console.error("ERROR: Failed to send payment success email:", emailResult.error);
              }
            } catch (emailError) {
              console.error("ERROR: Error sending payment success email:", emailError);
            }

            // Clear pending appointment data and set success flag
            localStorage.removeItem("pendingAppointment");
            localStorage.removeItem("selectedDoctorId");
            localStorage.removeItem("selectedDate");
            localStorage.removeItem("selectedTime");
            localStorage.removeItem("selectedDuration");
            localStorage.setItem("paymentSuccess", "true");

            showNotification("Demo payment completed successfully!", "success"); // Show notification
          } catch (error) {
            console.error("Demo payment completion error:", error);
            showNotification("Demo payment completion error.", "error"); // Show notification

            // Send payment failure email
            try {
              const userData = localStorage.getItem("userData");
              let patientEmail = "";
              let patientName = "Patient";

              if (userData) {
                try {
                  const user = JSON.parse(userData);
                  patientEmail = user.email || "";
                  patientName = `${user.firstName || ""} ${user.lastName || ""}`.trim() || "Patient";
                } catch (parseError) {
                  console.error("Error parsing user data for failure email:", parseError);
                }
              }

              if (patientEmail) {
                const emailResponse = await fetch("/api/payment-email", {
                  method: "POST",
                  headers: {
                    "Content-Type": "application/json",
                  },
                  body: JSON.stringify({
                    type: "failure",
                    patientEmail: patientEmail,
                    patientName: patientName,
                    appointmentDate: appointmentDate,
                    appointmentTime: appointmentTime,
                    amount: amount,
                    errorMessage: error.message,
                  }),
                });

                const emailResult = await emailResponse.json();
                if (emailResult.success) {
                } else {
                  console.error("ERROR: Failed to send payment failure email:", emailResult.error);
                }
              }
            } catch (emailError) {
              console.error("ERROR: Error sending payment failure email:", emailError);
            }
          }

          setIsProcessing(false);
          setPaymentSuccess(true);
          setShowPopup(true);

          // Redirect to patient dashboard after 3 seconds
          setTimeout(() => {
            window.location.href = "/patient-dashboard";
          }, 3000);
        }, 2000);
        return;
      }

      // Real Stripe payment processing using Elements
      const result = await stripe.confirmCardPayment(client_secret, {
        payment_method: {
          card: cardNumberElement,
          billing_details: {
            name: cardName,
            email: patientData.patientEmail || "patient@example.com",
          },
        },
        receipt_email: patientData.patientEmail || "patient@example.com",
      });

      setIsProcessing(false);

      if (result.error) {
        console.error("Payment failed:", result.error);
        showNotification(
          result.error.message || "Payment failed. Please try again.",
          "error",
        ); // Show notification

        // Send payment failure email for real Stripe payment
        try {
          const emailResponse = await fetch("/api/payment-email", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              type: "failure",
              patientEmail: patientData.patientEmail,
              patientName: patientData.patientName,
              appointmentDate: appointmentDate,
              appointmentTime: appointmentTime,
              amount: amount,
              errorMessage: result.error.message,
              transactionId: result.error.payment_intent?.id || "N/A",
            }),
          });

          const emailResult = await emailResponse.json();
          if (emailResult.success) {
          } else {
            console.error("ERROR: Failed to send real payment failure email:", emailResult.error);
          }
        } catch (emailError) {
          console.error("ERROR: Error sending real payment failure email:", emailError);
        }
      } else {

        // Create appointment after successful real payment
        try {
          const realPaymentAppointmentData = {
            doctorId,
            appointmentDate: appointmentDate,
            appointmentTime: appointmentTime,
            duration: "15 Min", // Always 15 minutes
            selectedDate: appointmentDate, // Add these for consistency
            selectedTime: appointmentTime, // Add these for consistency
            ...patientData,
            ...appointmentFormData,
          };


          const appointmentCreationResponse = await fetch(
            "/api/create-payment-intent",
            {
              method: "PUT",
              headers: {
                "Content-Type": "application/json",
                "X-Appointment-Data": JSON.stringify(
                  realPaymentAppointmentData,
                ),
              },
              body: JSON.stringify({
                payment_intent_id: result.paymentIntent.id,
                status: "succeeded",
              }),
            },
          );

          const appointmentResult = await appointmentCreationResponse.json();

          if (!appointmentResult.success) {
            console.error(
              "Failed to create appointment:",
              appointmentResult.error,
            );
            showNotification("Failed to create appointment.", "error"); // Show notification
          }
        } catch (appointmentError) {
          console.error("Error creating appointment:", appointmentError);
          showNotification("Error creating appointment.", "error"); // Show notification
        }

        // Send payment success email for real Stripe payment
        try {
          const emailResponse = await fetch("/api/payment-email", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              type: "success",
              patientEmail: patientData.patientEmail,
              patientName: patientData.patientName,
              doctorName: patientData.doctorName || "Doctor",
              appointmentDate: appointmentDate,
              appointmentTime: appointmentTime,
              amount: amount,
              currency: "USD",
              consultationFee: appointmentFormData.consultationFee,
              isVipAppointment: appointmentFormData.isVipAppointment,
              transactionId: result.paymentIntent.id,
            }),
          });

          const emailResult = await emailResponse.json();
          if (emailResult.success) {
          } else {
            console.error("ERROR: Failed to send real payment success email:", emailResult.error);
          }
        } catch (emailError) {
          console.error("ERROR: Error sending real payment success email:", emailError);
        }

        setPaymentSuccess(true);
        setShowPopup(true);
        showNotification("Appointment confirmed! Your booking is successful. You'll receive confirmation details shortly.", "success");

        // Clear stored data after successful payment
        localStorage.removeItem("pendingAppointment");
        localStorage.removeItem("selectedDoctorId");
        localStorage.removeItem("selectedDate");
        localStorage.removeItem("selectedTime");
        localStorage.removeItem("selectedDuration");
        localStorage.setItem("paymentSuccess", "true");
      }
    } catch (error) {
      console.error("Error:", error);
      showNotification("Payment processing error: " + error.message, "error"); // Show notification
      setIsProcessing(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (method === "visa") {
      await handleStripePayment();
      return;
    }

    if (method === "easypaisa") {
      // EasyPaisa integration logic - Demo purpose
      if (!easypaisaPhone.trim() || !easypaisaPin.trim()) {
        showNotification("Please fill in all EasyPaisa fields", "error");
        return;
      }

      setIsProcessing(true);
      setTimeout(async () => {
        try {
          // Simulate EasyPaisa success and send email
          const userData = localStorage.getItem("userData");
          let patientEmail = "";
          let patientName = "Patient";

          if (userData) {
            try {
              const user = JSON.parse(userData);
              patientEmail = user.email || "";
              patientName = `${user.firstName || ""} ${user.lastName || ""}`.trim() || "Patient";
            } catch (parseError) {
              console.error("Error parsing user data:", parseError);
            }
          }

          // Send EasyPaisa payment success email
          if (patientEmail) {
            const emailResponse = await fetch("/api/payment-email", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                type: "success",
                patientEmail: patientEmail,
                patientName: patientName,
                paymentMethod: "EasyPaisa",
                appointmentDate: selectedDate,
                appointmentTime: selectedTime,
                amount: payfastAmountPkr,
                currency: "PKR",
                transactionId: `easypaisa_${Date.now()}`,
              }),
            });

            const emailResult = await emailResponse.json();
            if (emailResult.success) {
            }
          }

          setIsProcessing(false);
          setPaymentSuccess(true);
          setShowPopup(true);
          showNotification("EasyPaisa payment successful!", "success");
        } catch (error) {
          console.error("EasyPaisa payment error:", error);
          setIsProcessing(false);
          showNotification("EasyPaisa payment failed!", "error");
        }
      }, 2000);
      return;
    }

    if (method === "jazzcash") {
      if (!jazzcashPhone.trim() || !jazzcashPin.trim() || !jazzcashCnic.trim()) {
        showNotification("Please fill in all JazzCash fields (Account Number, PIN, and CNIC)", "error");
        return;
      }

      const cleanCnic = jazzcashCnic.replace(/[^0-9]/g, '');

      const normalizedCnic = cleanCnic || jazzcashCnic;

      let normalizedPhone = jazzcashPhone.replace(/[^0-9]/g, "");
      if (normalizedPhone.startsWith("92") && normalizedPhone.length === 12) {
        normalizedPhone = `0${normalizedPhone.slice(2)}`;
      }
      if (normalizedPhone.length !== 11) {
        showNotification(
          "Enter a valid 11-digit JazzCash mobile number (03XXXXXXXXX).",
          "error",
        );
        return;
      }

      const resolvedAmount = Number(jazzcashAmountPkr);
      if (!resolvedAmount || Number.isNaN(resolvedAmount)) {
        showNotification(
          "Unable to determine JazzCash charge amount. Please restart the booking flow.",
          "error",
        );
        return;
      }

      const {
        appointmentFormData,
        doctorId,
        appointmentDate,
        appointmentTime,
        duration,
        patientData,
      } = getPaymentContext();

      const resolvedDate = appointmentDate || selectedDate;
      const resolvedTime = appointmentTime || selectedTime;

      if (!resolvedDate || !resolvedTime) {
        showNotification(
          "Missing appointment schedule. Please restart the booking flow.",
          "error",
        );
        return;
      }

      setSelectedDate(resolvedDate);
      setSelectedTime(resolvedTime);

      setIsProcessing(true);

      try {
        const billReference =
          appointmentFormData.billReference ||
          appointmentFormData.referenceId ||
          `MC-${Date.now()}`;
        const description =
          appointmentFormData.description ||
          `Telemedicine appointment on ${resolvedDate} at ${resolvedTime}`;

        // Prepare request payload
        const requestPayload = {
          amount: resolvedAmount,
          currency: "PKR",
          description,
          billReference,
          mobileNumber: normalizedPhone,
          email: patientData.patientEmail,
          cnic: normalizedCnic, // Use full 13-digit CNIC
        };


        const createPaymentResponse = await fetch("/api/create-payment", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(requestPayload),
        });

        const createPaymentResult = await createPaymentResponse.json();


        if (!createPaymentResponse.ok || !createPaymentResult.ok) {
          const message =
            createPaymentResult.error ||
            createPaymentResult.message ||
            "JazzCash payment initiation failed.";

          // Log additional details for debugging
          console.error("ERROR: JazzCash payment failed:", {
            status: createPaymentResponse.status,
            error: createPaymentResult.error,
            data: createPaymentResult.data
          });

          throw new Error(message);
        }

        const responsePayload =
          createPaymentResult.data?.raw || createPaymentResult.data || {};
        const responseCode =
          responsePayload.pp_ResponseCode ||
          createPaymentResult.data?.pp_ResponseCode;
        const responseMessage =
          responsePayload.pp_ResponseMessage ||
          createPaymentResult.data?.pp_ResponseMessage;

        if (responseCode && responseCode !== "000") {
          throw new Error(
            responseMessage ||
            `JazzCash returned response code ${responseCode}.`,
          );
        }

        const transactionId =
          responsePayload.pp_TxnRefNo ||
          createPaymentResult.data?.pp_TxnRefNo ||
          `jazzcash_${Date.now()}`;

        const appointmentDataForStorage = {
          doctorId,
          appointmentDate: resolvedDate,
          appointmentTime: resolvedTime,
          duration: duration || "15 Min",
          selectedDate: resolvedDate,
          selectedTime: resolvedTime,
          paymentMethod: "JazzCash",
          transactionId,
          ...patientData,
          ...appointmentFormData,
        };

        try {
          await fetch("/api/create-payment-intent", {
            method: "PUT",
            headers: {
              "Content-Type": "application/json",
              "X-Appointment-Data": JSON.stringify(appointmentDataForStorage),
            },
            body: JSON.stringify({
              payment_intent_id: transactionId,
              status: "succeeded",
              payment_provider: "JazzCash",
            }),
          });
        } catch (appointmentError) {
          console.error(
            "JazzCash appointment persistence error:",
            appointmentError,
          );
        }

        // Temporarily disable JazzCash success email (SendGrid) per deployment request
        // if (patientData.patientEmail) {
        //   try {
        //     const emailResponse = await fetch("/api/payment-email", {
        //       method: "POST",
        //       headers: {
        //         "Content-Type": "application/json",
        //       },
        //       body: JSON.stringify({
        //         type: "success",
        //         patientEmail: patientData.patientEmail,
        //         patientName: patientData.patientName,
        //         doctorName:
        //           appointmentFormData.doctorName || "Doctor",
        //         appointmentDate: resolvedDate,
        //         appointmentTime: resolvedTime,
        //         amount: resolvedAmount,
        //         transactionId,
        //         paymentMethod: "JazzCash",
        //       }),
        //     });

        //     const emailResult = await emailResponse.json();
        //     if (!emailResult.success) {
        //       console.error(
        //         "Failed to send JazzCash success email:",
        //         emailResult.error,
        //       );
        //     }
        //   } catch (emailError) {
        //     console.error("JazzCash success email error:", emailError);
        //   }
        // }

        localStorage.removeItem("pendingAppointment");
        localStorage.removeItem("selectedDoctorId");
        localStorage.removeItem("selectedDate");
        localStorage.removeItem("selectedTime");
        localStorage.removeItem("selectedDuration");
        localStorage.setItem("paymentSuccess", "true");

        setPaymentSuccess(true);
        setShowPopup(true);
        showNotification("JazzCash payment successful!", "success");
      } catch (error) {
        console.error("JazzCash payment error:", error);

        // Check if this is a hash verification error in sandbox mode
        if (error.message && error.message.includes('hash verification failed')) {
          // In development/sandbox mode, show a more informative message
          const isDev = process.env.NODE_ENV === 'development' || window.location.hostname === 'localhost';

          if (isDev) {
            showNotification(
              "JazzCash payment failed due to hash verification. This may be a sandbox environment issue. Please check the console for details.",
              "warning",
            );
          } else {
            showNotification(
              "Payment verification failed. Please try again or contact support.",
              "error",
            );
          }
        } else {
          showNotification(
            `JazzCash payment failed: ${error.message || "Unexpected error."}`,
            "error",
          );
        }

        // Temporarily disable JazzCash failure email (SendGrid) per deployment request
        // try {
        //   if (patientData?.patientEmail) {
        //     const failureEmailResponse = await fetch("/api/payment-email", {
        //       method: "POST",
        //       headers: {
        //         "Content-Type": "application/json",
        //       },
        //       body: JSON.stringify({
        //         type: "failure",
        //         patientEmail: patientData.patientEmail,
        //         patientName: patientData.patientName,
        //         appointmentDate: resolvedDate,
        //         appointmentTime: resolvedTime,
        //         amount: resolvedAmount,
        //         errorMessage: error.message,
        //         paymentMethod: "JazzCash",
        //       }),
        //     });

        //     const failureEmailResult = await failureEmailResponse.json();
        //     if (!failureEmailResult.success) {
        //       console.error(
        //         "Failed to send JazzCash failure email:",
        //         failureEmailResult.error,
        //       );
        //     }
        //   }
        // } catch (emailError) {
        //   console.error("JazzCash failure email error:", emailError);
        // }
      } finally {
        setIsProcessing(false);
      }

      return;
    }

    // PayFast Pakistan payment handler (PKR)
    if (method === "payfast") {
      setIsProcessing(true);

      try {
        const {
          appointmentFormData,
          doctorId,
          appointmentDate,
          appointmentTime,
          duration,
          patientData,
        } = getPaymentContext();

        const resolvedDate = appointmentDate || selectedDate;
        const resolvedTime = appointmentTime || selectedTime;
        // Use PKR amount directly and enforce minimum PKR 10 to avoid FRMS rejection
        const rawAmountPkr = payfastAmountPkr || 100;
        const resolvedAmountPkr = Math.max(Math.round(rawAmountPkr), 10);

        if (rawAmountPkr < 10) {
          console.warn("WARN: PayFast amount too low (PKR " + rawAmountPkr + "), using minimum PKR 10. Low amounts trigger FRMS rejection.");
        }

        if (!resolvedDate || !resolvedTime) {
          showNotification(
            "Missing appointment schedule. Please restart the booking flow.",
            "error"
          );
          setIsProcessing(false);
          return;
        }


        // Call PayFast Pakistan API to get form data
        const response = await fetch("/api/payfast", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            amount: resolvedAmountPkr,
            amountPkr: resolvedAmountPkr,
            itemName: `Doctor Appointment - ${resolvedDate} at ${resolvedTime}`,
            itemDescription: `MedCrossing Telemedicine Consultation - PKR ${resolvedAmountPkr.toLocaleString()}`,
            patient: {
              firstName: patientData.patientFirstName || patientData.firstName || "",
              lastName: patientData.patientLastName || patientData.lastName || "",
              email: patientData.patientEmail || patientData.email || "",
              phone: patientData.patientPhone || patientData.phoneNumber || "",
              userId: patientData.patientId || "",
            },
            appointment: {
              doctorId,
              appointmentDate: resolvedDate,
              appointmentTime: resolvedTime,
              duration: duration || "15 Min",
              ...appointmentFormData,
            },
          }),
        });

        const result = await response.json();

        if (!response.ok || !result.ok) {
          console.error("ERROR: PayFast API error response:", result);
          // Show detailed error to help debug production issues
          const errorMsg = result.error || "Failed to initialize PayFast Pakistan payment";
          const debugInfo = result.debug ? ` (Gateway status: ${result.debug.gatewayStatus}, IP: ${result.debug.customerIp})` : "";
          throw new Error(errorMsg + debugInfo);
        }


        // Create a form and submit to PayFast Pakistan
        const form = document.createElement("form");
        form.method = "POST";
        form.action = result.data.formUrl || result.data.processUrl;

        // Add all form fields
        Object.entries(result.data.formData).forEach(([key, value]) => {
          if (value !== undefined && value !== null && value !== "") {
            const input = document.createElement("input");
            input.type = "hidden";
            input.name = key;
            input.value = String(value);
            form.appendChild(input);
          }
        });

        // Store pending appointment data for callback
        const pendingData = {
          ...appointmentFormData,
          doctorId,
          appointmentDate: resolvedDate,
          appointmentTime: resolvedTime,
          selectedDate: resolvedDate,
          selectedTime: resolvedTime,
          duration: duration || "15 Min",
          paymentProvider: "payfast",
          paymentMethod: "PayFast Pakistan",
          paymentId: result.data.paymentId,
          amount: resolvedAmountPkr,
          amountPkr: resolvedAmountPkr,
          currency: "PKR",
          ...patientData,
        };
        localStorage.setItem("pendingAppointment", JSON.stringify(pendingData));
        sessionStorage.setItem("pendingAppointment", JSON.stringify(pendingData));

        // Submit form to PayFast
        document.body.appendChild(form);
        form.submit();

      } catch (error) {
        console.error("ERROR: PayFast payment error:", error);
        showNotification(
          `PayFast payment failed: ${error.message || "Unexpected error."}`,
          "error"
        );
        setIsProcessing(false);
      }

      return;
    }
  };

  // Close popup and redirect to patient dashboard
  const handlePopupClose = () => {
    setShowPopup(false);
    // Direct navigation for demo
    window.location.href = "/patient-dashboard";
  };

  // Handle element changes
  const handleElementChange = (elementType) => (event) => {
    setCardComplete((prev) => ({
      ...prev,
      [elementType]: event.complete,
    }));
  };

  // Custom CSS for specific styling that Bootstrap doesn't cover
  const customStyles = `
    .custom-bg {
      background: linear-gradient(180deg, #f5f7fb 0%, #eef2f7 100%) !important;
    }
    .custom-title {
      font-family: 'bahnschrift', sans-serif;
    }
    .payment-image {
      width: 100%;
      max-width: 640px;
      height: 400px;
      object-fit: contain;
      display: block;
    }
    .payment-card {
      background-color: #FFFFFF;
      border-radius: 16px;
      width: 100%;
      max-width: 535px;
      border: 1px solid #e6ebf2;
      box-shadow: 0px 10px 30px rgba(20, 40, 80, 0.08);
      padding: 28px;
      min-height: 381px;
      margin: 0 auto;
    }
    .payment-method-title {
      font-weight: 600;
      font-size: 16px;
      line-height: 24px;
      color: #1f2937;
      margin-bottom: 16px;
    }
    .payment-btn {
      width: 100%;
      height: 72px;
      border-radius: 8px;
      background: #FFFFFF;
      cursor: pointer;
      outline: none;
      padding: 0;
      transition: all 0.3s ease;
    }
    .payment-btn-active {
      border: 1.5px solid #00457C;
      box-shadow: 0 6px 16px rgba(0, 69, 124, 0.14);
    }
    .payment-btn-inactive {
      border: 1px solid #E0E0E0;
    }
    .payment-btn:hover {
      transform: translateY(-2px);
      box-shadow: 0px 6px 20px 0px rgba(0, 0, 0, 0.1);
    }
    .payment-btn img {
      width: 100%;
      height: 100%;
      padding: 16px;
      object-fit: contain;
    }
    .payment-form {
      min-height: 219px;
      margin-left: 0;
      background-color: transparent;
      border-radius: 8px;
      box-shadow: none;
    }
    .form-label-custom {
      display: block;
      font-weight: 500;
      font-size: 12px;
      line-height: 20px;
      color: #1A1A1A;
    }
    .stripe-element {
      padding: 0;
      font-size: 12px;
      border: 1px solid #E5E7EB;
      border-radius: 5px;
      height: 29px;
      background-color: #F9FAFB;
      transition: border-color 0.3s ease;
      position: relative;
    }
    .stripe-element:focus-within {
      border-color: #8C181B;
      box-shadow: 0 0 0 2px rgba(140, 24, 27, 0.1);
    }
    .form-input-custom {
      padding: 10px 16px;
      font-size: 12px;
      border: 1px solid #E5E7EB;
      border-radius: 5px;
      height: 29px;
      outline: none;
      font-family: 'bahnschrift', sans-serif;
      background-color: #F9FAFB;
      transition: border-color 0.3s ease;
      width: 100%;
    }
    .form-input-custom:focus {
      border-color: #8C181B;
      box-shadow: 0 0 0 2px rgba(140, 24, 27, 0.1);
    }
    .card-number-input {
      width: 256px;
      max-width: 100%;
    }
    .expiry-cvv-input {
      width: 119px;
      max-width: 100%;
    }
    .expiry-input-padding {
      padding: 10px 40px 10px 16px;
    }
    .cvv-input-margin {
      margin-left: -13px;
    }
    .cardholder-input {
      padding: 8px 16px;
      margin-top: -7px;
    }
    .tickbox-icon {
      display: block;
    }
    .tickbox-cardholder {
      margin-top: -8px;
    }
    .confirm-btn {
      background: linear-gradient(90deg, #8C181B 0%, #B71C1C 100%);
      border: none;
      border-radius: 10px;
      margin-left: 0;
      padding: 12px 24px;
      font-size: 16px;
      font-weight: 600;
      line-height: 24px;
      color: #FFFFFF;
      cursor: pointer;
      transition: all 0.3s ease;
      height: 46px;
      width: 100%;
      max-width: 100%;
      box-shadow: 0px 1px 2px 0px rgba(0, 0, 0, 0.05);
    }
    .confirm-btn:hover {
      transform: translateY(-1px);
      box-shadow: 0px 4px 12px 0px rgba(140, 24, 27, 0.3);
    }
    .confirm-btn:disabled {
      opacity: 0.6;
      cursor: not-allowed;
      transform: none;
      box-shadow: 0px 1px 2px 0px rgba(0, 0, 0, 0.05);
    }
    .payment-methods-gap {
      gap: 12px;
    }
    .form-inputs-gap {
      gap: 16px;
      max-width: 330px;
    }
    .input-with-icon {
      gap: 4px;
      display: flex;
      align-items: center;
    }
    .input-with-icon > .stripe-element,
    .input-with-icon > .form-control {
      flex: 1;
    }
    .input-with-icon > img {
      flex-shrink: 0;
    }
    .label-spacing-1 {
      margin-top: -5px;
      margin-bottom: 5px;
    }
    .label-spacing-2 {
      margin-top: 5px;
      margin-bottom: 2px;
    }
    .label-spacing-3 {
      margin-top: 6px;
      margin-bottom: 1px;
      margin-left: -12px;
    }
    .form-section-1 {
      margin-bottom: 8px;
    }
    .form-section-3 {
      margin-top: 16px;
    }
    .btn-container {
      margin-top: 16px;
    }
    .hr-padding {
      padding: 0 65px;
    }
    .success-message {
      background: linear-gradient(90deg, #28a745 0%, #20c997 100%);
      color: white;
      padding: 12px;
      border-radius: 8px;
      text-align: center;
      margin-top: 16px;
      font-weight: 600;
    }
    .amount-badge {
      font-size: 13px;
      line-height: 20px;
      color: #8C181B;
      font-weight: 600;
      background: #fff;
      border: 1px solid #ead5d6;
      border-radius: 999px;
      padding: 6px 12px;
      white-space: nowrap;
    }
    .payfast-panel {
      padding: 20px;
      background: linear-gradient(180deg, #f9fbff 0%, #f4f7fc 100%);
      border: 1px solid #dbe7f3;
      border-radius: 12px;
      text-align: center;
    }
    .payfast-icon {
      width: 56px;
      height: 56px;
      background-color: #00457C;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0 auto 14px;
      color: #fff;
      font-size: 14px;
      font-weight: 700;
      letter-spacing: 0.5px;
    }
    .payfast-title {
      color: #00457C;
      font-weight: 700;
      margin-bottom: 10px;
      font-size: 16px;
    }
    .payfast-copy {
      font-size: 13px;
      color: #4b5563;
      margin-bottom: 14px;
      line-height: 1.6;
    }
    .payfast-tags {
      display: flex;
      justify-content: center;
      gap: 8px;
      flex-wrap: wrap;
      margin-bottom: 12px;
    }
    .payfast-tag {
      padding: 5px 10px;
      background-color: #eaf4ff;
      border-radius: 999px;
      font-size: 11px;
      color: #0f4f8a;
      border: 1px solid #cfe3f8;
      font-weight: 600;
    }
    .payfast-amount {
      font-size: 16px;
      color: #111827;
      font-weight: 700;
      margin: 0;
    }
    .popup-overlay {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background-color: rgba(0, 0, 0, 0.5);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 9999;
    }
    .popup-container-horizontal {
      background: white;
      border-radius: 16px;
      padding: 40px;
      max-width: 756px;
      width: 90%;
      box-shadow: 0px 20px 40px rgba(0, 0, 0, 0.15);
      position: relative;
      animation: popupSlideIn 0.3s ease-out;
      display: flex;
      align-items: center;
      gap: 40px;
    }
    @keyframes popupSlideIn {
      from {
        transform: scale(0.8) translateY(-20px);
        opacity: 0;
      }
      to {
        transform: scale(1) translateY(0);
        opacity: 1;
      }
    }
    .popup-text-section {
      flex: 1;
      text-align: left;
      display: flex;
      flex-direction: column;
      justify-content: center;
    }
    .popup-image-section {
      flex: 0 0 300px;
      display: flex;
      justify-content: center;
      align-items: center;
    }
    .popup-title {
      font-family: 'bahnschrift', sans-serif;
      font-size: 43px;
      color: #333;
      margin-bottom: 8px;
    }
    .popup-subtitle {
      font-family: 'bahnschrift', sans-serif;
      font-size: 43px;
      color: #8C181B;
      margin-bottom: 20px;
    }
    .popup-message {
      font-family: 'bahnschrift', sans-serif;
      font-size: 16px;
      color: #666;
      line-height: 1.5;
      margin-bottom: 30px;
      text-align: justify;
    }
    .popup-button {
      background: linear-gradient(90deg, #8C181B 0%, #B71C1C 100%);
      border: none;
      border-radius: 8px;
      padding: 12px 32px;
      font-size: 16px;
      font-weight: 600;
      color: white;
      cursor: pointer;
      transition: all 0.3s ease;
      font-family: 'Inter', sans-serif;
    }
    .popup-button:hover {
      transform: translateY(-2px);
      box-shadow: 0px 8px 20px rgba(140, 24, 27, 0.3);
    }
    .popup-image-placeholder {
      width: 200px;
      height: 150px;
      background: linear-gradient(135deg, #8C181B, #B71C1C);
      border-radius: 12px;
      margin: 0 auto 20px auto;
      display: flex;
      align-items: center;
      justify-content: center;
      color: white;
      font-size: 48px;
      font-weight: bold;
    }

    /* Responsive design for mobile */
    @media (max-width: 768px) {
      .popup-container-horizontal {
        flex-direction: column;
        gap: 20px;
        padding: 30px 20px;
        max-width: 90%;
      }
      .popup-text-section {
        text-align: center;
      }
      .popup-image-section {
        flex: none;
        order: -1;
      }
      .popup-title {
        font-size: 28px;
      }
      .popup-subtitle {
        font-size: 20px;
      }
      .popup-message {
        font-size: 14px;
        text-align: center;
      }
      
      /* Payment page mobile responsive styles */
      .container.py-5 {
        padding: 20px 15px !important;
      }
      
      .custom-title {
        font-size: 20px !important;
        margin-bottom: 8px !important;
      }
      
      .payment-image {
        display: none !important;
      }
      
      .payment-card {
        margin-left: 0 !important;
        padding: 24px 20px !important;
        max-width: 100% !important;
        height: auto !important;
        box-shadow: 0px 2px 12px 0px rgba(0, 0, 0, 0.1);
      }
      
      .payment-method-title {
        font-size: 15px;
        margin-bottom: 20px;
        font-weight: 500;
      }
      
      .payment-btn {
        width: 100% !important;
        height: 60px !important;
        margin-bottom: 12px;
        font-size: 14px;
      }
      
      .payment-methods-gap {
        gap: 12px !important;
      }

      .amount-badge {
        font-size: 12px;
        padding: 5px 10px;
      }

      .payfast-panel {
        padding: 16px;
      }

      .payfast-copy {
        font-size: 12px;
      }

      .payfast-amount {
        font-size: 15px;
      }
      
      .payment-form {
        width: 100% !important;
        margin-left: 0 !important;
        margin-top: 24px !important;
        padding: 24px 16px !important;
        height: auto !important;
        box-shadow: none !important;
        background-color: transparent !important;
      }
      
      .card-number-input {
        width: 100% !important;
        max-width: 100% !important;
      }
      
      .expiry-cvv-input {
        width: 100% !important;
        max-width: 100% !important;
      }
      
      .stripe-element {
        height: 48px !important;
        font-size: 14px !important;
        padding: 0 !important;
      }
      
      .form-input-custom {
        height: 48px !important;
        padding: 12px 16px !important;
        font-size: 14px !important;
      }
      
      .form-label-custom {
        font-size: 13px !important;
        margin-bottom: 8px !important;
        font-weight: 600 !important;
      }
      
      .confirm-btn {
        width: 100% !important;
        margin-left: 0 !important;
        font-size: 15px;
        height: 48px !important;
        margin-top: 16px !important;
      }
      
      .hr-padding {
        padding: 0 15px !important;
      }
      
      .form-inputs-gap {
        max-width: 100% !important;
        gap: 16px !important;
      }
      
      .btn-container {
        margin-top: 20px !important;
      }
      
      .row.g-0 {
        flex-direction: column !important;
      }
      
      .col-lg-6 {
        padding: 0 !important;
      }
      
      .col-md-4,
      .col-md-8 {
        width: 100% !important;
        padding: 0 !important;
      }
      
      .form-section-1,
      .form-section-3 {
        margin-bottom: 20px !important;
      }
      
      .input-with-icon {
        width: 100% !important;
        display: flex !important;
        align-items: center !important;
        gap: 4px !important;
      }
      
      .input-with-icon > .stripe-element,
      .input-with-icon > .form-control {
        flex: 1 !important;
      }
      
      .input-with-icon img {
        width: 24px !important;
        height: 24px !important;
        flex-shrink: 0 !important;
      }
      
      /* Expiry and CVV side by side */
      .d-flex.gap-3 {
        display: flex !important;
        gap: 12px !important;
      }
      
      .d-flex.gap-3 > div {
        flex: 1 !important;
      }
      
      .d-flex.gap-3 .stripe-element {
        width: 100% !important;
      }
      
      .label-spacing-2,
      .label-spacing-3 {
        margin: 0 !important;
        margin-bottom: 8px !important;
      }
      
      .expiry-input-padding,
      .cvv-input-margin {
        margin: 0 !important;
        padding: 0 !important;
      }
      
      .cardholder-input {
        margin-top: 0 !important;
      }
      
      .tickbox-icon,
      .tickbox-cardholder {
        margin: 0 !important;
      }
    }
    
    @media (max-width: 576px) {
      .container.py-5 {
        padding: 15px 10px !important;
      }
      
      .custom-title {
        font-size: 18px !important;
      }
      
      .payment-card {
        padding: 20px 16px !important;
      }
      
      .payment-btn {
        height: 55px !important;
        font-size: 13px;
      }
      
      .payment-method-title {
        font-size: 14px;
      }
      
      .payment-form {
        padding: 0 !important;
      }
      
      .form-label-custom {
        font-size: 13px !important;
        font-weight: 600 !important;
      }
      
      .form-input-custom,
      .stripe-element {
        font-size: 14px !important;
        height: 46px !important;
      }
      
      .form-input-custom {
        padding: 11px 14px !important;
      }
      
      .confirm-btn {
        font-size: 14px;
        height: 46px !important;
        padding: 12px 20px;
      }
      
      .hr-padding {
        padding: 0 10px !important;
      }
      
      .popup-title {
        font-size: 24px;
      }
      
      .popup-subtitle {
        font-size: 18px;
      }
      
      .popup-message {
        font-size: 13px;
      }
      
      .popup-button {
        font-size: 14px;
        padding: 10px 24px;
      }

      .payfast-panel {
        padding: 14px;
      }

      .payfast-title {
        font-size: 15px;
      }

      .payfast-tags {
        gap: 6px;
      }

      .payfast-tag {
        font-size: 10px;
        padding: 4px 8px;
      }
      
      .input-with-icon img {
        width: 22px !important;
        height: 22px !important;
      }
      
      .d-flex.gap-3 {
        gap: 10px !important;
      }
    }
    
    @media (max-width: 992px) {
      .payment-card {
        margin-left: 0 !important;
      }
    }
    
    /* Additional mobile improvements */
    @media (max-width: 768px) {
      .d-flex.justify-content-between.align-items-center {
        flex-direction: column !important;
        align-items: flex-start !important;
        gap: 8px;
      }
      
      .d-flex.justify-content-between.align-items-center > div {
        width: 100%;
      }
    }
  `;

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: customStyles }} />
      <div className="min-vh-100 custom-bg">
        <div className="container-fluid px-0">
          <div className="container py-5 px-3 px-lg-4">
            <div className="d-flex justify-content-between align-items-center mb-4">
              <h1 className="fw-bold mb-0 custom-title">Payment method</h1>
              <div className="amount-badge">
                Amount: {displayAmount}
              </div>
            </div>
            <div className="hr-padding">
              <hr className="border-0 mt-0 mb-5 custom-hr" />
            </div>
            <div className="row g-0">
              <div className="col-lg-6 pe-5">
                <img
                  src="/images/payment-card.svg"
                  alt="Payment Methods"
                  className="img-fluid ms-5 payment-image"
                />
              </div>

              {/* Right Column - Payment Form */}
              <div className="col-lg-6">
                <div className="payment-card">
                  <div className="h-100">
                    <div className="row g-0">
                      {/* Payment Methods - Left Side */}
                      <div className="col-md-4 pe-4">
                        <h5 className="payment-method-title">Payment method</h5>
                        <div className="d-flex flex-column payment-methods-gap">
                          {/*
                          <button
                            type="button"
                            className={`btn payment-btn ${method === "visa" ? "payment-btn-active" : "payment-btn-inactive"} d-flex align-items-center justify-content-center p-0`}
                            onClick={() => setMethod("visa")}
                          >
                            <Image
                              src="/images/visa.svg"
                              alt="Visa"
                              className="img-fluid"
                              width={10}
                              height={10}
                            />
                          </button>
                          <button
                            type="button"
                            className={`btn payment-btn ${method === "easypaisa" ? "payment-btn-active" : "payment-btn-inactive"} d-flex align-items-center justify-content-center p-0`}
                            onClick={() => setMethod("easypaisa")}
                          >
                            <div style={{
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              width: "100%",
                              height: "100%",
                              backgroundColor: "#00A651",
                              color: "white",
                              fontWeight: "bold",
                              fontSize: "10px",
                              fontFamily: "Inter, sans-serif"
                            }}>
                              EasyPaisa
                            </div>
                          </button>
                          */}
                          {/* JazzCash temporarily disabled */}
                          <button
                            type="button"
                            className={`btn payment-btn ${method === "payfast" ? "payment-btn-active" : "payment-btn-inactive"} d-flex align-items-center justify-content-center`}
                            onClick={() => setMethod("payfast")}
                          >
                            <div style={{
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              width: "100%",
                              height: "100%",
                              backgroundColor: "#00457C",
                              color: "white",
                              fontWeight: "bold",
                              fontSize: "10px",
                              fontFamily: "Inter, sans-serif"
                            }}>
                              PayFast
                            </div>
                          </button>
                        </div>
                      </div>

                      <div
                        className="col-md-8 ps-4"
                        style={{ paddingTop: "0" }}
                      >
                        <form onSubmit={handleSubmit} className="payment-form">
                          {/*
                          {method === "visa" && (
                            <>
                              <div className="form-section-1">
                                <label className="form-label form-label-custom label-spacing-1">
                                  Card Number
                                </label>
                                <div className="position-relative d-flex align-items-center">
                                  <div className="d-flex align-items-center input-with-icon">
                                    <div className="stripe-element card-number-input">
                                      <CardNumberElement
                                        options={elementOptions}
                                        onChange={handleElementChange(
                                          "cardNumber",
                                        )}
                                      />
                                    </div>
                                    {cardComplete.cardNumber && (
                                      <Image
                                        style={{
                                          borderRadius: "5px",
                                          border:
                                            "1px solid rgba(140, 24, 27, 1)",
                                          padding: "4px",
                                        }}
                                        src="/images/payment-red-tick.svg"
                                        alt="valid"
                                        width={27}
                                        height={29}
                                      />
                                    )}
                                  </div>
                                </div>
                              </div>
                              <div className="d-flex mb-3 form-inputs-gap">
                                <div
                                  className="flex-fill"
                                  style={{ minWidth: "120px" }}
                                >
                                  <label className="form-label form-label-custom label-spacing-2">
                                    Expiration Date
                                  </label>
                                  <div className="position-relative d-flex align-items-center">
                                    <div className="stripe-element expiry-cvv-input">
                                      <CardExpiryElement
                                        options={elementOptions}
                                        onChange={handleElementChange(
                                          "cardExpiry",
                                        )}
                                      />
                                    </div>
                                  </div>
                                </div>
                                <div
                                  className="flex-fill"
                                  style={{ minWidth: "120px" }}
                                >
                                  <div className="d-flex justify-content-between align-items-center">
                                    <label className="form-label form-label-custom label-spacing-3">
                                      CVV
                                    </label>
                                  </div>
                                  <div className="position-relative d-flex align-items-center">
                                    <div className="d-flex align-items-center input-with-icon">
                                      <div className="stripe-element expiry-cvv-input cvv-input-margin">
                                        <CardCvcElement
                                          options={elementOptions}
                                          onChange={handleElementChange(
                                            "cardCvc",
                                          )}
                                        />
                                      </div>
                                      {cardComplete.cardCvc && (
                                        <Image
                                          style={{
                                            borderRadius: "5px",
                                            border:
                                              "1px solid rgba(140, 24, 27, 1)",
                                            padding: "4px",
                                          }}
                                          src="/images/payment-red-tick.svg"
                                          alt="valid"
                                          width={27}
                                          height={29}
                                        />
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </div>
                              <div className="form-section-3">
                                <label className="form-label form-label-custom mb-2">
                                  Card Holder Name
                                </label>
                                <div className="position-relative d-flex align-items-center">
                                  <div className="d-flex align-items-center input-with-icon">
                                    <input
                                      type="text"
                                      className="form-control form-input-custom card-number-input cardholder-input"
                                      placeholder="John Doe"
                                      value={cardName}
                                      onChange={(e) => {
                                        const value = e.target.value;
                                        // Only allow letters and spaces
                                        if (/^[a-zA-Z\s]*$/.test(value)) {
                                          setCardName(value);
                                        }
                                      }}
                                      required
                                    />
                                    {cardName.trim().length >= 3 && /^[a-zA-Z\s]+$/.test(cardName.trim()) && (
                                      <Image
                                        style={{
                                          borderRadius: "5px",
                                          border:
                                            "1px solid rgba(140, 24, 27, 1)",
                                          padding: "4px",
                                        }}
                                        src="/images/payment-red-tick.svg"
                                        alt="valid"
                                        width={27}
                                        height={29}
                                      />
                                    )}
                                  </div>
                                </div>
                              </div>
                            </>
                          )}

                          {method === "easypaisa" && (
                            <>
                              <div className="form-section-1">
                                <label className="form-label form-label-custom label-spacing-1">
                                  EasyPaisa Account Number
                                </label>
                                <div className="position-relative d-flex align-items-center">
                                  <div className="d-flex align-items-center input-with-icon">
                                    <input
                                      type="tel"
                                      className="form-control form-input-custom card-number-input"
                                      placeholder="03XXXXXXXXX"
                                      value={easypaisaPhone}
                                      onChange={(e) => setEasypaisaPhone(e.target.value)}
                                      maxLength="11"
                                      required
                                    />
                                    {easypaisaPhone.length === 11 && (
                                      <Image
                                        style={{
                                          borderRadius: "5px",
                                          border: "1px solid rgba(140, 24, 27, 1)",
                                          padding: "4px",
                                        }}
                                        src="/images/payment-red-tick.svg"
                                        alt="valid"
                                        width={27}
                                        height={29}
                                      />
                                    )}
                                  </div>
                                </div>
                              </div>
                              <div className="form-section-3">
                                <label className="form-label form-label-custom mb-2">
                                  EasyPaisa PIN
                                </label>
                                <div className="position-relative d-flex align-items-center">
                                  <div className="d-flex align-items-center input-with-icon">
                                    <input
                                      type="password"
                                      className="form-control form-input-custom card-number-input cardholder-input"
                                      placeholder="Enter your PIN"
                                      value={easypaisaPin}
                                      onChange={(e) => setEasypaisaPin(e.target.value)}
                                      maxLength="5"
                                      required
                                    />
                                    {easypaisaPin.length >= 4 && (
                                      <Image
                                        style={{
                                          borderRadius: "5px",
                                          border: "1px solid rgba(140, 24, 27, 1)",
                                          padding: "4px",
                                        }}
                                        src="/images/payment-red-tick.svg"
                                        alt="valid"
                                        width={27}
                                        height={29}
                                      />
                                    )}
                                  </div>
                                </div>
                              </div>
                            </>
                          )}
                          */}

                          {/* JazzCash form temporarily disabled */}

                          {method === "payfast" && (
                            <>
                              <div className="form-section-1">
                                <div className="payfast-panel">
                                  <div className="payfast-icon">PF</div>
                                  <h6 className="payfast-title">
                                    PayFast Pakistan Secure Checkout
                                  </h6>
                                  <p className="payfast-copy">
                                    You will be redirected to PayFast Pakistan to complete your payment securely.
                                    Please keep your mobile and email accessible for transaction verification.
                                  </p>
                                  <div className="payfast-tags">
                                    <span className="payfast-tag">Visa</span>
                                    <span className="payfast-tag">Mastercard</span>
                                    <span className="payfast-tag">Secure Checkout</span>
                                  </div>
                                  {payfastAmountPkr && (
                                    <p className="payfast-amount">
                                      Amount: PKR {payfastAmountPkr.toLocaleString()}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </>
                          )}
                        </form>

                        {paymentSuccess && (
                          <div className="success-message">
                            Payment Successful!
                          </div>
                        )}

                        <div className="w-100 d-flex justify-content-center btn-container">
                          <button
                            type="submit"
                            onClick={handleSubmit}
                            disabled={isProcessing}
                            className="btn confirm-btn d-flex align-items-center justify-content-center"
                          >
                            {isProcessing ? "Processing..." : "Proceed to PayFast"}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Payment Success Popup */}
        {showPopup && (
          <div className="popup-overlay" onClick={handlePopupClose}>
            <div
              className="popup-container-horizontal"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Left Side - Text Content */}
              <div className="popup-text-section">
                <h2 className="popup-title">Payment</h2>
                <h3 className="popup-subtitle">Successful!</h3>

                <p className="popup-message">
                  Congratulations! Your appointment has been successfully booked and confirmed.
                  Your payment is secured and your slot is reserved. We're processing your
                  confirmation details and you'll receive appointment information shortly via email.
                  If you don't receive the email within a few minutes, please check your spam folder
                  or contact our support team. Need immediate assistance? Reach out to{' '}
                  <a
                    href="mailto:support@medcrossing.com"
                    style={{
                      color: '#007bff',
                      textDecoration: 'none',
                      fontWeight: '500'
                    }}
                    onMouseEnter={(e) => {
                      e.target.style.textDecoration = 'underline';
                    }}
                    onMouseLeave={(e) => {
                      e.target.style.textDecoration = 'none';
                    }}
                  >
                    support@medcrossing.com
                  </a>. We're here for you!
                </p>

                <a
                  href="/patient-dashboard"
                  className="btn btn-primary popup-button text-decoration-none"
                >
                  Go To Patient Dashboard
                </a>
              </div>

              {/* Right Side - Image */}
              <div className="popup-image-section">
                <Image
                  src="/images/thank-you.svg"
                  alt="Thank you"
                  width={300}
                  height={280}
                  style={{ objectFit: "contain" }}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

// Import NotificationProvider
import { NotificationProvider } from "../../contexts/NotificationContext";
import { NotificationContainer } from "../../components/NotificationContainer/NotificationContainer";

export default function PaymentPage({ searchParams }) {
  const isEmbedded = searchParams?.embedded === "true";

  return (
    <NotificationProvider>
      <Elements stripe={stripePromise}>
        <PaymentForm isEmbedded={isEmbedded} />
      </Elements>
      <NotificationContainer />
    </NotificationProvider>
  );
}