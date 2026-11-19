"use client";
import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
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
import { getUserProfile } from "../../lib/auth";
import { checkAuthentication } from "../../lib/authMiddleware";
import GuestAuthModal from "../GuestAuthModal/GuestAuthModal";
import { addConsultationRequest } from "../../lib/consultationRequests";
import moment from "moment-timezone";
import DoctorAppointmentBooking from "./DoctorAppointmentBooking"; // Assuming this component exists

function VipDoctorProfile({
  doctorId,
  onRequestAppointment = null,
  isEmbedded = false,
}) {
  const router = useRouter();
  const [doctorData, setDoctorData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [hasExistingRequest, setHasExistingRequest] = useState(false);
  const [requestStatus, setRequestStatus] = useState(null); // pending, approved, denied
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [showGuestAuthModal, setShowGuestAuthModal] = useState(false);
  const [pendingGuestAction, setPendingGuestAction] = useState(null); // { type: 'booking' | 'consultation', data }
  const [appointmentForm, setAppointmentForm] = useState({
    selectedDate: "",
    selectedTime: "",
    patientName: "",
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    age: "",
    gender: "",
    reason: "",
  });
  const [requestForm, setRequestForm] = useState({
    patientName: "",
    email: "",
    phone: "",
    symptoms: "",
  });

  const checkExistingRequest = async (userEmail, doctorId) => {
    try {
      const { getConsultationRequestsByEmail } = await import(
        "../../lib/consultationRequests"
      );
      const result = await getConsultationRequestsByEmail(userEmail);

      if (result.success) {
        const existingRequest = result.requests.find(
          (request) =>
            request.doctorId === doctorId &&
            request.isVipRequest === true &&
            (request.status === "pending" || request.status === "approved"),
        );

        if (existingRequest) {
          setHasExistingRequest(true);
          setRequestStatus(existingRequest.status);
        } else {
          setHasExistingRequest(false);
          setRequestStatus(null);
        }
      }
    } catch (error) {
      console.error("Error checking existing requests:", error);
    }
  };

  useEffect(() => {
    const loadVipDoctorProfile = async () => {
      if (!doctorId) return;

      // Check if user is logged in and not in embedded mode
      if (!isEmbedded) {
        const userData = localStorage.getItem("userData");
        const isInDashboard =
          window.location.pathname.includes("/patient-dashboard") ||
          window.location.pathname.includes("/doctor-dashboard");

        if (!userData && !isInDashboard) {
          // User not logged in, redirect to signup
          alert("Please you have to signup first to view doctor profiles!");
          localStorage.setItem("intendedDoctorId", doctorId);
          router.push("/signup");
          return;
        }
      }

      try {
        const { doc, getDoc } = await import("firebase/firestore");
        const { db } = await import("../../lib/firebase");

        const vipDoctorRef = doc(db, "vipDoctors", doctorId);
        const vipDoctorSnap = await getDoc(vipDoctorRef);

        if (vipDoctorSnap.exists()) {
          const data = vipDoctorSnap.data();
          setDoctorData({
            ...data,
            id: vipDoctorSnap.id,
            fullName: `Dr. ${data.firstName} ${data.lastName}`,
            specialityDisplay: getSpecializationDisplay(data.specialization),
            doctorTypeDisplay: getDoctorTypeDisplay(data.doctorType),
          });

          // Check for existing requests
          const userData = localStorage.getItem("userData");
          if (userData) {
            try {
              const user = JSON.parse(userData);
              if (user.email) {
                await checkExistingRequest(user.email, doctorId);
              }
            } catch (error) {
              console.error("Error parsing user data:", error);
            }
          }
        } else {
        }
      } catch (error) {
        console.error("Error loading VIP doctor profile:", error);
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
          if (user && typeof user === "object") {
            const fullName =
              `${user.firstName || ""} ${user.lastName || ""}`.trim() ||
              user.fullName ||
              "";
            const userPhone =
              user.phoneNumber || user.phone || user.mobileNumber || "";

            // Update request form
            setRequestForm((prev) => ({
              ...prev,
              patientName: fullName,
              email: user.email || "",
              phone: userPhone,
            }));

            // Update appointment form
            setAppointmentForm((prev) => ({
              ...prev,
              patientName: fullName,
              firstName: user.firstName || "",
              lastName: user.lastName || "",
              email: user.email || "",
              phone: userPhone,
            }));
          }
        } catch (error) {
          console.error("Error parsing user data:", error);
        }
      }
    };

    if (doctorId) {
      loadVipDoctorProfile();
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
      "ent-specialist": "ENT Specialist",
      "general-physician": "General Physician",
      psychotherapist: "Psychotherapist",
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
    setRequestForm((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleRequestAppointment = () => {
    // Guests can freely open this form and describe their symptoms — we only
    // gate at the actual submission, in handleSubmitRequest below.
    setShowRequestModal(true);
  };

  const submitConsultationRequest = async (formData) => {
    setSubmitting(true);

    try {
      const requestData = {
        doctorId: doctorData?.id,
        doctorName: doctorData?.fullName,
        doctorEmail: doctorData?.email,
        specialty: doctorData?.specialityDisplay || doctorData?.specialization,
        patientName: formData.patientName,
        email: formData.email,
        phone: formData.phone,
        symptoms: formData.symptoms,
        isVipRequest: true,
        requestType: "vip-appointment",
        consultationFee: doctorData?.consultationFee || 0,
        emailSent: false, // Initially set to false
      };

      // Save the consultation request to database
      const result = await addConsultationRequest(requestData);

      if (result.success) {

        // Send emails via API route
        try {

          const emailResponse = await fetch("/api/vip-appointment-request", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              requestId: result.id, // Pass the request ID for database tracking
              patientData: {
                patientName: formData.patientName,
                email: formData.email,
                phone: formData.phone,
                symptoms: formData.symptoms,
              },
              doctorData: {
                fullName: doctorData?.fullName,
                specialityDisplay:
                  doctorData?.specialityDisplay || doctorData?.specialization,
                email: doctorData?.email,
              },
            }),
          });

          let emailResult;

          if (!emailResponse.ok) {
            console.error(
              "❌ Email API response not OK:",
              emailResponse.status,
              emailResponse.statusText,
            );

            // Try to parse the response as text first
            const responseText = await emailResponse.text();
            console.error("❌ Response text:", responseText);

            try {
              emailResult = JSON.parse(responseText);
            } catch (parseError) {
              console.error("❌ Failed to parse error response as JSON");
              emailResult = {
                success: false,
                error: `Server error: ${emailResponse.status} ${emailResponse.statusText}`,
                message:
                  "Failed to send VIP appointment request emails due to server error",
              };
            }
          } else {
            try {
              emailResult = await emailResponse.json();
            } catch (parseError) {
              console.error("❌ Failed to parse success response as JSON");
              emailResult = {
                success: true, // Assume success if we got a 200 response
                message: "Request processed but response parsing failed",
              };
            }
          }

          if (emailResult && emailResult.success) {
          } else {
            console.error(
              "❌ Failed to send VIP appointment emails:",
              emailResult?.error || emailResult?.message || "Unknown error",
            );
            // Continue with the process even if emails fail - the request is still saved
          }
        } catch (emailError) {
          console.error(
            "❌ Error sending VIP appointment emails:",
            emailError.message || emailError,
          );
          // Continue with the process even if emails fail - the request is still saved
        }

        alert(
          "🌟 Your VIP appointment request has been successfully submitted! You will receive an email confirmation and our support team will contact you within 24-48 hours to coordinate with the doctor and update available slots.",
        );
        setShowRequestModal(false);
        setHasExistingRequest(true); // Update the state to show "In Progress"
        setRequestForm({
          patientName: "",
          email: "",
          phone: "",
          symptoms: "",
        });
      } else {
        alert("Failed to send request. Please try again.");
      }
    } catch (error) {
      console.error("Error submitting request:", error);
      alert("An error occurred while sending your request. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitRequest = async (e) => {
    e.preventDefault();

    // Validate form
    if (
      !requestForm.patientName ||
      !requestForm.email ||
      !requestForm.phone ||
      !requestForm.symptoms
    ) {
      alert("Please fill in all required fields.");
      return;
    }

    // Sending a consultation request means messaging a doctor directly —
    // that's a crucial action that requires a real account. Guests can fill
    // this whole form out freely; we only step in right here, at submission.
    const { isAuthenticated } = checkAuthentication();
    if (!isAuthenticated) {
      setPendingGuestAction({ type: "consultation", data: { ...requestForm } });
      setShowGuestAuthModal(true);
      return;
    }

    await submitConsultationRequest(requestForm);
  };

  const closeModal = () => {
    setShowRequestModal(false);
  };

  // Function to handle booking and open the booking modal
  const handleBookAppointmentClick = () => {
    // Guests can freely open the date/time picker and fill in their details —
    // we only gate at the actual confirmation, in handleFinalBooking below.
    if (doctorData && doctorData.id) {
      setShowBookingModal(true);
    } else {
      console.error("Doctor data is not available to book appointment.");
      alert("Cannot book appointment. Doctor data is not loaded yet.");
    }
  };

  // Handle time slot selection from DoctorAppointmentBooking component
  const handleTimeSlotSelected = (timeSlotData) => {

    // Update appointment form with selected time slot
    setAppointmentForm((prev) => ({
      ...prev,
      selectedDate: timeSlotData.selectedDate || timeSlotData.appointmentDate,
      selectedTime: timeSlotData.selectedTime || timeSlotData.appointmentTime,
    }));
  };

  // Builds the appointment payload and hands off to payment. Only ever
  // called once we know the patient is authenticated.
  const proceedToVipPayment = (formValues) => {
    const appointmentDataWithDoctor = {
      doctorId: doctorData.id,
      doctorName: doctorData.fullName,
      doctorFirstName: doctorData.firstName,
      doctorLastName: doctorData.lastName,
      doctorEmail: doctorData.email,
      specialty: doctorData.specialityDisplay || doctorData.specialization,
      consultationFee: doctorData.consultationFee || 300,
      appointmentDate: formValues.selectedDate,
      appointmentTime: formValues.selectedTime,
      duration: "15 Min",
      selectedDate: formValues.selectedDate,
      selectedTime: formValues.selectedTime,
      patientName: formValues.patientName,
      patientFirstName: formValues.firstName || formValues.patientName.split(' ')[0],
      patientLastName: formValues.lastName || formValues.patientName.split(' ').slice(1).join(' '),
      patientEmail: formValues.email,
      patientPhone: formValues.phone,
      firstName: formValues.firstName || formValues.patientName.split(' ')[0],
      lastName: formValues.lastName || formValues.patientName.split(' ').slice(1).join(' '),
      email: formValues.email,
      phoneNumber: formValues.phone,
      location: "online",
      appointmentType: "vip-consultation",
      age: formValues.age,
      gender: formValues.gender,
      phone: formValues.phone,
      reason: formValues.reason,
      amount: (doctorData.consultationFee || 300) * 100, // Convert to cents for Stripe
      currency: "USD", // VIP doctors use USD
      isVipAppointment: true,
    };

    // Store appointment data in localStorage for payment page
    localStorage.setItem(
      "pendingAppointment",
      JSON.stringify(appointmentDataWithDoctor),
    );

    // Redirect to payment page
    router.push("/payment");
  };

  // Handle final appointment booking after all info is filled
  const handleFinalBooking = () => {
    // Validate all required fields
    if (
      !appointmentForm.selectedDate ||
      !appointmentForm.selectedTime ||
      !appointmentForm.patientName ||
      !appointmentForm.age ||
      !appointmentForm.gender ||
      !appointmentForm.email ||
      !appointmentForm.phone ||
      !appointmentForm.reason
    ) {
      alert("Please fill in all required fields including date, time, and patient information");
      return;
    }

    // Close booking modal
    setShowBookingModal(false);

    // Booking is the crucial action that requires a real account. The guest
    // has already picked a date/time and filled in their details above —
    // don't throw any of that away, just prompt them to log in/sign up and
    // resume straight into payment afterward.
    const { isAuthenticated } = checkAuthentication();
    if (!isAuthenticated) {
      setPendingGuestAction({ type: "booking", data: { ...appointmentForm } });
      setShowGuestAuthModal(true);
      return;
    }

    proceedToVipPayment(appointmentForm);
  };

  const handleGuestAuthenticated = () => {
    setShowGuestAuthModal(false);
    if (!pendingGuestAction) return;

    if (pendingGuestAction.type === "booking") {
      proceedToVipPayment(pendingGuestAction.data);
    } else if (pendingGuestAction.type === "consultation") {
      submitConsultationRequest(pendingGuestAction.data);
    }
    setPendingGuestAction(null);
  };

  if (loading) {
    return (
      <div
        className={isEmbedded ? "text-center" : "container my-4 text-center"}
        style={{ fontFamily: "Gilroy-Regular" }}
      >
        <h3>Loading VIP doctor profile...</h3>
      </div>
    );
  }

  if (!doctorData) {
    return (
      <div
        className={isEmbedded ? "text-center" : "container my-4 text-center"}
        style={{ fontFamily: "Gilroy-Regular" }}
      >
        <h3>VIP Doctor not found</h3>
      </div>
    );
  }

  return (
    <div
      className={isEmbedded ? "" : "container my-4"}
      style={{ fontFamily: "Gilroy-Regular" }}
    >
      {/* Professional Doctor Profile Card */}
      <div
        className="card border-0 shadow-lg"
        style={{
          borderRadius: "20px",
          background: "#fff",
          overflow: "hidden",
        }}
      >
        {/* Header Section */}
        <div
          style={{
            background: "linear-gradient(135deg, #8B1B1D 0%, #A52A2A 100%)",
            padding: "20px 15px",
            color: "white",
          }}
          className="vip-header-section"
        >
          <div className="d-flex flex-column flex-md-row align-items-start align-items-md-center justify-content-between gap-3">
            <div className="d-flex flex-column flex-sm-row align-items-start align-items-sm-center gap-2 gap-sm-3 w-100 w-md-auto">
              <span
                style={{
                  backgroundColor: "#FFD700",
                  color: "#000",
                  padding: "6px 12px",
                  borderRadius: "20px",
                  fontSize: "11px",
                  fontWeight: "bold",
                  fontFamily: "Gilroy-Bold",
                  whiteSpace: "nowrap",
                }}
              >
                ⭐ VIP DOCTOR
              </span>
              <h2
                className="mb-0"
                style={{
                  fontFamily: "Gilroy-Bold",
                  fontSize: "clamp(18px, 5vw, 28px)",
                  wordBreak: "break-word",
                }}
              >
                {doctorData.fullName}
              </h2>
            </div>
            <div className="w-100 w-md-auto">
              <div className="d-flex flex-column flex-sm-row gap-2">
                {requestStatus === "approved" ? (
                  <>
                    <button
                      className="btn"
                      style={{
                        backgroundColor: "#28a745",
                        color: "white",
                        padding: "10px 16px",
                        fontSize: "12px",
                        fontFamily: "Gilroy-Bold",
                        border: "none",
                        borderRadius: "20px",
                        cursor: "default",
                        whiteSpace: "nowrap",
                        flex: "1",
                      }}
                      disabled
                    >
                      <span className="d-none d-sm-inline">✅ Request Approved</span>
                      <span className="d-inline d-sm-none">✅ Approved</span>
                    </button>
                    <button
                      onClick={handleBookAppointmentClick} // Changed to use the new handler
                      className="btn"
                      style={{
                        backgroundColor: "#007bff",
                        color: "white",
                        padding: "10px 16px",
                        fontSize: "12px",
                        fontFamily: "Gilroy-Bold",
                        border: "none",
                        borderRadius: "20px",
                        cursor: "pointer",
                        transition: "all 0.3s ease",
                        whiteSpace: "nowrap",
                        flex: "1",
                      }}
                      onMouseOver={(e) => {
                        e.target.style.backgroundColor = "#0056b3";
                      }}
                      onMouseOut={(e) => {
                        e.target.style.backgroundColor = "#007bff";
                      }}
                    >
                      <span className="d-none d-sm-inline">🗓️ Book Appointment</span>
                      <span className="d-inline d-sm-none">🗓️ Book</span>
                    </button>
                  </>
                ) : hasExistingRequest ? (
                  <>
                    <button
                      className="btn"
                      style={{
                        backgroundColor: "#28a745",
                        color: "white",
                        padding: "10px 16px",
                        fontSize: "12px",
                        fontFamily: "Gilroy-Bold",
                        border: "none",
                        borderRadius: "20px",
                        cursor: "default",
                        whiteSpace: "nowrap",
                        flex: "1",
                      }}
                      disabled
                    >
                      <span className="d-none d-sm-inline">✓ Request In Progress</span>
                      <span className="d-inline d-sm-none">✓ In Progress</span>
                    </button>
                    <button
                      className="btn"
                      style={{
                        backgroundColor: "#6c757d",
                        color: "white",
                        padding: "10px 16px",
                        fontSize: "12px",
                        fontFamily: "Gilroy-Bold",
                        border: "none",
                        borderRadius: "20px",
                        cursor: "not-allowed",
                        opacity: "0.6",
                        whiteSpace: "nowrap",
                        flex: "1",
                      }}
                      disabled
                      title="Will be unlocked when doctor accepts your request"
                    >
                      <span className="d-none d-sm-inline">🔒 Book Appointment</span>
                      <span className="d-inline d-sm-none">🔒 Book</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      onClick={handleRequestAppointment}
                      className="btn"
                      style={{
                        backgroundColor: "#FFD700",
                        color: "#000",
                        padding: "10px 16px",
                        fontSize: "12px",
                        fontFamily: "Gilroy-Bold",
                        border: "none",
                        borderRadius: "20px",
                        cursor: "pointer",
                        transition: "all 0.3s ease",
                        whiteSpace: "nowrap",
                        flex: "1",
                      }}
                      onMouseOver={(e) => {
                        e.target.style.backgroundColor = "#FFC107";
                      }}
                      onMouseOut={(e) => {
                        e.target.style.backgroundColor = "#FFD700";
                      }}
                    >
                      <span className="d-none d-sm-inline">📅 Request Appointment</span>
                      <span className="d-inline d-sm-none">📅 Request</span>
                    </button>
                    <button
                      className="btn"
                      style={{
                        backgroundColor: "#6c757d",
                        color: "white",
                        padding: "10px 16px",
                        fontSize: "12px",
                        fontFamily: "Gilroy-Bold",
                        border: "none",
                        borderRadius: "20px",
                        cursor: "not-allowed",
                        opacity: "0.6",
                        whiteSpace: "nowrap",
                        flex: "1",
                      }}
                      disabled
                      title="Submit a request first to unlock this feature"
                    >
                      <span className="d-none d-sm-inline">🔒 Book Appointment</span>
                      <span className="d-inline d-sm-none">🔒 Book</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="row g-0">
          {/* Left Column - Doctor Info */}
          <div className="col-md-7 order-2 order-md-1">
            <div style={{ padding: "20px 15px" }} className="doctor-info-section">
              <div className="row align-items-center mb-4">
                <div className="col-auto">
                  <div style={{ position: "relative" }}>
                    {isValidProfileImage(doctorData.profileImage) ? (
                      <Image
                        src={doctorData.profileImage}
                        alt={doctorData.fullName}
                        width={100}
                        height={100}
                        className="rounded-circle doctor-profile-img"
                        style={{
                          objectFit: "cover",
                          border: "3px solid #8B1B1D",
                          boxShadow: "0 4px 15px rgba(139, 27, 29, 0.3)",
                        }}
                      />
                    ) : (
                      <div
                        style={{
                          width: "100px",
                          height: "100px",
                          borderRadius: "50%",
                          background: "linear-gradient(135deg, #8B1B1D 0%, #B22222 100%)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          border: "3px solid #8B1B1D",
                          boxShadow: "0 4px 15px rgba(139, 27, 29, 0.3)",
                        }}
                      >
                        <span
                          style={{
                            fontSize: "36px",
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
                    <div
                      style={{
                        position: "absolute",
                        top: "5px",
                        right: "5px",
                        backgroundColor: "#28a745",
                        width: "16px",
                        height: "16px",
                        borderRadius: "50%",
                        border: "2px solid white",
                      }}
                    />
                  </div>
                </div>
                <div className="col">
                  <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
                    <span
                      style={{
                        backgroundColor: "#8B1B1D",
                        color: "white",
                        padding: "4px 10px",
                        borderRadius: "12px",
                        fontSize: "11px",
                        fontWeight: "bold",
                      }}
                    >
                      {doctorData.specialityDisplay}
                    </span>
                    <Image
                      src="/images/green-tick.svg"
                      alt="verified"
                      width={14}
                      height={14}
                    />
                  </div>
                  <p
                    className="mb-1"
                    style={{
                      color: "#666",
                      fontSize: "13px",
                      fontFamily: "Gilroy-Medium",
                    }}
                  >
                    {doctorData.doctorTypeDisplay}
                  </p>
                  {doctorData.licenseNumber && (
                    <p
                      className="mb-2"
                      style={{
                        color: "#666",
                        fontSize: "12px",
                        fontFamily: "Gilroy-Regular",
                      }}
                    >
                      License: {doctorData.licenseNumber}
                    </p>
                  )}
                  <div className="d-flex align-items-center gap-1">
                    <span style={{ color: "#FFD700", fontSize: "13px" }}>
                      ★★★★★
                    </span>
                    <span
                      style={{
                        color: "#333",
                        fontSize: "12px",
                        fontFamily: "Gilroy-Medium",
                      }}
                    >
                      5.0 (Premium Reviews)
                    </span>
                  </div>
                </div>
              </div>

              {/* Location & Hospital */}
              <div className="mb-4">
                <div className="d-flex align-items-center gap-2 mb-2">
                  <FontAwesomeIcon
                    icon={faMapMarkerAlt}
                    style={{ color: "#8B1B1D", width: "14px" }}
                  />
                  <span
                    style={{
                      color: "#333",
                      fontSize: "13px",
                      fontFamily: "Gilroy-Medium",
                    }}
                  >
                    {doctorData.hospitalAffiliation || "International Clinic"}
                  </span>
                </div>
                <div className="d-flex align-items-center gap-2">
                  <FontAwesomeIcon
                    icon={faHospital}
                    style={{ color: "#8B1B1D", width: "14px" }}
                  />
                  <span
                    style={{
                      color: "#333",
                      fontSize: "13px",
                      fontFamily: "Gilroy-Medium",
                    }}
                  >
                    {doctorData.experience || "15+"}+ Years Experience
                  </span>
                </div>
              </div>

              {/* VIP Services */}
              <div
                style={{
                  backgroundColor: "#f8f9fa",
                  padding: "15px",
                  borderRadius: "12px",
                  border: "1px solid #e9ecef",
                }}
                className="vip-services-section"
              >
                <h5
                  style={{
                    fontFamily: "Gilroy-Bold",
                    color: "#8B1B1D",
                    marginBottom: "12px",
                    fontSize: "15px",
                  }}
                >
                  🌟 VIP Services Included
                </h5>
                <div className="row g-2 g-md-3">
                  <div className="col-12">
                    <div className="d-flex align-items-center gap-2 gap-md-3">
                      <div
                        style={{
                          backgroundColor: "#8B1B1D",
                          color: "white",
                          width: "32px",
                          height: "32px",
                          borderRadius: "50%",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: "0",
                        }}
                      >
                        <FontAwesomeIcon
                          icon={faStar}
                          style={{ fontSize: "14px" }}
                        />
                      </div>
                      <div>
                        <strong
                          style={{
                            fontSize: "13px",
                            fontFamily: "Gilroy-SemiBold",
                          }}
                        >
                          Premium Consultation
                        </strong>
                        <p
                          className="mb-0"
                          style={{ fontSize: "11px", color: "#666" }}
                        >
                          Extended consultation time with detailed analysis
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="col-12">
                    <div className="d-flex align-items-center gap-2 gap-md-3">
                      <div
                        style={{
                          backgroundColor: "#28a745",
                          color: "white",
                          width: "32px",
                          height: "32px",
                          borderRadius: "50%",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: "0",
                        }}
                      >
                        <FontAwesomeIcon
                          icon={faPhone}
                          style={{ fontSize: "13px" }}
                        />
                      </div>
                      <div>
                        <strong
                          style={{
                            fontSize: "13px",
                            fontFamily: "Gilroy-SemiBold",
                          }}
                        >
                          Priority Support
                        </strong>
                        <p
                          className="mb-0"
                          style={{ fontSize: "11px", color: "#666" }}
                        >
                          Direct support team assistance for scheduling
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="col-12">
                    <div className="d-flex align-items-center gap-2 gap-md-3">
                      <div
                        style={{
                          backgroundColor: "#007bff",
                          color: "white",
                          width: "32px",
                          height: "32px",
                          borderRadius: "50%",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: "0",
                        }}
                      >
                        <FontAwesomeIcon
                          icon={faAward}
                          style={{ fontSize: "13px" }}
                        />
                      </div>
                      <div>
                        <strong
                          style={{
                            fontSize: "13px",
                            fontFamily: "Gilroy-SemiBold",
                          }}
                        >
                          International Expertise
                        </strong>
                        <p
                          className="mb-0"
                          style={{ fontSize: "11px", color: "#666" }}
                        >
                          World-class medical expertise and experience
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Consultation Fee */}
              <div
                className="mt-3 mt-md-4 text-center"
                style={{
                  backgroundColor: "#8B1B1D",
                  color: "white",
                  padding: "15px",
                  borderRadius: "12px",
                }}
              >
                <h4
                  style={{
                    fontFamily: "Gilroy-Bold",
                    margin: "0",
                    fontSize: "clamp(16px, 4vw, 20px)",
                  }}
                >
                  VIP Consultation Fee: ${doctorData.consultationFee || "300"}
                </h4>
                <p
                  style={{
                    margin: "5px 0 0 0",
                    fontSize: "clamp(12px, 3vw, 14px)",
                    opacity: "0.9",
                  }}
                >
                  Per Premium Session
                </p>
              </div>
            </div>
          </div>

          {/* Right Column - Doctor Image */}
          <div className="col-md-5 order-1 order-md-2">
            <div
              style={{
                height: "100%",
                minHeight: "300px",
                position: "relative",
                background: "linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%)",
              }}
              className="vip-doctor-image-section"
            >
              {isValidProfileImage(doctorData.profileImage) ? (
                <Image
                  src={doctorData.profileImage}
                  alt="VIP Doctor"
                  fill
                  style={{
                    objectFit: "cover",
                  }}
                />
              ) : (
                <div
                  style={{
                    width: "100%",
                    height: "100%",
                    minHeight: "300px",
                    background: "linear-gradient(135deg, #8B1B1D 0%, #B22222 100%)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <span
                    style={{
                      fontSize: "100px",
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
              {/* VIP Badge Overlay */}
              <div
                style={{
                  position: "absolute",
                  top: "15px",
                  left: "15px",
                  backgroundColor: "rgba(255, 215, 0, 0.95)",
                  color: "#000",
                  padding: "8px 16px",
                  borderRadius: "20px",
                  fontSize: "12px",
                  fontWeight: "bold",
                  fontFamily: "Gilroy-Bold",
                  boxShadow: "0 4px 8px rgba(0, 0, 0, 0.2)",
                }}
                className="vip-badge-overlay"
              >
                🌟 VIP DOCTOR
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Request Appointment Modal */}
      {showRequestModal && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: "rgba(0, 0, 0, 0.7)",
            zIndex: 9999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "15px",
          }}
          onClick={closeModal}
        >
          <div
            style={{
              backgroundColor: "white",
              borderRadius: "20px",
              maxWidth: "600px",
              width: "100%",
              maxHeight: "90vh",
              overflow: "auto",
              position: "relative",
              boxShadow: "0 10px 30px rgba(0, 0, 0, 0.3)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div
              style={{
                padding: "15px 20px",
                borderBottom: "1px solid #e9ecef",
                display: "flex",
                alignItems: "flex-start",
                justifyContent: "space-between",
                background: "linear-gradient(135deg, #8B1B1D 0%, #A52A2A 100%)",
                color: "white",
                borderRadius: "20px 20px 0 0",
              }}
            >
              <div>
                <h4
                  style={{
                    margin: 0,
                    fontFamily: "Gilroy-Bold",
                    fontSize: "clamp(16px, 4vw, 20px)",
                  }}
                >
                  🌟 Request VIP Appointment
                </h4>
                <p
                  style={{
                    margin: "5px 0 0 0",
                    fontSize: "clamp(11px, 3vw, 14px)",
                    opacity: "0.9",
                  }}
                  className="d-none d-sm-block"
                >
                  Submit your request to our support team for{" "}
                  {doctorData.fullName}
                </p>
              </div>
              <button
                onClick={closeModal}
                style={{
                  background: "none",
                  border: "none",
                  fontSize: "24px",
                  cursor: "pointer",
                  color: "white",
                  padding: "0",
                  opacity: "0.8",
                  lineHeight: "1",
                  flexShrink: "0",
                }}
              >
                ×
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: "20px 15px" }}>
              <form onSubmit={handleSubmitRequest}>
                <div className="row mb-3">
                  <div className="col-12">
                    <label
                      className="form-label fw-bold"
                      style={{
                        fontFamily: "Gilroy-SemiBold",
                        color: "#333",
                        fontSize: "14px",
                      }}
                    >
                      Full Name *
                    </label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Enter your full name"
                      value={requestForm.patientName}
                      onChange={(e) =>
                        handleFormChange("patientName", e.target.value)
                      }
                      style={{
                        border: "2px solid #e9ecef",
                        borderRadius: "10px",
                        padding: "12px 16px",
                        fontSize: "14px",
                        fontFamily: "Gilroy-Regular",
                        transition: "border-color 0.3s",
                      }}
                      onFocus={(e) => (e.target.style.borderColor = "#8B1B1D")}
                      onBlur={(e) => (e.target.style.borderColor = "#e9ecef")}
                      required
                    />
                  </div>
                </div>

                <div className="row mb-3">
                  <div className="col-md-6">
                    <label
                      className="form-label fw-bold"
                      style={{
                        fontFamily: "Gilroy-SemiBold",
                        color: "#333",
                        fontSize: "14px",
                      }}
                    >
                      Email Address *
                    </label>
                    <input
                      type="email"
                      className="form-control"
                      placeholder="Enter your email"
                      value={requestForm.email}
                      onChange={(e) =>
                        handleFormChange("email", e.target.value)
                      }
                      style={{
                        border: "2px solid #e9ecef",
                        borderRadius: "10px",
                        padding: "12px 16px",
                        fontSize: "14px",
                        fontFamily: "Gilroy-Regular",
                        transition: "border-color 0.3s",
                      }}
                      onFocus={(e) => (e.target.style.borderColor = "#8B1B1D")}
                      onBlur={(e) => (e.target.style.borderColor = "#e9ecef")}
                      required
                    />
                  </div>
                  <div className="col-md-6">
                    <label
                      className="form-label fw-bold"
                      style={{
                        fontFamily: "Gilroy-SemiBold",
                        color: "#333",
                        fontSize: "14px",
                      }}
                    >
                      Phone Number *
                    </label>
                    <input
                      type="tel"
                      className="form-control"
                      placeholder="Enter your phone number"
                      value={requestForm.phone}
                      onChange={(e) =>
                        handleFormChange("phone", e.target.value)
                      }
                      style={{
                        border: "2px solid #e9ecef",
                        borderRadius: "10px",
                        padding: "12px 16px",
                        fontSize: "14px",
                        fontFamily: "Gilroy-Regular",
                        transition: "border-color 0.3s",
                      }}
                      onFocus={(e) => (e.target.style.borderColor = "#8B1B1D")}
                      onBlur={(e) => (e.target.style.borderColor = "#e9ecef")}
                      required
                    />
                  </div>
                </div>

                <div className="mb-4">
                  <label
                    className="form-label fw-bold"
                    style={{
                      fontFamily: "Gilroy-SemiBold",
                      color: "#333",
                      fontSize: "14px",
                    }}
                  >
                    Briefly Describe Your Symptoms *
                  </label>
                  <textarea
                    className="form-control"
                    placeholder="Please describe your symptoms or reason for consultation..."
                    value={requestForm.symptoms}
                    onChange={(e) =>
                      handleFormChange("symptoms", e.target.value)
                    }
                    rows="4"
                    style={{
                      border: "2px solid #e9ecef",
                      borderRadius: "10px",
                      padding: "12px 16px",
                      fontSize: "14px",
                      fontFamily: "Gilroy-Regular",
                      resize: "vertical",
                      transition: "border-color 0.3s",
                    }}
                    onFocus={(e) => (e.target.style.borderColor = "#8B1B1D")}
                    onBlur={(e) => (e.target.style.borderColor = "#e9ecef")}
                    required
                  />
                </div>

                {/* VIP Fee Information */}
                <div
                  style={{
                    backgroundColor: "#f8f9fa",
                    padding: "15px",
                    borderRadius: "12px",
                    marginBottom: "20px",
                    border: "2px solid #e9ecef",
                  }}
                >
                  <h6
                    style={{
                      fontFamily: "Gilroy-Bold",
                      marginBottom: "12px",
                      color: "#8B1B1D",
                      fontSize: "clamp(14px, 3.5vw, 16px)",
                    }}
                  >
                    🌟 VIP Consultation Information
                  </h6>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "12px",
                      backgroundColor: "#fff",
                      border: "2px solid #8B1B1D",
                      borderRadius: "8px",
                      gap: "10px",
                    }}
                  >
                    <span
                      style={{
                        fontFamily: "Gilroy-Medium",
                        fontSize: "clamp(12px, 3vw, 14px)",
                        color: "#333",
                      }}
                    >
                      VIP Consultation Fee:
                    </span>
                    <span
                      style={{
                        fontFamily: "Gilroy-Bold",
                        fontSize: "clamp(16px, 4vw, 18px)",
                        color: "#8B1B1D",
                        whiteSpace: "nowrap",
                      }}
                    >
                      ${doctorData.consultationFee || "300"}
                    </span>
                  </div>
                </div>

                <div className="d-flex justify-content-end gap-3">
                  <button
                    type="button"
                    onClick={closeModal}
                    style={{
                      backgroundColor: "#f8f9fa",
                      color: "#666",
                      border: "2px solid #e9ecef",
                      borderRadius: "10px",
                      padding: "12px 24px",
                      fontSize: "14px",
                      fontFamily: "Gilroy-Medium",
                      cursor: "pointer",
                      transition: "all 0.3s",
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    style={{
                      backgroundColor: submitting ? "#ccc" : "#8B1B1D",
                      color: "white",
                      border: "none",
                      borderRadius: "10px",
                      padding: "12px 24px",
                      fontSize: "14px",
                      fontFamily: "Gilroy-Bold",
                      cursor: submitting ? "not-allowed" : "pointer",
                      opacity: submitting ? 0.7 : 1,
                      transition: "all 0.3s",
                    }}
                  >
                    {submitting ? "Submitting..." : "✨ Submit Request"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Book Appointment Modal */}
      {showBookingModal && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: "rgba(0, 0, 0, 0.7)",
            zIndex: 9999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "15px",
          }}
          onClick={() => setShowBookingModal(false)}
        >
          <div
            style={{
              backgroundColor: "white",
              borderRadius: "20px",
              maxWidth: "800px",
              width: "100%",
              maxHeight: "90vh",
              overflow: "auto",
              position: "relative",
              boxShadow: "0 10px 30px rgba(0, 0, 0, 0.3)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div
              style={{
                padding: "15px 20px",
                borderBottom: "1px solid #e9ecef",
                display: "flex",
                alignItems: "flex-start",
                justifyContent: "space-between",
                background: "linear-gradient(135deg, #007bff 0%, #0056b3 100%)",
                color: "white",
                borderRadius: "20px 20px 0 0",
              }}
            >
              <div style={{ flex: 1 }}>
                <h4
                  style={{
                    margin: 0,
                    fontFamily: "Gilroy-Bold",
                    fontSize: "clamp(16px, 4vw, 20px)",
                  }}
                >
                  📅 Book Your VIP Appointment
                </h4>
                <p
                  style={{
                    margin: "5px 0 0 0",
                    fontSize: "clamp(11px, 3vw, 14px)",
                    opacity: "0.9",
                  }}
                  className="d-none d-sm-block"
                >
                  Select your preferred time slot with {doctorData.fullName}
                </p>
              </div>
              <button
                onClick={() => setShowBookingModal(false)}
                style={{
                  background: "none",
                  border: "none",
                  fontSize: "24px",
                  cursor: "pointer",
                  color: "white",
                  padding: "0",
                  opacity: "0.8",
                  lineHeight: "1",
                  flexShrink: "0",
                }}
              >
                ×
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: "20px 15px" }}>
              {/* Date and Time Selection */}
              <div style={{ marginBottom: "20px" }}>
                <label
                  style={{
                    fontFamily: "Gilroy-Bold",
                    fontSize: "clamp(14px, 3.5vw, 16px)",
                    color: "#333",
                    marginBottom: "10px",
                    display: "block",
                  }}
                >
                  Please Select Your Day And Time
                </label>

                {/* Render the DoctorAppointmentBooking component with VIP doctor flag */}
                <DoctorAppointmentBooking
                  doctorData={doctorData}
                  onTimeSlotSelected={handleTimeSlotSelected}
                  selectedDate={appointmentForm.selectedDate}
                  selectedTime={appointmentForm.selectedTime}
                  isVipDoctor={true}
                />
              </div>

              {/* Patient Information Section */}
              <div
                style={{
                  marginTop: "20px",
                  padding: "15px",
                  backgroundColor: "#f8f9fa",
                  borderRadius: "10px",
                  border: "1px solid #e9ecef",
                }}
              >
                <h5
                  style={{
                    fontFamily: "Gilroy-Bold",
                    fontSize: "clamp(15px, 4vw, 18px)",
                    color: "#8B1B1D",
                    marginBottom: "15px",
                  }}
                >
                  Patient Information
                </h5>

                <div className="row g-2 g-md-3">
                  {/* Full Name */}
                  <div className="col-md-6">
                    <label
                      style={{
                        fontFamily: "Gilroy-Medium",
                        fontSize: "clamp(12px, 3vw, 14px)",
                        color: "#333",
                        marginBottom: "5px",
                        display: "block",
                      }}
                    >
                      Full Name
                    </label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Enter your full name"
                      value={appointmentForm.patientName}
                      onChange={(e) =>
                        setAppointmentForm((prev) => ({
                          ...prev,
                          patientName: e.target.value,
                          firstName: e.target.value.split(" ")[0] || "",
                          lastName:
                            e.target.value.split(" ").slice(1).join(" ") || "",
                        }))
                      }
                      style={{
                        border: "1px solid #ddd",
                        borderRadius: "6px",
                        padding: "10px",
                        fontSize: "14px",
                        backgroundColor: "white",
                      }}
                      required
                    />
                  </div>

                  {/* Age */}
                  <div className="col-md-6">
                    <label
                      style={{
                        fontFamily: "Gilroy-Medium",
                        fontSize: "14px",
                        color: "#333",
                        marginBottom: "5px",
                        display: "block",
                      }}
                    >
                      Age
                    </label>
                    <input
                      type="number"
                      className="form-control"
                      placeholder="Enter your age"
                      value={appointmentForm.age}
                      onChange={(e) =>
                        setAppointmentForm((prev) => ({
                          ...prev,
                          age: e.target.value,
                        }))
                      }
                      style={{
                        border: "1px solid #ddd",
                        borderRadius: "6px",
                        padding: "10px",
                        fontSize: "14px",
                        backgroundColor: "white",
                      }}
                      required
                    />
                  </div>

                  {/* Gender */}
                  <div className="col-md-6">
                    <label
                      style={{
                        fontFamily: "Gilroy-Medium",
                        fontSize: "14px",
                        color: "#333",
                        marginBottom: "5px",
                        display: "block",
                      }}
                    >
                      Gender
                    </label>
                    <select
                      className="form-control"
                      value={appointmentForm.gender}
                      onChange={(e) =>
                        setAppointmentForm((prev) => ({
                          ...prev,
                          gender: e.target.value,
                        }))
                      }
                      style={{
                        border: "1px solid #ddd",
                        borderRadius: "6px",
                        padding: "10px",
                        fontSize: "14px",
                        backgroundColor: "white",
                      }}
                      required
                    >
                      <option value="">Select Gender</option>
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                      <option value="prefer-not-to-say">
                        Prefer not to say
                      </option>
                    </select>
                  </div>

                  {/* Email Address */}
                  <div className="col-md-6">
                    <label
                      style={{
                        fontFamily: "Gilroy-Medium",
                        fontSize: "14px",
                        color: "#333",
                        marginBottom: "5px",
                        display: "block",
                      }}
                    >
                      Email Address
                    </label>
                    <input
                      type="email"
                      className="form-control"
                      placeholder="Enter your email address"
                      value={appointmentForm.email}
                      onChange={(e) =>
                        setAppointmentForm((prev) => ({
                          ...prev,
                          email: e.target.value,
                        }))
                      }
                      style={{
                        border: "1px solid #ddd",
                        borderRadius: "6px",
                        padding: "10px",
                        fontSize: "14px",
                        backgroundColor: "white",
                      }}
                      required
                    />
                  </div>

                  {/* Phone Number */}
                  <div className="col-12">
                    <label
                      style={{
                        fontFamily: "Gilroy-Medium",
                        fontSize: "14px",
                        color: "#333",
                        marginBottom: "5px",
                        display: "block",
                      }}
                    >
                      Phone Number
                    </label>
                    <input
                      type="tel"
                      className="form-control"
                      placeholder="Enter Your Phone Number"
                      value={appointmentForm.phone}
                      onChange={(e) =>
                        setAppointmentForm((prev) => ({
                          ...prev,
                          phone: e.target.value,
                        }))
                      }
                      style={{
                        border: "1px solid #ddd",
                        borderRadius: "6px",
                        padding: "10px",
                        fontSize: "14px",
                        backgroundColor: "white",
                      }}
                      required
                    />
                  </div>
                </div>
              </div>

              {/* Appointment Information Section */}
              <div
                style={{
                  marginTop: "15px",
                  padding: "15px",
                  backgroundColor: "#f8f9fa",
                  borderRadius: "10px",
                  border: "1px solid #e9ecef",
                }}
              >
                <h5
                  style={{
                    fontFamily: "Gilroy-Bold",
                    fontSize: "clamp(15px, 4vw, 18px)",
                    color: "#8B1B1D",
                    marginBottom: "20px",
                  }}
                >
                  Appointment Information
                </h5>

                {/* Consultation Fee Display */}
                <div
                  style={{
                    backgroundColor: "white",
                    padding: "15px",
                    borderRadius: "8px",
                    border: "1px solid #ddd",
                    marginBottom: "15px",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <span
                    style={{
                      fontFamily: "Gilroy-Medium",
                      fontSize: "clamp(12px, 3vw, 14px)",
                      color: "#333",
                    }}
                  >
                    Consultation Fee:
                  </span>
                  <span
                    style={{
                      fontFamily: "Gilroy-Bold",
                      fontSize: "clamp(16px, 4vw, 18px)",
                      color: "#8B1B1D",
                      whiteSpace: "nowrap",
                    }}
                  >
                    ${doctorData.consultationFee || 300}
                  </span>
                </div>

                {/* Reason for Appointment */}
                <div>
                  <label
                    style={{
                      fontFamily: "Gilroy-Medium",
                      fontSize: "clamp(12px, 3vw, 14px)",
                      color: "#333",
                      marginBottom: "5px",
                      display: "block",
                    }}
                  >
                    Reason for Appointment
                  </label>
                  <textarea
                    className="form-control"
                    placeholder="Please describe your symptoms or reason for consultation"
                    value={appointmentForm.reason}
                    onChange={(e) =>
                      setAppointmentForm((prev) => ({
                        ...prev,
                        reason: e.target.value,
                      }))
                    }
                    rows="4"
                    style={{
                      border: "1px solid #ddd",
                      borderRadius: "6px",
                      padding: "12px",
                      fontSize: "14px",
                      backgroundColor: "white",
                      resize: "vertical",
                    }}
                    required
                  />
                </div>
              </div>

              {/* Book Appointment Button */}
              {/* Book Button */}
              {appointmentForm.selectedDate && appointmentForm.selectedTime && (
                <div
                  style={{
                    marginTop: "20px",
                    textAlign: "center",
                  }}
                >
                  <button
                    onClick={handleFinalBooking}
                    style={{
                      backgroundColor: "#8B1B1D",
                      color: "white",
                      border: "none",
                      borderRadius: "20px",
                      padding: "12px 30px",
                      fontSize: "clamp(14px, 3.5vw, 16px)",
                      fontFamily: "Gilroy-Bold",
                      cursor: "pointer",
                      transition: "all 0.3s ease",
                      boxShadow: "0 4px 15px rgba(139, 27, 29, 0.3)",
                      width: "100%",
                      maxWidth: "300px",
                    }}
                    onMouseEnter={(e) => {
                      e.target.style.backgroundColor = "#7a1518";
                      e.target.style.transform = "translateY(-2px)";
                      e.target.style.boxShadow =
                        "0 6px 20px rgba(139, 27, 29, 0.4)";
                    }}
                    onMouseLeave={(e) => {
                      e.target.style.backgroundColor = "#8B1B1D";
                      e.target.style.transform = "translateY(0)";
                      e.target.style.boxShadow =
                        "0 4px 15px rgba(139, 27, 29, 0.3)";
                    }}
                  >
                    Book VIP Appointment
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
        contextMessage={`Log in or create a free account to confirm your ${
          pendingGuestAction?.type === "consultation" ? "consultation request" : "appointment"
        } with ${
          (doctorData?.fullName || `${doctorData?.firstName || ""} ${doctorData?.lastName || ""}`).trim() || "the doctor"
        }.`}
        prefill={{
          patientName: pendingGuestAction?.data?.patientName,
          age: pendingGuestAction?.data?.age,
          gender: pendingGuestAction?.data?.gender,
          email: pendingGuestAction?.data?.email,
          phone: pendingGuestAction?.data?.phone,
        }}
      />
    </div>
  );
}

export default VipDoctorProfile;

// Responsive CSS for mobile devices
const styles = `
  @media (max-width: 768px) {
    .vip-header-section {
      padding: 15px 10px !important;
    }
    
    .doctor-profile-img {
      width: 80px !important;
      height: 80px !important;
    }
    
    .doctor-info-section {
      padding: 15px 12px !important;
    }
    
    .vip-services-section {
      padding: 12px !important;
    }
    
    .vip-doctor-image-section {
      min-height: 250px !important;
    }
    
    .vip-badge-overlay {
      font-size: 10px !important;
      padding: 6px 12px !important;
      top: 10px !important;
      left: 10px !important;
    }
  }
  
  @media (max-width: 576px) {
    .container.my-4 {
      padding-left: 10px !important;
      padding-right: 10px !important;
    }
    
    .card {
      border-radius: 15px !important;
    }
    
    .vip-doctor-image-section {
      min-height: 200px !important;
    }
  }
`;

// Add styles to document
if (typeof document !== 'undefined') {
  const styleElement = document.createElement('style');
  styleElement.textContent = styles;
  if (!document.head.querySelector('style[data-vip-profile]')) {
    styleElement.setAttribute('data-vip-profile', 'true');
    document.head.appendChild(styleElement);
  }
}