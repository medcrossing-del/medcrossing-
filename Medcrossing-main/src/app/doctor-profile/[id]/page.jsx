"use client";
import React, { useState } from "react";
import { useParams } from "next/navigation";
import DoctorProfile from "../../../components/DoctorProfile/DoctorProfile";
import PaymentPage from "../../payment/page";

// Main page component for Next.js routing
export default function DoctorProfilePage() {
  const params = useParams();
  const doctorId = params?.id;

  // "profile" -> picking date/time and filling the appointment form (unchanged UI).
  // "payment" -> paying for the slot just selected, rendered in-page instead of
  //              navigating to /payment. This removes one full page load from the
  //              booking flow: find-doctor -> doctor-profile -> /payment -> /payment/success -> dashboard
  //              becomes:      find-doctor -> doctor-profile (2 in-page steps)  -> dashboard.
  const [bookingStep, setBookingStep] = useState("profile");

  // No page-level auth gate: guests can browse this profile and fill out the
  // whole booking form freely. DoctorProfile itself now prompts for
  // login/signup (via an inline modal) only at the moment "Book Appointment"
  // is actually confirmed, then resumes straight into the payment step below
  // — matching the dashboard-embedded flow.

  // DoctorProfile already writes `pendingAppointment` to localStorage before calling
  // this (see handleRequestAppointment in DoctorProfile.jsx, unchanged) — PaymentForm
  // reads from that same localStorage key either way, so the data handoff is identical
  // to the old flow. This just skips the full-page navigation.
  const handleRequestAppointment = () => {
    setBookingStep("payment");
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleBackToProfile = () => {
    setBookingStep("profile");
  };

  if (bookingStep === "payment") {
    return (
      <div className="container my-4">
        <button
          type="button"
          onClick={handleBackToProfile}
          className="btn btn-sm mb-3"
          style={{
            backgroundColor: "#f8f9fa",
            border: "1px solid #dee2e6",
            color: "#6c757d",
            borderRadius: "8px",
            padding: "8px 16px",
            fontFamily: "Gilroy-Medium, sans-serif",
          }}
        >
          ← Back to Doctor Profile
        </button>
        <PaymentPage isEmbedded={true} />
      </div>
    );
  }

  return (
    <DoctorProfile
      doctorId={doctorId}
      onRequestAppointment={handleRequestAppointment}
    />
  );
}