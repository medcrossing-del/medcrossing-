"use client";
import React, { useState, useEffect, Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signUpUser, signInWithSocialProvider } from "../../lib/auth";
import { signInWithApple } from "../../lib/appleAuth";
import { getAuth, signInWithPopup, GoogleAuthProvider } from "firebase/auth";
import SuccessMessage from "../../components/SuccessMessage/SuccessMessage";
import { useSuccessMessage } from "../../hooks/useSuccessMessage";

const auth = getAuth();
const provider = new GoogleAuthProvider();

const sanitizeSocialImage = (value) => {
  if (!value || typeof value !== "string") {
    return "/images/profileavatar.svg";
  }

  const normalized = value.trim();
  if (!normalized || normalized === "null" || normalized === "undefined") {
    return "/images/profileavatar.svg";
  }

  const isAllowedUrl =
    normalized.startsWith("http://") ||
    normalized.startsWith("https://") ||
    normalized.startsWith("/") ||
    normalized.startsWith("data:image/");

  return isAllowedUrl ? normalized : "/images/profileavatar.svg";
};

function SignupContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectParam = searchParams.get('redirect');
  const [userType, setUserType] = useState(
    searchParams.get("type") === "doctor" ? "doctor" : "patient",
  );
  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    age: "",
    gender: "",
    username: "",
    email: "",
    phoneNumber: "",
    countryCode: "+1",
    address: "",
    doctorType: "",
    specialization: "",
    medicalCondition: "",
    licenseNumber: "",
    password: ""
  });
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [googleLoading, setGoogleLoading] = useState(false);
  const [appleLoading, setAppleLoading] = useState(false);
  const [cvFile, setCvFile] = useState(null);

  // Helper function to handle redirects after signup
  const handleSuccessfulSignup = (userType) => {
    if (userType === "patient") {
      if (redirectParam === "pharmacy") {
        router.push("/patient-dashboard?section=pharmacy");
      } else if (redirectParam === "appointment") {
        router.push("/find-doctor");
      } else {
        router.push("/patient-dashboard");
      }
    } else {
      // Doctor self-registration is pending admin review; never send them
      // into the protected doctor dashboard from signup.
      router.push("/login?type=doctor");
    }
  };

  useEffect(() => {
    // Set up event listeners for social sign-up
    const handleAppleSuccess = async (event) => {
      setAppleLoading(false);
      try {
        const userData = event.detail;
        const result = await signInWithSocialProvider(userData, userType);

        if (result.success) {
          localStorage.setItem("userData", JSON.stringify(result.user));
          
          // Instant redirect after Apple signup
          handleSuccessfulSignup(userType);
        } else {
          setErrors({ submit: result.error });
        }
      } catch (error) {
        console.error("Apple sign-up processing error:", error);
        setErrors({ submit: "Apple sign-up failed. Please try again." });
      }
    };

    const handleAppleError = (event) => {
      setAppleLoading(false);
      setErrors({ submit: event.detail.error });
    };

    // Add event listeners
    window.addEventListener("appleSignInSuccess", handleAppleSuccess);
    window.addEventListener("appleSignInError", handleAppleError);

    // Cleanup on unmount
    return () => {
      window.removeEventListener("appleSignInSuccess", handleAppleSuccess);
      window.removeEventListener("appleSignInError", handleAppleError);
    };
  }, [userType]);

  // Doctor specializations based on doctor type (from Hero.jsx)
  const doctorSpecializations = {
    medical: [
      { value: "general-physician", label: "General Physician (For any general medical conditions)" },
      { value: "child-specialist", label: "Child Specialist" },
      { value: "gynecologist", label: "Gynecologist (Women reproductive health)" },
      { value: "cardiologist", label: "Cardiologist (Heart related issues)" },
      { value: "ent-specialist", label: "ENT Specialist (Ear and Nose)" },
      { value: "dermatologist", label: "Dermatologist (Skin, hair, and nail doctor)" },
      { value: "urologist", label: "Urologist (Urinary tract and male reproductive issues)" },
      { value: "psychiatrist", label: "Psychiatrist (Mental health issues)" },
      { value: "other", label: "Other - Enter your medical condition" }
    ],
    wellness: [
      { value: "dietitian", label: "Dietitian (Expert on food and nutrition health)" },
      { value: "psychotherapist", label: "Psychotherapist (Mental and emotional health)" }
    ],
    eastern: [
      { value: "hakeemi", label: "Hakeemi" },
      { value: "ayurvedic", label: "Ayurvedic" }
    ],
    homeopathy: [
      { value: "homeopathy", label: "Homeopathy" }
    ]
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));

    // Clear specific error when user starts typing
    if (errors[name]) {
      setErrors(prev => ({
        ...prev,
        [name]: ""
      }));
    }

    // Reset specialization when doctor type changes
    if (name === "doctorType") {
      setFormData(prev => ({
        ...prev,
        specialization: ""
      }));
    }
  };

  const handleCvChange = (e) => {
    const file = e.target.files?.[0] || null;
    setCvFile(file);

    if (errors.cvFile) {
      setErrors(prev => ({ ...prev, cvFile: "" }));
    }

    if (!file) return;

    const allowedTypes = [
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ];

    if (!allowedTypes.includes(file.type)) {
      setCvFile(null);
      e.target.value = "";
      setErrors(prev => ({ ...prev, cvFile: "Please upload a PDF, DOC, or DOCX file." }));
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setCvFile(null);
      e.target.value = "";
      setErrors(prev => ({ ...prev, cvFile: "CV must be smaller than 10 MB." }));
    }
  };

  const validateForm = () => {
    const newErrors = {};

    // Basic validation
    if (!formData.firstName.trim()) newErrors.firstName = "First name is required";
    if (!formData.lastName.trim()) newErrors.lastName = "Last name is required";
    if (!formData.age || formData.age < 1 || formData.age > 120) newErrors.age = "Valid age (1-120) is required";
    if (!formData.gender) newErrors.gender = "Gender is required";
    if (!formData.username.trim()) newErrors.username = "Username is required";
    if (!formData.email.trim()) newErrors.email = "Email is required";
    if (!formData.phoneNumber.trim()) newErrors.phoneNumber = "Phone number is required";
    
    // Enhanced password validation
    if (!formData.password) {
      newErrors.password = "Password is required";
    } else if (formData.password.length < 10) {
      newErrors.password = "Password must be at least 10 characters long";
    } else {
      const hasUppercase = /[A-Z]/.test(formData.password);
      const hasLowercase = /[a-z]/.test(formData.password);
      const hasNumber = /\d/.test(formData.password);
      
      if (!hasUppercase) {
        newErrors.password = "Password must contain at least one uppercase letter";
      } else if (!hasLowercase) {
        newErrors.password = "Password must contain at least one lowercase letter";
      } else if (!hasNumber) {
        newErrors.password = "Password must contain at least one number";
      }
    }

    // Phone number validation
    const cleanPhone = formData.phoneNumber.replace(/\D/g, '');
    if (formData.phoneNumber && cleanPhone.length < 10) {
      newErrors.phoneNumber = "Phone number must be at least 10 digits";
    }

    // User type specific validation
    if (userType === "patient") {
      if (!formData.address.trim()) {
        newErrors.address = "Address is required";
      } else if (formData.address.trim().length < 10) {
        newErrors.address = "Address must be at least 10 characters long";
      } else {
        // Check if address contains basic components
        const hasNumber = /\d/.test(formData.address);
        const hasStreet = formData.address.toLowerCase().includes('street') || 
                         formData.address.toLowerCase().includes('ave') || 
                         formData.address.toLowerCase().includes('road') || 
                         formData.address.toLowerCase().includes('lane') || 
                         formData.address.toLowerCase().includes('blvd') ||
                         /\b\d+\b/.test(formData.address);
        
        if (!hasNumber && !hasStreet) {
          newErrors.address = "Please provide a complete address with street number/name, city, state";
        }
      }
    } else if (userType === "doctor") {
      if (!formData.doctorType) newErrors.doctorType = "Doctor type is required";
      if (!formData.specialization) newErrors.specialization = "Specialization is required";
      if (formData.specialization === "other" && !formData.medicalCondition.trim()) {
        newErrors.medicalCondition = "Medical condition is required";
      }
      if (!formData.licenseNumber.trim()) newErrors.licenseNumber = "License number is required";
    }

    // Email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (formData.email && !emailRegex.test(formData.email)) {
      newErrors.email = "Invalid email format";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    setLoading(true);

    try {
      const userData = {
        ...formData,
        userType: userType,
        cvFile: userType === "doctor" ? cvFile : null,
      };

      const result = await signUpUser(userData);

      if (result.success) {
        if (result.requiresAdminApproval) {
          setErrors({
            submit: "",
            success: result.message,
          });

          setFormData({
            firstName: "",
            lastName: "",
            age: "",
            gender: "",
            username: "",
            email: "",
            phoneNumber: "",
            countryCode: "+1",
            address: "",
            doctorType: "",
            specialization: "",
            medicalCondition: "",
            licenseNumber: "",
            password: ""
          });
          setCvFile(null);
        } else if (result.requiresEmailVerification) {
          // Show success message but don't redirect
          setErrors({ 
            submit: "", 
            success: result.message + " You can now close this page and check your email. If you don't see the email, please check your spam/junk folder." 
          });
          
          // Clear the form
          setFormData({
            firstName: "",
            lastName: "",
            age: "",
            gender: "",
            username: "",
            email: "",
            phoneNumber: "",
            countryCode: "+1",
            address: "",
            doctorType: "",
            specialization: "",
            medicalCondition: "",
            licenseNumber: "",
            password: ""
          });
          setCvFile(null);
        } else {
          // Store user data in localStorage for immediate login
          localStorage.setItem('userData', JSON.stringify(result.user));
          localStorage.setItem('firebaseUser', JSON.stringify({
            uid: result.firebaseUser.uid,
            email: result.firebaseUser.email
          }));

          // Check if user came from doctor search
          const intendedDoctorId = localStorage.getItem('intendedDoctorId');
          
          // Instant redirect to appropriate dashboard
          if (intendedDoctorId) {
            localStorage.removeItem('intendedDoctorId');
          }
          handleSuccessfulSignup(userType);
        }
      } else {
        setErrors({ submit: result.error });
      }
    } catch (error) {
      console.error('Signup error:', error);
      setErrors({ submit: "An error occurred during signup. Please try again." });
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignUp = async () => {
    if (googleLoading || appleLoading) return;

    setGoogleLoading(true);
    setErrors({});

    try {
      const popupResult = await signInWithPopup(auth, provider);
      const user = popupResult.user;

      const displayName = String(user.displayName || "").trim();
      const nameParts = displayName.split(/\s+/).filter(Boolean);
      const firstName = nameParts[0] || "";
      const lastName = nameParts.slice(1).join(" ");
      const socialImage = sanitizeSocialImage(user.photoURL);

      const socialUserData = {
        uid: user.uid,
        providerId: user.uid,
        email: user.email || "",
        firstName,
        lastName,
        fullName: displayName || `${firstName} ${lastName}`.trim(),
        username:
          firstName.toLowerCase() + lastName.toLowerCase().replace(/\s+/g, "") ||
          (user.email || "user").split("@")[0],
        profileImage: socialImage,
        profilePicture: socialImage,
        provider: "google",
        userType,
        emailVerified: user.emailVerified,
      };

      const socialResult = await signInWithSocialProvider(socialUserData, userType);
      if (!socialResult.success) {
        throw new Error(socialResult.error || "Google sign-up failed.");
      }

      const persistedUser = {
        ...socialResult.user,
        ...socialUserData,
        uid: user.uid,
        email: user.email || socialResult.user?.email || "",
        profileImage: socialResult.user?.profileImage || socialImage,
        profilePicture:
          socialResult.user?.profilePicture ||
          socialResult.user?.profileImage ||
          socialImage,
        userType,
      };

      localStorage.setItem("userData", JSON.stringify(persistedUser));
      localStorage.setItem(
        "firebaseUser",
        JSON.stringify({
          uid: user.uid,
          email: user.email,
          emailVerified: user.emailVerified,
        }),
      );

      // Instant redirect after Google signup
      handleSuccessfulSignup(userType);
    } catch (error) {
      console.error("Google sign-up error:", error);
      setGoogleLoading(false);
      setErrors({
        submit: error?.message || "Google sign-up failed. Please try again.",
      });
    }
  };

  const handleAppleSignUp = async () => {
    if (googleLoading || appleLoading) return;

    setAppleLoading(true);
    setErrors({});

    try {
      await signInWithApple();
    } catch (error) {
      console.error("Apple sign-up error:", error);
      setAppleLoading(false);
      setErrors({ submit: "Failed to start Apple sign-up. Please try again." });
    }
  };

  const getSpecializationOptions = () => {
    return doctorSpecializations[formData.doctorType] || [];
  };

  return (
    <div
      className="p-2 custom-width center"
      style={{
        backgroundColor: "rgba(255, 255, 255, 1)",
        borderRadius: "12px",
      }}
    >
      <div className="row g-0 min-vh-100">
        {/* Left Column - Pink Background with Illustration */}
        <div
          className="col-lg-6 mt-4 d-none d-lg-flex justify-content-center"
          style={{
            backgroundColor: "rgba(255, 241, 241, 1)",
            borderRadius: "12px",
          }}
        >
          <div className="text-center p-5 w-100">
            <div className="mb-5">
              <div className="d-flex justify-content-center align-items-center mb-4">
                <Image
                  src="/images/navlogo.svg"
                  alt="Logo"
                  width={50}
                  height={50}
                  style={{
                    maxWidth: "100%",
                    height: "auto",
                    objectFit: "contain",
                  }}
                />
                <h3 className="fw-bold mb-0" style={{ color: "#B76268" }}>
                  MED
                </h3>
                <h3 className="fw-bold mb-0 ms-2" style={{ color: "#1F2937" }}>
                  CROSSING
                </h3>
              </div>
              <div className="d-flex justify-content-center align-items-center mb-4">
                <h2 className="h3 mt-4 mb-4 fw-bold" style={{ color: "black" }}>
                  Welcome To
                </h2>
                <h2
                  className="h3 mt-4 mb-4 fw-bold ms-2"
                  style={{ color: "#8C181B" }}
                >
                  Medcrossing
                </h2>
              </div>
              <div className="my-5" style={{ position: "relative" }}>
                <Image
                  src="/images/loginlogo.svg"
                  alt="Signup illustration"
                  width={350}
                  height={400}
                  className="center"
                  style={{
                    maxWidth: "100%",
                    height: "auto",
                    objectFit: "contain",
                    borderRadius: "16px",
                  }}
                />
              </div>
              <div className="mt-4">
                <Image
                  src="/images/Medcrossingtext.svg"
                  alt="Logo"
                  width={400}
                  height={200}
                  className="center"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right Column - Signup Form */}
        <div className="col-lg-6 d-flex justify-content-center p-5 mt-5">
          <div className="w-100" style={{ maxWidth: "500px" }}>
            <h2
              className="mb-4 fw-medium"
              style={{ color: "black", fontSize: "2rem" }}
            >
              {userType === "doctor" ? "Doctor Registration" : "Create Your Account"}
            </h2>

            {/* User Type Toggle Buttons */}
            <div className="mb-4">
              <div
                className="d-flex rounded-3 p-1"
                style={{ backgroundColor: "#f8f9fa" }}
              >
                <button
                  type="button"
                  className={`btn flex-fill py-2 rounded-3 border-0 fw-medium ${
                    userType === "patient" ? "text-white" : "text-secondary bg-transparent"
                  }`}
                  style={{
                    backgroundColor: userType === "patient" ? "#8C181B" : "transparent",
                  }}
                  onClick={() => setUserType("patient")}
                >
                  Patient Signup
                </button>
                <button
                  type="button"
                  className={`btn flex-fill py-2 rounded-3 border-0 fw-medium ${
                    userType === "doctor" ? "text-white" : "text-secondary bg-transparent"
                  }`}
                  style={{
                    backgroundColor: userType === "doctor" ? "#8C181B" : "transparent",
                  }}
                  onClick={() => setUserType("doctor")}
                >
                  Doctor Signup
                </button>
              </div>
              {userType === "doctor" && (
                <p className="mt-3 mb-0" style={{ color: "#6c757d", fontSize: "0.95rem" }}>
                  Submit your credentials for admin review. You can sign in to the doctor dashboard only after your application is approved.
                </p>
              )}
            </div>

            {/* Display submit error or success */}
            {errors.submit && (
              <div className="alert alert-danger" role="alert">
                {errors.submit}
              </div>
            )}
            {errors.success && (
              <div className="alert alert-success" role="alert">
                {errors.success}
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div className="row">
                <div className="col-md-6 mb-3">
                  <label
                    htmlFor="firstName"
                    className="form-label fw-medium"
                    style={{
                      color: "black",
                      fontSize: "18px",
                    }}
                  >
                    First Name
                  </label>
                  <input
                    type="text"
                    className={`form-control px-4 py-3 rounded-3 border ${errors.firstName ? 'border-danger' : 'border-secondary'}`}
                    id="firstName"
                    name="firstName"
                    value={formData.firstName}
                    onChange={handleInputChange}
                    placeholder="Enter your first name"
                    style={{ boxShadow: "none" }}
                  />
                  {errors.firstName && <small className="text-danger">{errors.firstName}</small>}
                </div>
                <div className="col-md-6 mb-3">
                  <label
                    htmlFor="lastName"
                    className="form-label fw-medium"
                    style={{
                      color: "black",
                      fontSize: "18px",
                    }}
                  >
                    Last Name
                  </label>
                  <input
                    type="text"
                    className={`form-control px-4 py-3 rounded-3 border ${errors.lastName ? 'border-danger' : 'border-secondary'}`}
                    id="lastName"
                    name="lastName"
                    value={formData.lastName}
                    onChange={handleInputChange}
                    placeholder="Enter your last name"
                    style={{ boxShadow: "none" }}
                  />
                  {errors.lastName && <small className="text-danger">{errors.lastName}</small>}
                </div>
              </div>

              <div className="row">
                <div className="col-md-6 mb-3">
                  <label
                    htmlFor="age"
                    className="form-label fw-medium"
                    style={{
                      color: "black",
                      fontSize: "18px",
                    }}
                  >
                    Age
                  </label>
                  <input
                    type="number"
                    className={`form-control px-4 py-3 rounded-3 border ${errors.age ? 'border-danger' : 'border-secondary'}`}
                    id="age"
                    name="age"
                    value={formData.age}
                    onChange={handleInputChange}
                    placeholder="Enter your age"
                    style={{ boxShadow: "none" }}
                  />
                  {errors.age && <small className="text-danger">{errors.age}</small>}
                </div>
                <div className="col-md-6 mb-3">
                  <label
                    htmlFor="gender"
                    className="form-label fw-medium"
                    style={{
                      color: "black",
                      fontSize: "18px",
                    }}
                  >
                    Gender
                  </label>
                  <select
                    className={`form-control px-4 py-3 rounded-3 border ${errors.gender ? 'border-danger' : 'border-secondary'}`}
                    id="gender"
                    name="gender"
                    value={formData.gender}
                    onChange={handleInputChange}
                    style={{ boxShadow: "none" }}
                  >
                    <option value="">Select Gender</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                  </select>
                  {errors.gender && <small className="text-danger">{errors.gender}</small>}
                </div>
              </div>

              <div className="mb-3">
                <label
                  htmlFor="username"
                  className="form-label fw-medium"
                  style={{
                    color: "black",
                    fontSize: "18px",
                  }}
                >
                  Username
                </label>
                <input
                  type="text"
                  className={`form-control px-4 py-3 rounded-3 border ${errors.username ? 'border-danger' : 'border-secondary'}`}
                  id="username"
                  name="username"
                  value={formData.username}
                  onChange={handleInputChange}
                  placeholder="Enter your username"
                  style={{ boxShadow: "none" }}
                />
                {errors.username && <small className="text-danger">{errors.username}</small>}
              </div>

              <div className="mb-3">
                <label
                  htmlFor="email"
                  className="form-label fw-medium"
                  style={{
                    color: "black",
                    fontSize: "18px",
                  }}
                >
                  Email Address
                </label>
                <input
                  type="email"
                  className={`form-control px-4 py-3 rounded-3 border ${errors.email ? 'border-danger' : 'border-secondary'}`}
                  id="email"
                  name="email"
                  value={formData.email}
                  onChange={handleInputChange}
                  placeholder="Enter your email address"
                  style={{ boxShadow: "none" }}
                />
                {errors.email && <small className="text-danger">{errors.email}</small>}
              </div>

              <div className="mb-3">
                <label
                  htmlFor="phoneNumber"
                  className="form-label fw-medium"
                  style={{
                    color: "black",
                    fontSize: "18px",
                  }}
                >
                  Phone Number
                </label>
                <div className="d-flex gap-2">
                  <select
                    className={`form-control px-3 py-3 rounded-3 border ${errors.phoneNumber ? 'border-danger' : 'border-secondary'}`}
                    name="countryCode"
                    value={formData.countryCode}
                    onChange={handleInputChange}
                    style={{ boxShadow: "none", width: "120px" }}
                  >
                    <option value="+1">+1 (US)</option>
                    <option value="+92">+92 (PK)</option>
                    <option value="+44">+44 (UK)</option>
                    <option value="+91">+91 (IN)</option>
                    <option value="+61">+61 (AU)</option>
                    <option value="+971">+971 (AE)</option>
                    <option value="+966">+966 (SA)</option>
                    <option value="+49">+49 (DE)</option>
                    <option value="+33">+33 (FR)</option>
                    <option value="+39">+39 (IT)</option>
                  </select>
                  <input
                    type="tel"
                    className={`form-control px-4 py-3 rounded-3 border ${errors.phoneNumber ? 'border-danger' : 'border-secondary'}`}
                    id="phoneNumber"
                    name="phoneNumber"
                    value={formData.phoneNumber}
                    onChange={handleInputChange}
                    placeholder="Enter phone number (10+ digits)"
                    style={{ boxShadow: "none", flex: 1 }}
                  />
                </div>
                {errors.phoneNumber && <small className="text-danger">{errors.phoneNumber}</small>}
                <small className="text-muted">Format: Country code + 10+ digit number</small>
              </div>

              {userType === "patient" && (
                <div className="mb-3">
                  <label
                    htmlFor="address"
                    className="form-label fw-medium"
                    style={{
                      color: "black",
                      fontSize: "18px",
                    }}
                  >
                    Complete Address
                  </label>
                  <textarea
                    className={`form-control px-4 py-3 rounded-3 border ${errors.address ? 'border-danger' : 'border-secondary'}`}
                    id="address"
                    name="address"
                    value={formData.address}
                    onChange={handleInputChange}
                    placeholder="e.g., 123 Main Street, Apartment 4B, New York, NY 10001"
                    rows="3"
                    style={{ boxShadow: "none" }}
                  ></textarea>
                  {errors.address && <small className="text-danger">{errors.address}</small>}
                  <small className="text-muted">Include street number, street name, city, state/province, and postal code</small>
                </div>
              )}

              {userType === "doctor" && (
                <>
                  <div className="mb-3">
                    <label
                      htmlFor="doctorType"
                      className="form-label fw-medium"
                      style={{
                        color: "black",
                        fontSize: "18px",
                      }}
                    >
                      Doctor Type
                    </label>
                    <select
                      className={`form-control px-4 py-3 rounded-3 border ${errors.doctorType ? 'border-danger' : 'border-secondary'}`}
                      id="doctorType"
                      name="doctorType"
                      value={formData.doctorType}
                      onChange={handleInputChange}
                      style={{ boxShadow: "none" }}
                    >
                      <option value="">Select Doctor Type</option>
                      <option value="medical">Medical Doctor</option>
                      <option value="wellness">Wellness Provider</option>
                      <option value="homeopathy">Homeopathy</option>
                      <option value="eastern">Eastern Medicine</option>
                    </select>
                    {errors.doctorType && <small className="text-danger">{errors.doctorType}</small>}
                  </div>

                  {formData.doctorType && (
                    <div className="mb-3">
                      <label
                        htmlFor="specialization"
                        className="form-label fw-medium"
                        style={{
                          color: "black",
                          fontSize: "18px",
                        }}
                      >
                        Specialization
                      </label>
                      <select
                        className={`form-control px-4 py-3 rounded-3 border ${errors.specialization ? 'border-danger' : 'border-secondary'}`}
                        id="specialization"
                        name="specialization"
                        value={formData.specialization}
                        onChange={handleInputChange}
                        style={{ boxShadow: "none" }}
                      >
                        <option value="">Select Specialization</option>
                        {getSpecializationOptions().map((option, index) => (
                          <option key={index} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                      {errors.specialization && <small className="text-danger">{errors.specialization}</small>}
                    </div>
                  )}

                  {formData.specialization === "other" && (
                    <div className="mb-3">
                      <label
                        htmlFor="medicalCondition"
                        className="form-label fw-medium"
                        style={{
                          color: "black",
                          fontSize: "18px",
                        }}
                      >
                        Medical Condition
                      </label>
                      <input
                        type="text"
                        className={`form-control px-4 py-3 rounded-3 border ${errors.medicalCondition ? 'border-danger' : 'border-secondary'}`}
                        id="medicalCondition"
                        name="medicalCondition"
                        value={formData.medicalCondition}
                        onChange={handleInputChange}
                        placeholder="Enter your medical condition"
                        style={{ boxShadow: "none" }}
                      />
                      {errors.medicalCondition && <small className="text-danger">{errors.medicalCondition}</small>}
                    </div>
                  )}

                  <div className="mb-3">
                    <label
                      htmlFor="licenseNumber"
                      className="form-label fw-medium"
                      style={{
                        color: "black",
                        fontSize: "18px",
                      }}
                    >
                      License Number
                    </label>
                    <input
                      type="text"
                      className={`form-control px-4 py-3 rounded-3 border ${errors.licenseNumber ? 'border-danger' : 'border-secondary'}`}
                      id="licenseNumber"
                      name="licenseNumber"
                      value={formData.licenseNumber}
                      onChange={handleInputChange}
                      placeholder="Enter your medical license number"
                      style={{ boxShadow: "none" }}
                    />
                    {errors.licenseNumber && <small className="text-danger">{errors.licenseNumber}</small>}
                  </div>

                  <div className="mb-3">
                    <label
                      htmlFor="cvFile"
                      className="form-label fw-medium"
                      style={{ color: "black", fontSize: "18px" }}
                    >
                      CV / Resume <span className="text-muted">(Optional)</span>
                    </label>
                    <input
                      type="file"
                      className={`form-control px-4 py-3 rounded-3 border ${errors.cvFile ? "border-danger" : "border-secondary"}`}
                      id="cvFile"
                      name="cvFile"
                      accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                      onChange={handleCvChange}
                      style={{ boxShadow: "none" }}
                    />
                    <small className="text-muted">PDF, DOC, or DOCX up to 10 MB</small>
                    {errors.cvFile && <small className="text-danger d-block">{errors.cvFile}</small>}
                  </div>
                </>
              )}

              <div className="mb-4">
                <label
                  htmlFor="password"
                  className="form-label fw-medium"
                  style={{ color: "black", fontSize: "18px" }}
                >
                  Password
                </label>
                <input
                  type="password"
                  className={`form-control px-4 py-3 rounded-3 border ${errors.password ? 'border-danger' : 'border-secondary'}`}
                  id="password"
                  name="password"
                  value={formData.password}
                  onChange={handleInputChange}
                  placeholder="Create a strong password"
                  style={{ boxShadow: "none" }}
                />
                {errors.password && <small className="text-danger">{errors.password}</small>}
                <small className="text-muted">
                  Must be 10+ characters with at least 1 uppercase letter, 1 lowercase letter, and 1 number
                </small>
              </div>

              <div className="d-flex">
                <button
                  type="submit"
                  disabled={loading}
                  className="btn text-white fw-medium rounded-3 w-50 py-3 border-0"
                  style={{ 
                    backgroundColor: loading ? "#6c757d" : "#8C181B",
                    opacity: loading ? 0.6 : 1
                  }}
                >
                  {loading ? "Creating Account..." : `Sign Up as ${userType === "patient" ? "Patient" : "Doctor"}`}
                </button>
              </div>

              {userType === "patient" && (
                <div className="mt-5">
                  <div
                    className="mb-2 fw-bold"
                    style={{ fontSize: "18px", color: "black" }}
                  >
                    Sign Up With Social Media
                  </div>
                  <div className="d-flex flex-column gap-3 align-items-center mt-4">
                    <button
                      type="button"
                      onClick={handleGoogleSignUp}
                      disabled={googleLoading}
                      className="btn btn-outline-secondary w-100 d-flex align-items-center justify-content-center py-2 px-4 rounded-3 bg-white"
                      style={{
                        color: "black",
                        borderColor: "rgba(217, 217, 217, 1)",
                        boxShadow: "none",
                        opacity: googleLoading ? 0.6 : 1,
                      }}
                    >
                      <span className="me-2">
                        <Image
                          src="/images/google.svg"
                          alt="Google"
                          width={20}
                          height={20}
                          style={{
                            maxWidth: "100%",
                            height: "auto",
                            objectFit: "contain",
                          }}
                        />
                      </span>
                      {googleLoading ? "Signing up..." : "Sign up with Google"}
                    </button>
                    <button
                      type="button"
                      onClick={handleAppleSignUp}
                      disabled={appleLoading}
                      className="btn btn-outline-secondary w-100 d-flex align-items-center justify-content-center py-2 px-4 rounded-3 bg-white"
                      style={{
                        color: "black",
                        borderColor: "rgba(217, 217, 217, 1)",
                        boxShadow: "none",
                        opacity: appleLoading ? 0.6 : 1,
                      }}
                    >
                      <span className="me-2">
                        <Image
                          src="/images/apple.svg"
                          alt="Apple"
                          width={20}
                          height={20}
                          style={{
                            maxWidth: "100%",
                            height: "auto",
                            objectFit: "contain",
                          }}
                        />
                      </span>
                      {appleLoading ? "Signing up..." : "Sign up with Apple"}
                    </button>
                  </div>
                </div>
              )}
              <div className="mt-5">
                <p
                  className="mt-4 text-center"
                  style={{ color: "rgba(0, 0, 0, 1)", fontSize: "0.98rem" }}
                >
                  Already Have Account?{" "}
                  <Link
                    href={userType === "doctor" ? "/login?type=doctor" : "/login"}
                    className="fw-medium"
                    style={{ color: "rgba(140, 24, 27, 1)" }}
                  >
                    Sign In
                  </Link>
                </p>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function SignupPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <SignupContent />
    </Suspense>
  );
}