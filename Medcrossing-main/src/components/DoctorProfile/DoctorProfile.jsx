"use client";
import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { checkAuthentication } from "../../lib/authMiddleware";
import GuestAuthModal from "../GuestAuthModal/GuestAuthModal";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faMapMarkerAlt,
  faClock,
  faStar,
  faCheckCircle,
  faCalendarAlt,
  faUser,
  faPhone,
  faEnvelope,
  faGraduationCap,
  faHospital,
  faDollarSign,
  faStethoscope,
  faAward,
  faUsers,
  faComments,
  faThumbsUp,
  faVideo,
  faChevronLeft,
  faChevronRight,
} from "@fortawesome/free-solid-svg-icons";
import DoctorAppointmentBooking from "./DoctorAppointmentBooking";
import { getUserProfile } from "../../lib/auth";
import { getAllDoctors } from "../../lib/firestore";
import useNotification from "../../hooks/useNotification";
import moment from "moment-timezone";

// Main doctor profile component
function DoctorProfile({
  doctorId,
  onRequestAppointment = null,
  isEmbedded = false,
}) {
  const router = useRouter();
  const notify = useNotification();
  const [doctorData, setDoctorData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showTimeSlotModal, setShowTimeSlotModal] = useState(false);
  const [showGuestAuthModal, setShowGuestAuthModal] = useState(false);
  const [pendingBookingData, setPendingBookingData] = useState(null);
  const [appointmentForm, setAppointmentForm] = useState({
    location: "online",
    appointmentType: "consultation",
    selectedDate: "",
    selectedTime: "",
    patientName: "",
    age: "",
    gender: "",
    email: "",
    phone: "",
    reason: "",
    appointmentDate: null, // Initialize with null
    appointmentTime: null, // Initialize with null
  });

  useEffect(() => {
    const loadDoctorProfile = async () => {
      if (!doctorId) return;

      // Check if user is logged in and not in embedded mode
      if (!isEmbedded) {
        const userData = localStorage.getItem("userData");
        const isInDashboard =
          window.location.pathname.includes("/patient-dashboard") ||
          window.location.pathname.includes("/doctor-dashboard");

        if (!userData && !isInDashboard) {
          // User not logged in, redirect to signup
          notify.warning(
            "Signup Required",
            "Please sign up first to view doctor profiles."
          );
          localStorage.setItem("intendedDoctorId", doctorId);
          router.push("/signup");
          return;
        }
      }

      try {
        const { doc, getDoc } = await import("firebase/firestore");
        const { db } = await import("../../lib/firebase");

        const doctorRef = doc(db, "doctors", doctorId);
        const doctorSnap = await getDoc(doctorRef);

        if (doctorSnap.exists()) {
          const data = doctorSnap.data();
          setDoctorData({
            ...data,
            id: doctorSnap.id,
            fullName: `${(data.firstName || "").replace(/^dr\.?\s+/i, "").trim()} ${(data.lastName || "").trim()}`.trim(),
            specialityDisplay: getSpecializationDisplay(data.specialization),
            doctorTypeDisplay: getDoctorTypeDisplay(data.doctorType),
          });
        } else {
        }
      } catch (error) {
        console.error("Error loading doctor profile:", error);
      } finally {
        setLoading(false);
      }
    };

    // Auto-fill patient information if user is logged in
    const loadPatientData = () => {
      const userData = localStorage.getItem("userData");
      if (userData) {
        try {
          const user = JSON.parse(userData);
          setAppointmentForm((prev) => ({
            ...prev,
            patientName:
              `${user.firstName || ""} ${user.lastName || ""}`.trim() ||
              user.fullName ||
              "",
            email: user.email || "",
            phone: user.phoneNumber || user.phone || user.mobileNumber || "",
          }));
        } catch (error) {
          console.error("Error parsing user data:", error);
        }
      }
    };

    if (doctorId) {
      loadDoctorProfile();
      loadPatientData();
    }
  }, [doctorId, isEmbedded, router]);

  const getSpecializationDisplay = (specialization) => {
    const specializationMap = {
      cardiology: "Cardiology",
      dermatology: "Dermatology",
      neurology: "Neurology",
      pediatrics: "General Paediatrics",
      general: "General Medicine",
      orthopedics: "Orthopedics",
      psychiatry: "Psychiatry",
      gynecology: "Gynecology",
      ent: "ENT Specialist",
    };
    return (
      specializationMap[specialization] || specialization || "General Medicine"
    );
  };

  const getDoctorTypeDisplay = (doctorType) => {
    const typeMap = {
      medical: "Medical Doctor",
      wellness: "Wellness Provider",
      homeopathy: "Homeopathy",
      eastern: "Eastern Medicine",
    };
    return typeMap[doctorType] || doctorType || "Medical Doctor";
  };

  // Helper function to get doctor initials for placeholder
  const getDoctorInitials = (fullName, firstName, lastName) => {
    if (firstName && lastName) {
      return (firstName.charAt(0) + lastName.charAt(0)).toUpperCase();
    }
    if (fullName) {
      const parts = fullName.split(" ").filter(Boolean);
      if (parts.length >= 2) {
        return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
      }
      return (parts[0]?.charAt(0) || "D").toUpperCase() + "R";
    }
    return "DR";
  };

  // Helper function to check if profile image is valid (not a dummy/stock image)
  const isValidProfileImage = (imageUrl) => {
    if (!imageUrl || imageUrl.trim() === "") return false;
    const dummyImagePatterns = [
      "randomuser.me", "placeholder.com", "placehold.it", "via.placeholder",
      "picsum.photos", "unsplash.com/photos", "images.unsplash.com", "pravatar.cc",
      "ui-avatars.com", "robohash.org", "cloudflare-ipfs.com",
      "/images/doctor.svg", "/images/doctor1.svg", "/images/doctor2.svg",
      "/images/doctor3.svg", "/images/doctor4.svg", "/images/doctor5.svg",
      "/images/doctor6.svg", "/images/doctor7.svg",
      "default-doctor", "dummy", "placeholder", "stock-photo", "sample-doctor",
    ];
    const lowerUrl = imageUrl.toLowerCase();
    return !dummyImagePatterns.some(pattern => lowerUrl.includes(pattern));
  };

  const handleFormChange = (field, value) => {
    setAppointmentForm((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleSelectTimeClick = () => {
    // Check if user is logged in
    const userData = localStorage.getItem("userData");
    if (!userData && !isEmbedded) {
      notify.warning(
        "Signup Required",
        "Please sign up first to book an appointment."
      );
      localStorage.setItem("intendedDoctorId", doctorId);
      router.push("/signup");
      return;
    }
    setShowTimeSlotModal(true);
  };

  // Handle time slot selection
  const handleTimeSlotSelected = (slotData) => {
    setAppointmentForm({
      ...appointmentForm,
      selectedDate: slotData.selectedDate,
      selectedTime: slotData.selectedTime,
      duration: slotData.duration,
      appointmentDate: slotData.selectedDate, // Add this for consistency
      appointmentTime: slotData.selectedTime  // Add this for consistency
    });
  };

  const closeModal = () => {
    setShowTimeSlotModal(false);
  };

  // Actually commits the booking: persists to localStorage and hands off to
  // the payment step. Only ever called once we know the patient is
  // authenticated — either they already were, or they just logged in via
  // the guest modal below.
  const proceedToPayment = (appointmentDataWithDoctor) => {
    localStorage.setItem("pendingAppointment", JSON.stringify(appointmentDataWithDoctor));
    localStorage.setItem("selectedDoctorId", doctorData?.id);
    localStorage.setItem("selectedDate", appointmentDataWithDoctor.selectedDate);
    localStorage.setItem("selectedTime", appointmentDataWithDoctor.selectedTime);

    if (onRequestAppointment) {
      onRequestAppointment(appointmentDataWithDoctor);
    } else {
      // Navigate to payment page
      router.push("/payment");
    }
  };

  const handleRequestAppointment = () => {
    // Validate required fields
    if (!appointmentForm.selectedDate || !appointmentForm.selectedTime) {
      notify.warning(
        "Date & Time Required",
        "Please select a date and time for your appointment."
      );
      return;
    }

    if (!appointmentForm.patientName || !appointmentForm.age || !appointmentForm.gender || !appointmentForm.email || !appointmentForm.phone) {
      notify.warning(
        "Incomplete Patient Details",
        "Please fill in all required patient information fields."
      );
      return;
    }

    // Normal doctors store fee directly in PKR
    const rawConsultationFeePkr = Number(doctorData?.consultationFee);
    const consultationFeePkr = Number.isFinite(rawConsultationFeePkr) && rawConsultationFeePkr > 0
      ? rawConsultationFeePkr
      : 2000;
    // For Stripe (USD), convert PKR to USD cents
    const exchangeRate = Number(doctorData?.exchangeRate) || 280;
    const consultationFeeUsd = Number((consultationFeePkr / exchangeRate).toFixed(2));
    const amountInCents = Math.max(Math.round(consultationFeeUsd * 100), 1);

    // Add doctor information to the appointment data
    const appointmentDataWithDoctor = {
      ...appointmentForm,
      doctorId: doctorData?.id,
      doctorName: doctorData?.fullName,
      doctorFirstName: doctorData?.firstName,
      doctorLastName: doctorData?.lastName,
      doctorEmail: doctorData?.email, // Include doctor's email
      specialty: doctorData?.specialityDisplay || doctorData?.specialization,
      consultationFee: consultationFeePkr, // Already in PKR
      consultationFeeUSD: consultationFeeUsd, // Converted to USD for Stripe
      exchangeRate,

      // Debug consultation fee calculation
      _debug: {
        originalConsultationFee: doctorData?.consultationFee,
        calculatedAmount: amountInCents,
        consultationFeePkr,
        exchangeRate,
      },

      // Ensure all form fields are included properly
      age: appointmentForm.age,
      gender: appointmentForm.gender,
      patientPhone: appointmentForm.phone,
      patientEmail: appointmentForm.email,
      reason: appointmentForm.reason,
      amount: amountInCents, // Stripe expects cents
      currency: "PKR", // Add currency indicator
      isVipAppointment: false, // Indicate this is a normal appointment
    };


    // Ensure selectedDate and selectedTime are properly set
    if (!appointmentDataWithDoctor.selectedDate && appointmentForm.selectedDate) {
      appointmentDataWithDoctor.selectedDate = appointmentForm.selectedDate;
    }
    if (!appointmentDataWithDoctor.selectedTime && appointmentForm.selectedTime) {
      appointmentDataWithDoctor.selectedTime = appointmentForm.selectedTime;
    }

    // Booking an appointment is the "crucial" action that requires a real
    // account. A guest can browse and fill out this entire form freely —
    // we only step in right here, at the actual confirmation.
    const { isAuthenticated } = checkAuthentication();
    if (!isAuthenticated) {
      // Keep what they've already picked so nothing is lost across the
      // login/signup modal.
      localStorage.setItem("pendingAppointment", JSON.stringify(appointmentDataWithDoctor));
      setPendingBookingData(appointmentDataWithDoctor);
      setShowGuestAuthModal(true);
      return;
    }

    proceedToPayment(appointmentDataWithDoctor);
  };

  const handleGuestAuthenticated = () => {
    setShowGuestAuthModal(false);
    if (pendingBookingData) {
      proceedToPayment(pendingBookingData);
      setPendingBookingData(null);
    }
  };


  // Navigation handlers for doctor carousel
  const handlePreviousDoctor = () => {
    if (currentDoctorIndex > 0) {
      const prevDoctor = allDoctors[currentDoctorIndex - 1];
      const isInDashboard = window.location.pathname.includes('/patient-dashboard');

      if (isInDashboard) {
        // Navigate within dashboard
        window.history.pushState(
          { isDashboardNavigation: true, doctorId: prevDoctor.id },
          '',
          `/patient-dashboard?section=doctor-profile&doctorId=${prevDoctor.id}`
        );
        window.dispatchEvent(new CustomEvent('navigateToDoctor', { detail: { doctorId: prevDoctor.id } }));
      } else {
        router.push(`/doctor-profile/${prevDoctor.id}`);
      }
    }
  };

  const handleNextDoctor = () => {
    if (currentDoctorIndex < allDoctors.length - 1) {
      const nextDoctor = allDoctors[currentDoctorIndex + 1];
      const isInDashboard = window.location.pathname.includes('/patient-dashboard');

      if (isInDashboard) {
        // Navigate within dashboard
        window.history.pushState(
          { isDashboardNavigation: true, doctorId: nextDoctor.id },
          '',
          `/patient-dashboard?section=doctor-profile&doctorId=${nextDoctor.id}`
        );
        window.dispatchEvent(new CustomEvent('navigateToDoctor', { detail: { doctorId: nextDoctor.id } }));
      } else {
        router.push(`/doctor-profile/${nextDoctor.id}`);
      }
    }
  };

  if (loading) {
    return (
      <div
        className={isEmbedded ? "text-center" : "container my-4 text-center"}
        style={{ fontFamily: "Gilroy-Regular" }}
      >
        <h3>Loading doctor profile...</h3>
      </div>
    );
  }

  // Check if user is authorized to view profile (for non-embedded mode)
  if (!isEmbedded && !doctorData) {
    const userData = localStorage.getItem("userData");
    const isInDashboard =
      window.location.pathname.includes("/patient-dashboard") ||
      window.location.pathname.includes("/doctor-dashboard");

    if (!userData && !isInDashboard) {
      return null; // Don't render anything, redirect handled in useEffect
    }

    return (
      <div
        className="container my-4 text-center"
        style={{ fontFamily: "Gilroy-Regular" }}
      >
        <h3>Doctor not found</h3>
      </div>
    );
  }

  if (!doctorData) {
    return (
      <div
        className={isEmbedded ? "text-center" : "container my-4 text-center"}
        style={{ fontFamily: "Gilroy-Regular" }}
      >
        <h3>Doctor not found</h3>
      </div>
    );
  }

  return (
    <div
      className={isEmbedded ? "" : "container my-4"}
      style={{ fontFamily: "Gilroy-Regular" }}
    >
      {/* Top Heading */}
      <h2 className="fw-bold" style={{ fontFamily: "Gilroy-Bold" }}>
        Doctor Profile
      </h2>
      <hr />

      {/* Doctor Detail Card */}
      <div
        className="card mb-4 doctor-profile-card"
        style={{
          borderRadius: "15px",
          border: "1px solid #e0e0e0",
          padding: "20px",
          position: "relative",
          overflow: "hidden",
        }}
      >
        {/* Mobile Header: Action icons + Accepting New Patients (visible on mobile only) */}
        <div className="d-md-none mb-3">
          <div className="d-flex justify-content-between align-items-center">
            <span
              className="d-flex align-items-center gap-1 fw-medium"
              style={{
                fontFamily: "Gilroy-Medium",
                fontSize: "13px",
                color: "black",
              }}
            >
              <Image
                src="/images/red-tick.svg"
                alt="circle"
                width={16}
                height={16}
              />
              Accepting New Patients
            </span>
            <div className="d-flex gap-2">
              <span
                className="d-flex align-items-center justify-content-center rounded-circle bg-light border"
                style={{ width: "32px", height: "32px", cursor: "pointer" }}
              >
                <Image
                  src="/images/holo-heart.svg"
                  alt="heart"
                  width={14}
                  height={14}
                />
              </span>
              <span
                className="d-flex align-items-center justify-content-center rounded-circle bg-light border"
                style={{ width: "32px", height: "32px", cursor: "pointer" }}
              >
                <Image
                  src="/images/share.svg"
                  alt="share"
                  width={14}
                  height={14}
                />
              </span>
              <span
                className="d-flex align-items-center justify-content-center rounded-circle bg-light border"
                style={{ width: "32px", height: "32px", cursor: "pointer" }}
              >
                <Image
                  src="/images/save.svg"
                  alt="save"
                  width={14}
                  height={14}
                />
              </span>
            </div>
          </div>
        </div>

        {/* Desktop: Action icons - absolute positioned (hidden on mobile) */}
        <div
          className="d-none d-md-block position-absolute"
          style={{ top: "15px", right: "15px" }}
        >
          <div className="d-flex gap-2">
            <span
              className="d-flex align-items-center justify-content-center rounded-circle bg-light border"
              style={{ width: "32px", height: "32px", cursor: "pointer" }}
            >
              <Image
                src="/images/holo-heart.svg"
                alt="heart"
                width={14}
                height={14}
              />
            </span>
            <span
              className="d-flex align-items-center justify-content-center rounded-circle bg-light border"
              style={{ width: "32px", height: "32px", cursor: "pointer" }}
            >
              <Image
                src="/images/share.svg"
                alt="share"
                width={14}
                height={14}
              />
            </span>
            <span
              className="d-flex align-items-center justify-content-center rounded-circle bg-light border"
              style={{ width: "32px", height: "32px", cursor: "pointer" }}
            >
              <Image
                src="/images/save.svg"
                alt="save"
                width={14}
                height={14}
              />
            </span>
          </div>
        </div>

        {/* Desktop: Accepting New Patients - absolute positioned (hidden on mobile) */}
        <div
          className="d-none d-md-block position-absolute"
          style={{ top: "60px", right: "15px" }}
        >
          <span
            className="d-flex align-items-center gap-1 fw-medium"
            style={{
              fontFamily: "Gilroy-Medium",
              fontStyle: "normal",
              fontWeight: 400,
              fontSize: "14px",
              lineHeight: "17px",
              textTransform: "capitalize",
              color: "black",
              marginTop: "30px",
            }}
          >
            <span style={{ fontSize: "12px" }}>
              <Image
                src="/images/red-tick.svg"
                alt="circle"
                width={17}
                height={17}
              />
            </span>{" "}
            Accepting New Patients
          </span>
        </div>

        {/* Main Content Row */}
        <div className="row align-items-start" style={{ color: "black" }}>
          {/* Doctor Image - centered on mobile */}
          <div className="col-12 col-md-auto d-flex justify-content-center justify-content-md-start mb-3 mb-md-0">
            {isValidProfileImage(doctorData.profileImage) ? (
              <Image
                src={doctorData.profileImage}
                alt={doctorData.fullName}
                width={120}
                height={120}
                className="rounded doctor-profile-image"
                style={{ objectFit: "cover" }}
              />
            ) : (
              <div
                className="doctor-profile-initials"
                style={{
                  width: "120px",
                  height: "120px",
                  borderRadius: "8px",
                  background: "linear-gradient(135deg, #912427 0%, #B22222 100%)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <span
                  style={{
                    fontSize: "40px",
                    fontWeight: "bold",
                    color: "#ffffff",
                    fontFamily: "Gilroy-Bold, sans-serif",
                    textShadow: "0 2px 4px rgba(0,0,0,0.2)",
                  }}
                >
                  {getDoctorInitials(doctorData.fullName, doctorData.firstName, doctorData.lastName)}
                </span>
              </div>
            )}
          </div>

          {/* Doctor Details */}
          <div className="col-12 col-md">
            <div className="row">
              <div className="col-12 col-md-6 doctor-info-section">
                {/* Available Badge */}
                <span
                  className="badge bg-light text-dark mb-2 d-inline-flex align-items-center"
                  style={{
                    borderRadius: "12px",
                    padding: "4px 10px",
                    fontWeight: 500,
                    fontSize: "14px",
                    gap: "4px",
                    border: "1px solid #e0e0e0",
                  }}
                >
                  <span style={{ color: "green", fontSize: "12px" }}>●</span>
                  Available
                </span>

                {/* Doctor Name and Tags - wrapped for mobile */}
                <div
                  className="d-flex flex-wrap align-items-center mb-2"
                  style={{ gap: "8px" }}
                >
                  <h4
                    className="mb-0"
                    style={{
                      fontFamily: "Gilroy-Bold",
                      fontWeight: "bold",
                      fontSize: "20px",
                    }}
                  >
                    {doctorData.fullName}
                  </h4>
                  <div className="d-flex align-items-center gap-2">
                    <Image
                      src="/images/green-tick.svg"
                      alt="verified"
                      width={18}
                      height={18}
                    />
                    <span
                      className="bg-white d-inline-flex align-items-center"
                      style={{
                        borderRadius: "4px",
                        padding: "2px 6px",
                        border: "1.5px solid black",
                        fontSize: "12px",
                        gap: "4px",
                        whiteSpace: "nowrap",
                      }}
                    >
                      <span style={{ color: "#7C1922", fontSize: "10px" }}>
                        ●
                      </span>
                      {doctorData.specialityDisplay}
                    </span>
                  </div>
                </div>

                {/* Qualifications */}
                <p
                  className="mb-1"
                  style={{
                    fontFamily: "Gilroy-Medium",
                    fontWeight: 400,
                    fontSize: "14px",
                    lineHeight: "17px",
                    color: "#000",
                    marginBottom: "4px",
                  }}
                >
                  {doctorData.doctorTypeDisplay}
                </p>
                {doctorData.licenseNumber && (
                  <p
                    className="mb-2"
                    style={{
                      fontFamily: "Gilroy-Medium",
                      fontWeight: 400,
                      fontSize: "14px",
                      lineHeight: "17px",
                      color: "#000",
                      marginBottom: "4px",
                    }}
                  >
                    License: {doctorData.licenseNumber}
                  </p>
                )}

                {/* Location */}
                <p
                  className="mb-0"
                  style={{ fontFamily: "Gilroy-Medium", fontSize: "14px" }}
                >
                  <i className="bi bi-geo-alt-fill" style={{ color: "#666" }} />
                  <span
                    style={{
                      fontFamily: "Gilroy-Medium",
                      fontWeight: "bold",
                      fontSize: "14px",
                      lineHeight: "17px",
                      textTransform: "capitalize",
                      color: "black",
                    }}
                  >
                    {doctorData.hospitalAffiliation || "Hospital Location"} (
                  </span>
                  <a
                    href="#"
                    style={{
                      color: "#8B1B1D",
                      textDecoration: "none",
                      fontFamily: "Gilroy-Medium",
                      fontWeight: "bold",
                      fontSize: "14px",
                      lineHeight: "17px",
                      textTransform: "capitalize",
                    }}
                  >
                    View Location
                  </a>
                  )
                </p>
              </div>

              {/* Right Side Info */}
              <div className="col-12 col-md-6 mt-3 mt-md-0">
                <div
                  className="d-flex flex-column gap-2 doctor-right-info"
                  style={{ fontFamily: "Gilroy-Medium", fontSize: "14px" }}
                >
                  {/* Full Time */}
                  <div className="d-flex align-items-center gap-2">
                    <div
                      className="d-flex align-items-center justify-content-center"
                      style={{
                        backgroundColor: "#F8FAFB",
                        width: "20px",
                        height: "20px",
                        borderRadius: "50%",
                        border: "1px solid rgba(0,0,0,0.15)",
                        cursor: "pointer",
                      }}
                    >
                      <Image
                        src="/images/watch.svg"
                        alt="fulltime"
                        width={15}
                        height={15}
                      />
                    </div>
                    <span
                      style={{
                        fontFamily: "Gilroy-Medium",
                        fontStyle: "normal",
                        fontWeight: 400,
                        fontSize: "14px",
                        lineHeight: "17px",
                        textTransform: "capitalize",
                        color: "#000000",
                      }}
                    >
                      Full Time, Online Therapy Available
                    </span>
                  </div>

                  {/* Recommended */}
                  <div className="d-flex align-items-center gap-2">
                    <div
                      className="d-flex align-items-center justify-content-center"
                      style={{
                        width: "20px",
                        height: "20px",
                        borderRadius: "50%",
                        border: "1px solid rgba(0,0,0,0.15)",
                        cursor: "pointer",
                      }}
                    >
                      <Image
                        src="/images/thumb.svg"
                        alt="Doctor"
                        width={12}
                        height={12}
                      />
                    </div>
                    <span
                      style={{
                        fontFamily: "Gilroy-Bold",
                        fontStyle: "normal",
                        fontWeight: "bold",
                        fontSize: "14px",
                        lineHeight: "17px",
                        textTransform: "capitalize",
                      }}
                    >
                      <span style={{ color: "#8B1B1D" }}>94%</span> Recommended
                    </span>
                  </div>

                  {/* Hospital */}
                  <div className="d-flex align-items-center gap-2">
                    <div
                      className="d-flex align-items-center justify-content-center"
                      style={{
                        backgroundColor: "#F8FAFB",
                        width: "20px",
                        height: "20px",
                        borderRadius: "50%",
                        border: "1px solid rgba(0,0,0,0.15)",
                        cursor: "pointer",
                      }}
                    >
                      <Image
                        src="/images/royal-prince.svg"
                        alt="hospital"
                        width={12}
                        height={12}
                      />
                    </div>
                    <span
                      style={{
                        fontFamily: "Gilroy-Medium",
                        fontStyle: "normal",
                        fontWeight: 400,
                        fontSize: "14px",
                        lineHeight: "17px",
                        textTransform: "capitalize",
                        color: "#000000",
                      }}
                    >
                      {doctorData.hospitalAffiliation || "Hospital Affiliation"}
                    </span>
                  </div>

                  {/* Rating */}
                  <div className="d-flex align-items-center gap-1">
                    <span style={{ color: "#f5b32a", fontSize: "16px" }}>
                      ★★★★★
                    </span>
                    <span
                      style={{
                        fontFamily: "Gilroy-Medium",
                        fontStyle: "normal",
                        fontWeight: 400,
                        fontSize: "14px",
                        lineHeight: "17px",
                        textTransform: "capitalize",
                        color: "#000000",
                      }}
                    >
                      5.0
                    </span>
                    <span
                      style={{
                        fontFamily: "Gilroy-Medium",
                        fontStyle: "normal",
                        fontWeight: 400,
                        fontSize: "14px",
                        lineHeight: "17px",
                        textTransform: "capitalize",
                        color: "#000000",
                      }}
                    >
                      150 Reviews
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom stats row */}
        <hr style={{ margin: "20px 0" }} />
        <div
          className="row g-2 g-md-3 doctor-stats-row"
          style={{ fontFamily: "Gilroy-Medium", fontSize: "14px" }}
        >
          <div className="col-6 col-md-auto d-flex align-items-center gap-2">
            <div
              className="d-flex align-items-center justify-content-center text-white"
              style={{
                backgroundColor: "#96363B",
                width: "24px",
                height: "24px",
                borderRadius: "4px",
                cursor: "pointer",
              }}
            >
              <Image
                src="/images/nearly.svg"
                alt="hospital"
                width={10}
                height={10}
              />
              <span style={{ fontSize: "12px" }}></span>
            </div>
            <span>Nearly 200+ Appointment Booked</span>
          </div>

          <div className="col-6 col-md-auto d-flex align-items-center gap-2">
            <div
              className="d-flex align-items-center justify-content-center text-white"
              style={{
                backgroundColor: "#004FFF",
                width: "24px",
                height: "24px",
                borderRadius: "4px",
                cursor: "pointer",
              }}
            >
              <Image
                src="/images/inpractice.svg"
                alt="hospital"
                width={10}
                height={10}
              />
              <span style={{ fontSize: "12px" }}></span>
            </div>
            <span>In Practice For {doctorData.experience || "10"} Years</span>
          </div>

          <div className="col-6 col-md-auto d-flex align-items-center gap-2">
            <div
              className="d-flex align-items-center justify-content-center"
              style={{
                backgroundColor: "#28a745",
                width: "24px",
                height: "24px",
                borderRadius: "4px",
                cursor: "pointer",
              }}
            >
              <Image
                src="/images/awards.svg"
                alt="hospital"
                width={10}
                height={10}
              />
              <span style={{ fontSize: "12px", color: "white" }}></span>
            </div>
            <span>15+ Awards</span>
          </div>

          <div
            className="col-12 col-md-auto ms-md-auto mt-2 mt-md-0"
            style={{
              fontFamily: "Gilroy-Bold",
              fontWeight: "bold",
              fontSize: "14px",
              lineHeight: "17px",
              textTransform: "capitalize",
              color: "#912427",
            }}
          >
            Consultation Fee: Rs. {Number(doctorData.consultationFee || 2000).toLocaleString()}{" "}
            <span style={{ color: "black" }}>Per Session</span>
          </div>
        </div>
      </div>

      {/* Appointment section */}
      <div className="row g-4">
        {/* Appointment Form */}
        <div className="col-lg-5">
          <div
            className="card"
            style={{ borderRadius: "15px", border: "1px solid #e0e0e0" }}
          >
            <div
              className="card-header text-white text-center fw-bold"
              style={{ backgroundColor: "#7C1922" }}
            >
              Appointment Form
            </div>
            <div className="card-body" style={{ backgroundColor: "#F7F7F7" }}>
              {/* Row 1: Location and Appointment Type */}
              <div className="row mb-3">
                <div className="col-6">
                  <label
                    className="form-label"
                    style={{
                      fontFamily: "Gilroy-Medium",
                      fontStyle: "normal",
                      fontWeight: 400,
                      fontSize: "14px",
                      lineHeight: "17px",
                      textTransform: "capitalize",
                      color: "#000000",
                    }}
                  >
                    Please Select Your Location
                  </label>
                  <select
                    className="form-select"
                    value={appointmentForm.location}
                    onChange={(e) =>
                      handleFormChange("location", e.target.value)
                    }
                    style={{
                      background: "white",
                      borderRadius: "4px",
                      outline: "none",
                      fontSize: "14px",
                      fontFamily: "Gilroy-Regular",
                    }}
                  >
                    <option value="online">Online Consultation</option>
                  </select>
                </div>
                <div className="col-6">
                  <label
                    className="form-label"
                    style={{ fontFamily: "Gilroy-Medium", fontSize: "15px" }}
                  >
                    Appointment Type
                  </label>
                  <select
                    className="form-select"
                    value={appointmentForm.appointmentType}
                    onChange={(e) =>
                      handleFormChange("appointmentType", e.target.value)
                    }
                    style={{
                      background: "white",
                      borderRadius: "4px",
                      outline: "none",
                      fontSize: "14px",
                      fontFamily: "Gilroy-Regular",
                    }}
                  >
                    <option value="consultation">Consultation</option>
                  </select>
                </div>
              </div>

              {/* Row 2: Select Time and Date Button */}
              <div className="mb-3">
                <label
                  className="form-label"
                  style={{ fontFamily: "Gilroy-Medium", fontSize: "15px" }}
                >
                  Please Select Your Day And Time
                </label>
                <button
                  type="button"
                  data-tour="tour-select-time-slot"
                  className="btn w-100 d-flex align-items-center justify-content-between"
                  onClick={handleSelectTimeClick}
                  style={{
                    background: "white",
                    border: "1px solid #ddd",
                    borderRadius: "4px",
                    padding: "10px 15px",
                    fontSize: "14px",
                    fontFamily: "Gilroy-Regular",
                    color:
                      appointmentForm.selectedDate &&
                        appointmentForm.selectedTime
                        ? "#333"
                        : "#666",
                    textAlign: "left",
                  }}
                >
                  <span>
                    {appointmentForm.selectedDate &&
                      appointmentForm.selectedTime
                      ? `${moment(appointmentForm.selectedDate).format("ddd, MMM D")} at ${appointmentForm.selectedTime}`
                      : "Select Time and Date"}
                  </span>
                  <i className="bi bi-calendar3"></i>
                </button>
              </div>

              {/* Patient Information */}
              <h6
                className="fw-bold mb-2"
                style={{ fontFamily: "Gilroy-Bold" }}
              >
                Patient Information
              </h6>
              <div className="row mb-3">
                <div className="col-6">
                  <label
                    className="form-label"
                    style={{ fontFamily: "Gilroy-Medium", fontSize: "15px" }}
                  >
                    Full Name
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Enter your full name"
                    value={appointmentForm.patientName}
                    onChange={(e) =>
                      handleFormChange("patientName", e.target.value)
                    }
                    style={{
                      background: "white",
                      borderRadius: "4px",
                      outline: "none",
                      fontSize: "14px",
                      fontFamily: "Gilroy-Regular",
                    }}
                  />
                </div>
                <div className="col-6">
                  <label
                    className="form-label"
                    style={{ fontFamily: "Gilroy-Medium", fontSize: "15px" }}
                  >
                    Age
                  </label>
                  <input
                    type="number"
                    className="form-control"
                    placeholder="Enter your age"
                    min="1"
                    max="120"
                    value={appointmentForm.age}
                    onChange={(e) => handleFormChange("age", e.target.value)}
                    style={{
                      background: "white",
                      borderRadius: "4px",
                      outline: "none",
                      fontSize: "14px",
                      fontFamily: "Gilroy-Regular",
                    }}
                  />
                </div>
              </div>
              <div className="row mb-3">
                <div className="col-6">
                  <label
                    className="form-label"
                    style={{ fontFamily: "Gilroy-Medium", fontSize: "15px" }}
                  >
                    Gender
                  </label>
                  <select
                    className="form-select"
                    value={appointmentForm.gender}
                    onChange={(e) => handleFormChange("gender", e.target.value)}
                    style={{
                      background: "white",
                      borderRadius: "4px",
                      outline: "none",
                      fontSize: "14px",
                      fontFamily: "Gilroy-Regular",
                    }}
                  >
                    <option value="">Select Gender</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                  </select>
                </div>
                <div className="col-6">
                  <label
                    className="form-label"
                    style={{ fontFamily: "Gilroy-Medium", fontSize: "15px" }}
                  >
                    Email Address
                  </label>
                  <input
                    type="email"
                    className="form-control"
                    placeholder="Enter Your Email"
                    value={appointmentForm.email}
                    onChange={(e) => handleFormChange("email", e.target.value)}
                    style={{
                      background: "white",
                      borderRadius: "4px",
                      outline: "none",
                      fontSize: "14px",
                      fontFamily: "Gilroy-Regular",
                    }}
                  />
                </div>
              </div>

              <div className="row mb-3">
                <div className="col-12">
                  <label
                    className="form-label"
                    style={{ fontFamily: "Gilroy-Medium", fontSize: "15px" }}
                  >
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    className="form-control"
                    placeholder="Enter Your Phone Number"
                    value={appointmentForm.phone}
                    onChange={(e) => handleFormChange("phone", e.target.value)}
                    style={{
                      background: "white",
                      borderRadius: "4px",
                      outline: "none",
                      fontSize: "14px",
                      fontFamily: "Gilroy-Regular",
                    }}
                  />
                </div>
              </div>

              {/* Appointment Information */}
              <div
                style={{
                  backgroundColor: "#f8f9fa",
                  // padding: "20px",
                  borderRadius: "8px",
                  marginBottom: "20px",
                }}
              >
                <h6
                  style={{
                    fontFamily: "Gilroy-Bold",
                    marginBottom: "15px",
                    color: "#333",
                  }}
                >
                  Appointment Information
                </h6>

                {/* Consultation Fee Display */}
                <div style={{ marginBottom: "15px" }}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "12px",
                      backgroundColor: "#fff",
                      border: "2px solid #8C181B",
                      borderRadius: "8px",
                      marginBottom: "15px",
                    }}
                  >
                    <span
                      style={{
                        fontFamily: "Gilroy-Medium",
                        fontSize: "14px",
                        color: "#333",
                      }}
                    >
                      Consultation Fee:
                    </span>
                    <span
                      style={{
                        fontFamily: "Gilroy-Bold",
                        fontSize: "18px",
                        color: "#8C181B",
                      }}
                    >
                      Rs. {Number(doctorData.consultationFee || 2000).toLocaleString()}
                    </span>
                  </div>
                </div>

                <div style={{ marginBottom: "15px" }}>
                  <label
                    style={{
                      display: "block",
                      marginBottom: "5px",
                      fontFamily: "Gilroy-Medium",
                      color: "#333",
                    }}
                  >
                    Reason for Appointment
                  </label>
                  <textarea
                    placeholder="Please describe your symptoms or reason for consultation"
                    value={appointmentForm.reason}
                    onChange={(e) => handleFormChange("reason", e.target.value)}
                    style={{
                      width: "100%",
                      padding: "10px",
                      border: "1px solid #ddd",
                      borderRadius: "4px",
                      fontSize: "14px",
                      minHeight: "80px",
                      resize: "vertical",
                    }}
                  ></textarea>
                </div>
              </div>
              {/* Request Appointment Button */}
              <div className="mt-3">
                <button
                  type="button"
                  data-tour="tour-request-appointment"
                  onClick={handleRequestAppointment}
                  className="btn w-100"
                  style={{
                    backgroundColor: "#7C1922",
                    color: "white",
                    padding: "12px",
                    fontSize: "16px",
                    fontFamily: "Gilroy-Bold",
                    border: "none",
                    borderRadius: "8px",
                    cursor: "pointer",
                    transition: "background-color 0.2s ease",
                  }}
                  onMouseOver={(e) =>
                    (e.target.style.backgroundColor = "#651519")
                  }
                  onMouseOut={(e) =>
                    (e.target.style.backgroundColor = "#7C1922")
                  }
                >
                  Request Appointment
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right side illustrative image */}
        <div className="col-lg-7 d-none d-md-block">
          <div
            className="doctor-illustrative-card"
            style={{
              borderRadius: "15px",
              overflow: "hidden",
              height: "100%",
              minHeight: "400px",
              position: "relative",
            }}
          >
            {isValidProfileImage(doctorData.profileImage) ? (
              <Image
                src={doctorData.profileImage}
                alt="Doctor"
                fill
                style={{
                  objectFit: "cover",
                  width: "100%",
                  height: "100%",
                }}
              />
            ) : (
              <div
                className="doctor-initials-large"
                style={{
                  width: "100%",
                  height: "100%",
                  minHeight: "400px",
                  background: "linear-gradient(135deg, #912427 0%, #B22222 100%)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <span
                  style={{
                    fontSize: "120px",
                    fontWeight: "bold",
                    color: "#ffffff",
                    fontFamily: "Gilroy-Bold, sans-serif",
                    textShadow: "0 4px 8px rgba(0,0,0,0.3)",
                  }}
                >
                  {getDoctorInitials(doctorData.fullName, doctorData.firstName, doctorData.lastName)}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Time Slot Selection Modal */}
      {showTimeSlotModal && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: "rgba(0, 0, 0, 0.5)",
            zIndex: 9999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "20px",
          }}
          onClick={closeModal}
        >
          <div
            style={{
              backgroundColor: "white",
              borderRadius: "15px",
              maxWidth: "900px",
              width: "100%",
              maxHeight: "90vh",
              overflow: "auto",
              position: "relative",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div
              style={{
                padding: "20px 25px",
                borderBottom: "1px solid #e0e0e0",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                backgroundColor: "#f8f9fa",
                borderRadius: "15px 15px 0 0",
              }}
            >
              <div>
                <h4
                  style={{
                    margin: 0,
                    fontFamily: "Gilroy-Bold",
                    color: "#333",
                  }}
                >
                  Book Appointment with {(doctorData.fullName || `${doctorData.firstName || ""} ${doctorData.lastName || ""}`).replace(/^dr\.?\s+/i, "").trim()}
                </h4>
                <p
                  style={{
                    margin: "5px 0 0 0",
                    fontSize: "14px",
                    color: "#666",
                    fontFamily: "Gilroy-Regular",
                  }}
                >
                  Select your preferred time slot (15 minutes each)
                </p>
              </div>
              <button
                onClick={closeModal}
                style={{
                  background: "none",
                  border: "none",
                  fontSize: "24px",
                  cursor: "pointer",
                  color: "#666",
                  padding: "5px",
                }}
              >
                ×
              </button>
            </div>

            {/* Modal Body - Time Slot Selection */}
            <div style={{ padding: "25px" }} data-tour="tour-time-slots">
              <DoctorAppointmentBooking
                doctorData={doctorData}
                onTimeSlotSelected={handleTimeSlotSelected}
                selectedDate={appointmentForm.selectedDate}
                selectedTime={appointmentForm.selectedTime}
                showDoctorTitle={false}
              />

              {/* Confirm Button */}
              {appointmentForm.selectedDate && appointmentForm.selectedTime && (
                <div style={{
                  marginTop: "20px",
                  paddingTop: "20px",
                  borderTop: "1px solid #e0e0e0",
                  display: "flex",
                  justifyContent: "center"
                }}>
                  <button
                    onClick={closeModal}
                    style={{
                      backgroundColor: "#8C181B",
                      color: "white",
                      border: "none",
                      borderRadius: "8px",
                      padding: "12px 30px",
                      fontSize: "16px",
                      fontFamily: "Gilroy-Medium",
                      cursor: "pointer",
                      transition: "background-color 0.2s ease"
                    }}
                    onMouseEnter={(e) => e.target.style.backgroundColor = "#7a1518"}
                    onMouseLeave={(e) => e.target.style.backgroundColor = "#8C181B"}
                  >
                    Confirm Selection
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <GuestAuthModal
        isOpen={showGuestAuthModal}
        onClose={() => setShowGuestAuthModal(false)}
        onAuthenticated={handleGuestAuthenticated}
        contextMessage={`Log in or create a free account to confirm your appointment with ${
          (doctorData?.fullName || `${doctorData?.firstName || ""} ${doctorData?.lastName || ""}`).trim() || "the doctor"
        }.`}
        prefill={{
          patientName: appointmentForm.patientName,
          age: appointmentForm.age,
          gender: appointmentForm.gender,
          email: appointmentForm.email,
          phone: appointmentForm.phone,
        }}
      />
    </div>
  );
}

export default DoctorProfile;