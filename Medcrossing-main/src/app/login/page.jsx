"use client";
import React, { useState, useEffect, Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signInUser, signInWithSocialProvider } from "../../lib/auth";
// import { signInWithGoogle } from "../../lib/googleAuth";
import { signInWithApple } from "../../lib/appleAuth";
import { getAuth, signInWithPopup, GoogleAuthProvider } from "firebase/auth";
// import SuccessMessage from "../../components/SuccessMessage/SuccessMessage";
// import { useSuccessMessage } from "../../hooks/useSuccessMessage";
import { DotLottieReact } from "@lottiefiles/dotlottie-react";
import { useNotification } from "../../hooks/useNotification"; // Import the new hook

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

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectParam = searchParams.get('redirect');
  const [userType, setUserType] = useState("patient"); // "patient" or "doctor"
  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [googleLoading, setGoogleLoading] = useState(false);
  const [appleLoading, setAppleLoading] = useState(false);
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [forgotPasswordEmail, setForgotPasswordEmail] = useState("");
  const [forgotPasswordLoading, setForgotPasswordLoading] = useState(false);
  const [forgotPasswordMessage, setForgotPasswordMessage] = useState("");
  // const { successMessage, showSuccessMessage, hideSuccessMessage } = useSuccessMessage();
  const notify = useNotification(); // Use the new notification hook
  const [isSliding, setIsSliding] = useState(false);
  const [slideDirection, setSlideDirection] = useState("");

  // Handle user type change with slide animation
  const handleUserTypeChange = (newUserType) => {
    if (newUserType === userType || isSliding) return;
    
    setIsSliding(true);
    setSlideDirection("exit");
    
    setTimeout(() => {
      setUserType(newUserType);
      setSlideDirection("enter");
      
      setTimeout(() => {
        setIsSliding(false);
        setSlideDirection("");
      }, 400);
    }, 400);
  };

  // Helper function to handle redirects after login
  const handleSuccessfulLogin = (userType) => {
    const intendedDoctorId = localStorage.getItem("intendedDoctorId");
    const pendingAppointment = localStorage.getItem("pendingAppointment");

    if (userType === "patient") {
      if (pendingAppointment) {
        // They were mid-booking as a guest (e.g. verified their email after
        // signing up from the booking modal) — take them straight back to
        // payment instead of the generic dashboard.
        router.replace("/patient-dashboard?section=payment");
      } else if (redirectParam === "pharmacy") {
        router.replace("/patient-dashboard?section=pharmacy");
      } else if (redirectParam === "appointment") {
        router.replace("/find-doctor");
      } else if (intendedDoctorId) {
        localStorage.removeItem("intendedDoctorId");
        router.replace("/patient-dashboard?section=categories");
      } else {
        router.replace("/patient-dashboard");
      }
    } else {
      router.replace("/doctor-dashboard");
    }
  };

  useEffect(() => {
    const typeParam = searchParams.get("type");
    if (typeParam === "doctor") {
      setUserType("doctor");
    }

    const statusParam = searchParams.get("status");
    if (statusParam === "pending") {
      setErrors({
        submit:
          "Your doctor application is under review. You will receive an email when a decision is made.",
      });
    } else if (statusParam === "rejected") {
      setErrors({
        submit:
          "Your doctor application was not approved. Please contact support if you have questions.",
      });
    } else if (searchParams.get("applied") === "1") {
      setErrors({
        submit: "",
        success:
          "Application submitted. An admin will review it and email you the decision.",
      });
    }
  }, [searchParams]);

  useEffect(() => {
    // Set up event listeners for social sign-in
    // const handleGoogleSuccess = async (event) => {
    //   setGoogleLoading(false);
    //   try {
    //     const userData = event.detail;
    //     const result = await signInWithSocialProvider(userData, userType);

    //     if (result.success) {
    //       localStorage.setItem("userData", JSON.stringify(result.user));
    //       alert(`${userType === "patient" ? "Patient" : "Doctor"} login with Google successful!`);

    //       if (userType === "patient") {
    //         window.location.href = "/patient-dashboard";
    //       } else {
    //         window.location.href = "/doctor-dashboard";
    //       }
    //     } else {
    //       setErrors({ submit: result.error });
    //     }
    //   } catch (error) {
    //     console.error('Google sign-in processing error:', error);
    //     setErrors({ submit: 'Google sign-in failed. Please try again.' });
    //   }
    // };

    // const handleGoogleError = (event) => {
    //   setGoogleLoading(false);
    //   setErrors({ submit: event.detail.error });
    // };

    const handleAppleSuccess = async (event) => {
      try {
        const userData = event.detail;
        const result = await signInWithSocialProvider(userData, userType);

        if (result.success) {
          localStorage.setItem("userData", JSON.stringify(result.user));
          // Replace alert with notification
          // alert(`${userType === "patient" ? "Patient" : "Doctor"} login with Apple successful!`);
          if (userType === "patient") {
            notify.patientLoginSuccess(
              userData.firstName || userData.name || "",
            );
          } else {
            notify.loginSuccess(userData.name || userData.email);
          }

          // Keep Apple button disabled and redirect immediately
          handleSuccessfulLogin(userType);
          // Don't set appleLoading to false here to keep button disabled
        } else {
          setErrors({ submit: result.error });
          setAppleLoading(false);
        }
      } catch (error) {
        console.error("Apple sign-in processing error:", error);
        setErrors({ submit: "Apple sign-in failed. Please try again." });
        setAppleLoading(false);
      }
    };

    const handleAppleError = (event) => {
      setAppleLoading(false);
      setErrors({ submit: event.detail.error });
      // Replace alert with notification
      // alert(event.detail.error || "Apple sign-in failed. Please try again.");
      notify.loginError(
        event.detail.error || "Apple sign-in failed. Please try again.",
      );
    };

    // Add event listeners
    // window.addEventListener('googleSignInSuccess', handleGoogleSuccess);
    // window.addEventListener('googleSignInError', handleGoogleError);
    window.addEventListener("appleSignInSuccess", handleAppleSuccess);
    window.addEventListener("appleSignInError", handleAppleError);

    // Cleanup on unmount
    return () => {
      // window.removeEventListener('googleSignInSuccess', handleGoogleSuccess);
      // window.removeEventListener('googleSignInError', handleGoogleError);
      window.removeEventListener("appleSignInSuccess", handleAppleSuccess);
      window.removeEventListener("appleSignInError", handleAppleError);
    };
  }, [userType]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));

    // Clear specific error when user starts typing
    if (errors[name]) {
      setErrors((prev) => ({
        ...prev,
        [name]: "",
      }));
    }
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.email.trim()) newErrors.email = "Email is required";
    if (!formData.password) newErrors.password = "Password is required";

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
      const result = await signInUser(
        formData.email,
        formData.password,
        userType,
      );

      if (result.success) {
        // Check if email is verified (only for patients, doctors can login without verification)
        if (
          userType === "patient" &&
          !result.firebaseUser.emailVerified &&
          result.firebaseUser.providerData[0]?.providerId === "password"
        ) {
          setErrors({
            submit:
              "Please verify your email address before logging in. Check your inbox for the verification link.",
          });
          return;
        }

        localStorage.setItem("userData", JSON.stringify(result.user));
        localStorage.setItem(
          "firebaseUser",
          JSON.stringify({
            uid: result.firebaseUser.uid,
            email: result.firebaseUser.email,
          }),
        );

        // Replace alert with notification
        // alert(`${userType === "patient" ? "Patient" : "Doctor"} login successful! Redirecting to dashboard...`);
        notify.loginSuccess(result.user?.name || result.user?.email);

        // Keep loading state active and redirect immediately
        handleSuccessfulLogin(userType);
        // Don't set loading to false here to keep button disabled
      } else {
        // Replace error alert with notification
        // console.error("Login error:", result.error);
        // alert(result.error || "Login failed. Please try again.");
        console.error("Login error:", result.error);
        notify.loginError(
          result.error ||
            "Invalid credentials. Please check your email and password.",
        );
        setErrors({ submit: result.error }); // Keep errors state for form feedback
        setLoading(false);
      }
    } catch (error) {
      console.error("Login error:", error);
      // Replace error alert with notification
      // alert("An error occurred during login. Please try again.");
      notify.loginError("An error occurred during login. Please try again.");
      setErrors({
        submit: "An error occurred during login. Please try again.",
      });
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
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
        throw new Error(socialResult.error || "Google sign-in failed.");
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

      notify.loginSuccess(
        persistedUser.firstName || persistedUser.fullName || persistedUser.email,
      );

      // Keep Google button disabled and redirect immediately
      handleSuccessfulLogin(userType);
      // Don't set googleLoading to false here to keep button disabled
    } catch (error) {
      console.error("Google sign-in error:", error);
      setGoogleLoading(false);
      // Replace alert with notification
      // alert("Failed to start Google sign-in. Please try again.");
      notify.loginError("Failed to start Google sign-in. Please try again.");
      setErrors({
        submit: error?.message || "Google sign-in failed. Please try again.",
      });
    }
  };

  const handleAppleSignIn = async () => {
    if (googleLoading || appleLoading) return;

    setAppleLoading(true);
    setErrors({});

    try {
      await signInWithApple();
    } catch (error) {
      console.error("Apple sign-in error:", error);
      setAppleLoading(false);
      // Replace alert with notification
      // alert("Failed to start Apple sign-in. Please try again.");
      notify.loginError("Failed to start Apple sign-in. Please try again.");
      setErrors({ submit: "Failed to start Apple sign-in. Please try again." });
    }
  };

  const handleForgotPassword = async (e) => {
    e.preventDefault();

    if (!forgotPasswordEmail.trim()) {
      setForgotPasswordMessage("Please enter your email address");
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(forgotPasswordEmail)) {
      setForgotPasswordMessage("Please enter a valid email address");
      return;
    }

    setForgotPasswordLoading(true);
    setForgotPasswordMessage("");

    try {
      const { sendPasswordResetEmail } = await import("firebase/auth");
      const { auth } = await import("../../lib/firebase");

      await sendPasswordResetEmail(auth, forgotPasswordEmail);

      // Replace alert with notification
      // alert("Password reset email sent! Please check your inbox and follow the instructions to reset your password.");
      notify.success(
        "Password reset email sent! Please check your inbox and follow the instructions to reset your password.",
      );

      // Reset form immediately without timer
      setShowForgotPassword(false);
      setForgotPasswordEmail("");
      setForgotPasswordMessage("");
    } catch (error) {
      console.error("Password reset error:", error);

      let errorMessage =
        "Failed to send password reset email. Please try again.";

      if (error.code === "auth/user-not-found") {
        errorMessage = "No account found with this email address.";
      } else if (error.code === "auth/invalid-email") {
        errorMessage = "Please enter a valid email address.";
      } else if (error.code === "auth/too-many-requests") {
        errorMessage = "Too many attempts. Please try again later.";
      }

      setForgotPasswordMessage(errorMessage);
      // Replace alert with notification
      // alert(errorMessage);
      notify.error(errorMessage);
    } finally {
      setForgotPasswordLoading(false);
    }
  };

  return (
    <>
      {/* Removed SuccessMessage component */}
      <style jsx>{`
        /* Show navbar wrapper on login page with glassmorphism - MOBILE ONLY */
        @media (max-width: 991px) {
          .navbar-wrapper {
            display: block !important;
          }
        }
        
        @media (max-width: 991px) {
          .login-container {
            padding: 0 !important;
            margin: 0 !important;
            max-width: 100% !important;
            background: linear-gradient(180deg, #8C181B 0%, #A52026 100%) !important;
            border-radius: 0 !important;
            min-height: 100vh;
            padding-top: 60px !important; /* Add padding for fixed navbar */
          }
          
          .login-form-wrapper {
            padding: 0 !important;
            margin-top: 0 !important;
            background: transparent;
          }
          
          .mobile-hero-section {
            display: flex !important;
            flex-direction: column;
            align-items: center;
            padding: 2rem 1rem 1rem !important;
            background: rgba(151, 55, 59, 1);
            position: relative;
            overflow: hidden;
          }
          
          .mobile-hero-section::before {
            content: '';
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background-image: url('/images/mobile-signin-bg.svg');
            background-size: 220px;
            // background-position:flex-start;
            background-repeat: no-repeat;
            opacity: 0.7;
            z-index: 0;
          }
          
          .mobile-doctor-image {
            width: 280px !important;
            height: 280px !important;
            object-fit: contain;
            border-radius: 0;
            margin-top: 1rem;
            position: relative;
            z-index: 1;
            /* iOS Safari specific fixes */
            -webkit-transform: translateZ(0);
            -webkit-backface-visibility: hidden;
            -webkit-perspective: 1000;
            backface-visibility: hidden;
            transform: translateZ(0);
            will-change: transform;
            /* High quality rendering for all browsers */
            image-rendering: -webkit-optimize-contrast;
            image-rendering: crisp-edges;
            image-rendering: -moz-crisp-edges;
            -ms-interpolation-mode: nearest-neighbor;
            /* Prevent iOS blur */
            -webkit-font-smoothing: antialiased;
            -moz-osx-font-smoothing: grayscale;
          }
          
          .mobile-form-card {
            background: white;
            border-radius: 32px 32px 0 0 !important;
            padding: 2rem 1.5rem 2.5rem !important;
            margin-top: -20px;
            box-shadow: 0 -8px 32px rgba(0, 0, 0, 0.15) !important;
            position: relative;
            z-index: 2;
            min-height: 60vh;
          }
          
          .mobile-signin-title {
            font-size: 1.75rem !important;
            font-weight: 700 !important;
            text-align: center;
            color: #000 !important;
            margin-bottom: 1.5rem !important;
          }
          
          .mobile-input-group {
            margin-bottom: 1.25rem !important;
          }
          
          .mobile-input-group label {
            display: none !important;
          }
          
          .mobile-input-field {
            width: 100%;
            padding: 1rem 1rem 1rem 3rem !important;
            font-size: 0.95rem !important;
            border: 1px solid black !important;
            border-radius: 12px !important;
            background: white !important;
          }
          
          .mobile-input-field::placeholder {
            color: #666 !important;
            font-weight: 400;
          }
          
          .mobile-input-icon {
            position: absolute;
            left: 1rem !important;
            top: 50%;
            transform: translateY(-50%);
            z-index: 1;
            width: 18px !important;
            height: 18px !important;
          }
          
          .mobile-password-toggle {
            right: 1rem !important;
            font-size: 1.25rem !important;
          }
          
          .mobile-signin-btn {
            width: 100% !important;
            padding: 1rem !important;
            background: #8C181B !important;
            color: white !important;
            font-size: 1rem !important;
            font-weight: 600 !important;
            border-radius: 12px !important;
            border: none !important;
            margin-top: 0.5rem !important;
          }
          
          .mobile-links-row {
            display: flex;
            justify-content: center;
            align-items: center;
            gap: 0.5rem;
            margin: 1.25rem 0 !important;
            font-size: 0.875rem !important;
          }
          
          .mobile-links-row a,
          .mobile-links-row button {
            color: #000 !important;
            text-decoration: none !important;
            font-size: 0.875rem !important;
            background: none;
            border: none;
            padding: 0;
          }
          
          .mobile-links-row .separator {
            color: #666;
          }
          
          .mobile-social-section {
            margin-top: 1.5rem !important;
          }
          
          .mobile-social-btn {
            width: 100% !important;
            padding: 0.875rem 1rem !important;
            background: white !important;
            border: 1.5px solid #e0e0e0 !important;
            border-radius: 12px !important;
            font-size: 0.95rem !important;
            font-weight: 500 !important;
            color: #000 !important;
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
            gap: 0.75rem !important;
            margin-bottom: 0.75rem !important;
          }
          
          .toggle-buttons-container {
            display: none !important;
          }
          
          /* Desktop tabs smooth transition - removed animations */
          .toggle-buttons-container {
            transition: all 0.3s ease;
          }
          
          .toggle-buttons-container button {
            transition: all 0.3s ease;
          }
          
          /* Mobile tabs for Patient/Doctor selection */
          .mobile-user-type-tabs {
            display: flex !important;
            gap: 1rem;
            margin-bottom: 1.5rem !important;
            justify-content: center;
          }
          
          .mobile-user-type-tab {
            flex: 1;
            padding: 0.75rem 1.5rem !important;
            background: transparent !important;
            border: none !important;
            border-bottom: 3px solid transparent !important;
            font-size: 1rem !important;
            font-weight: 600 !important;
            color: #666 !important;
            transition: all 0.3s ease;
            cursor: pointer;
          }
          
          .mobile-user-type-tab.active {
            color: #8C181B !important;
            border-bottom-color: #8C181B !important;
          }
          
          /* Smooth slide animation for form content */
          .form-content-wrapper {
            overflow: visible;
            position: relative;
            width: 100%;
          }
          
          .form-slide-enter {
            animation: slideInFromRight 0.4s cubic-bezier(0.4, 0, 0.2, 1) forwards;
          }
          
          .form-slide-exit {
            animation: slideOutToLeft 0.4s cubic-bezier(0.4, 0, 0.2, 1) forwards;
          }
          
          @keyframes slideInFromRight {
            from {
              opacity: 0;
              transform: translateX(50px);
            }
            to {
              opacity: 1;
              transform: translateX(0);
            }
          }
          
          @keyframes slideOutToLeft {
            from {
              opacity: 1;
              transform: translateX(0);
            }
            to {
              opacity: 0;
              transform: translateX(-50px);
            }
          }
          
          /* Disable animations on desktop */
          @media (min-width: 992px) {
            .form-slide-enter,
            .form-slide-exit {
              animation: none !important;
            }
            
            .form-content-wrapper {
              opacity: 1 !important;
              transform: none !important;
            }
          }
          
          .user-type-title {
            display: none !important;
          }
          
          .login-title {
            display: none !important;
          }
        }
        
        @media (max-width: 576px) {
          .mobile-doctor-image {
            width: 240px !important;
            height: 240px !important;
          }
          
          .mobile-form-card {
            padding: 1.75rem 1.25rem 2rem !important;
          }
          
          .mobile-signin-title {
            font-size: 1.5rem !important;
          }








        //  .mobile-hero-section::before {
        //     background-size: 300px;
            
            
        //   }
        // }
        
        // @media (max-width: 480px) {
        //   .mobile-hero-section::before {
        //     background-size: 220px;
        //   }
          
        //   .mobile-doctor-image {
        //     width: 220px !important;
        //     height: 220px !important;
        //   }
        // }
        
        // @media (max-width: 390px) {
        //   .mobile-hero-section::before {
        //     background-size: 150px;
        //   }
          
        //   .mobile-doctor-image {
        //     width: 200px !important;
        //     height: 200px !important;
        //   }
        // }
        
        // @media (max-width: 360px) {
        //   .mobile-hero-section::before {
        //     background-size: 140px;
        //   }
          
        //   .mobile-doctor-image {
        //     width: 180px !important;
        //     height: 180px !important;
        //   }
          
        //   .mobile-form-card {
        //     padding: 1.5rem 1rem 1.75rem !important;
        //   }
        // }
        
        // @media (min-width: 577px) and (max-width: 767px) {
        //   .mobile-hero-section::before {
        //     background-size: 220px;
        //   }
          
        //   .mobile-doctor-image {
        //     width: 260px !important;
        //     height: 260px !important;
        //   }
        // }
        
        // @media (min-width: 768px) and (max-width: 991px) {
        //   .mobile-hero-section::before {
        //     background-size: 250px;
        //   }
          
        //   .mobile-doctor-image {
        //     width: 300px !important;
        //     height: 300px !important;
        //   }







          
        }
      `}</style>
      <div
        className="login-container p-2 custom-width center"
        style={{
          backgroundColor: "rgba(255, 255, 255, 1)",
          borderRadius: "12px",
        }}
      >
        <div className="row g-0 min-vh-100">
          {/* Left Column - Pink Background with Illustration - Desktop Only */}
          <div
            className="col-lg-6 mt-4 d-none d-lg-flex justify-content-center "
            style={{
              backgroundColor: "rgba(255, 241, 241, 1)",
              borderRadius: "12px",
            }}
          >
            <div className="text-center mt-5 w-100">
              <div className="mb-5">
                <div className="d-flex justify-content-center align-items-center mb-4">
                  <Image
                    src="/images/navlogo1.svg"
                    alt="Logo"
                    width={200}
                    height={200}
                    style={{
                      maxWidth: "100%",
                      height: "auto",
                      objectFit: "contain",
                    }}
                  />
                </div>
                <div className="d-flex justify-content-center align-items-center mb-4">
                  <h2 className="h3  fw-bold" style={{ color: "black" }}>
                    Welcome To{" "}
                  </h2>
                  <h2 className="h3 fw-bold ms-2" style={{ color: "#8C181B" }}>
                    MedCrossing
                  </h2>
                </div>
                {/* Login Page Illustration */}
                <div>
                  <div
                    style={{
                      width: "100%",

                      borderRadius: "16px",
                      overflow: "hidden",
                    }}
                  >
                    <DotLottieReact
                      src="https://lottie.host/c9cb914e-2bb2-4c20-86e3-c70f348b1585/o8z5356JrP.lottie"
                      loop
                      speed="1"
                      autoplay
                      style={{
                        width: "500px",
                        height: "500px",
                      }}
                    />
                  </div>
                </div>
                <div className="mt-4">
                  <Image
                    src="/images/Medcrossingtext.svg"
                    alt="Logo"
                    width={400}
                    height={200}
                    className="center "
                  />
                </div>
              </div>
            </div>
          </div>
          
          {/* Mobile Hero Section - Mobile Only */}
          <div className="mobile-hero-section d-lg-none">
            <div className="position-relative">
              <Image
                src="/images/login-person.svg"
                alt="Doctor"
                width={280}
                height={280}
                className="mobile-doctor-image"
                priority
                unoptimized
                quality={100}
                loading="eager"
                style={{
                  maxWidth: "100%",
                  height: "auto",
                  objectFit: "contain",
                  WebkitTransform: "translateZ(0)",
                  transform: "translateZ(0)",
                }}
              />
            </div>
          </div>

          {/* Right Column - Login Form */}
          <div className="col-lg-6 d-flex justify-content-center p-5 mt-5 login-form-wrapper">
            <div className="w-100 mobile-form-card" style={{ maxWidth: "400px" }}>
              <h2
                className="login-title mb-4 fw-medium d-none d-lg-block"
                style={{ color: "black", fontSize: "2rem" }}
              >
                Sign In To Your Account
              </h2>
              
              {/* Mobile Sign In Title */}
              <h1 className="mobile-signin-title d-lg-none">
                Sign In
              </h1>
              
              {/* Mobile User Type Tabs - Only for Mobile */}
              <div className="mobile-user-type-tabs d-lg-none">
                <button
                  type="button"
                  className={`mobile-user-type-tab ${userType === "patient" ? "active" : ""}`}
                  onClick={() => handleUserTypeChange("patient")}
                  disabled={isSliding}
                >
                  Patient Sign In
                </button>
                <button
                  type="button"
                  className={`mobile-user-type-tab ${userType === "doctor" ? "active" : ""}`}
                  onClick={() => handleUserTypeChange("doctor")}
                  disabled={isSliding}
                >
                  Doctor Sign In
                </button>
              </div>
              
              {/* Toggle Buttons - Only Patient and Doctor Login */}
              <div
                className="toggle-buttons-container d-flex mb-4 rounded-3 p-1"
                style={{ backgroundColor: "#f8f9fa" }}
              >
                <button
                  type="button"
                  className={`btn flex-fill py-2 rounded-3 border-0 fw-medium ${
                    userType === "patient"
                      ? "text-white"
                      : "text-secondary bg-transparent"
                  }`}
                  style={{
                    backgroundColor:
                      userType === "patient" ? "#8C181B" : "transparent",
                  }}
                  onClick={() => setUserType("patient")}
                >
                  Patient Login
                </button>
                <button
                  type="button"
                  className={`btn flex-fill py-2 rounded-3 border-0 fw-medium ${
                    userType === "doctor"
                      ? "text-white"
                      : "text-secondary bg-transparent"
                  }`}
                  style={{
                    backgroundColor:
                      userType === "doctor" ? "#8C181B" : "transparent",
                  }}
                  onClick={() => setUserType("doctor")}
                >
                  Doctor Login
                </button>
              </div>

              <h2
                className="user-type-title mb-4 fw-medium"
                style={{ color: "black", fontSize: "2rem" }}
              >
                {userType === "patient" ? "Patient Sign In" : "Doctor Sign In"}
              </h2>
              {/* Display submit error */}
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

              <div 
                className={`form-content-wrapper ${
                  slideDirection === "enter" ? "form-slide-enter" : 
                  slideDirection === "exit" ? "form-slide-exit" : ""
                }`}
              >
              <form onSubmit={handleSubmit}>
                <div className="mb-3 mobile-input-group">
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
                  <div className="position-relative">
                    <Image
                      src="/images/signinuser.svg"
                      alt="User"
                      width={18}
                      height={18}
                      className="input-icon mobile-input-icon"
                      style={{
                        position: "absolute",
                        left: "15px",
                        top: "50%",
                        transform: "translateY(-50%)",
                        zIndex: 1,
                      }}
                    />
                    <input
                      type="email"
                      className={`form-control mobile-input-field py-3 rounded-3 border ${errors.email ? "border-danger" : "border-secondary"}`}
                      id="email"
                      name="email"
                      value={formData.email}
                      onChange={handleInputChange}
                      placeholder="Username"
                      style={{
                        boxShadow: "none",
                        paddingLeft: "50px",
                        paddingRight: "16px",
                      }}
                    />
                  </div>
                  {errors.email && (
                    <small className="text-danger">{errors.email}</small>
                  )}
                </div>
                <div className="mb-4 mobile-input-group">
                  <label
                    htmlFor="password"
                    className="form-label fw-medium"
                    style={{ color: "black", fontSize: "18px" }}
                  >
                    Password
                  </label>
                  <div className="position-relative">
                    <Image
                      src="/images/passwordicon.svg"
                      alt="Lock"
                      width={18}
                      height={18}
                      className="input-icon mobile-input-icon"
                      style={{
                        position: "absolute",
                        left: "15px",
                        top: "50%",
                        transform: "translateY(-50%)",
                        zIndex: 1,
                      }}
                    />
                    <input
                      type={showPassword ? "text" : "password"}
                      className={`form-control mobile-input-field py-3 rounded-3 border ${errors.password ? "border-danger" : "border-secondary"}`}
                      id="password"
                      name="password"
                      value={formData.password}
                      onChange={handleInputChange}
                      placeholder="Password"
                      style={{
                        boxShadow: "none",
                        paddingLeft: "50px",
                        paddingRight: "50px",
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="btn border-0 p-0 position-absolute password-toggle mobile-password-toggle"
                      style={{
                        right: "15px",
                        top: "50%",
                        transform: "translateY(-50%)",
                        background: "transparent",
                        fontSize: "18px",
                        color: "#6c757d",
                        zIndex: 1,
                      }}
                    >
                      {showPassword ? "👁️" : "👁️‍🗨️"}
                    </button>
                  </div>
                  {errors.password && (
                    <small className="text-danger">{errors.password}</small>
                  )}
                </div>

                                <div className="d-flex justify-content-center">
                  <button
                    type="submit"
                    disabled={loading}
                    className="btn btn-login mobile-signin-btn text-white fw-medium rounded-3 w-50 py-3 border-0"
                    style={{
                      backgroundColor: loading ? "#6c757d" : "#8C181B",
                      opacity: loading ? 0.6 : 1,
                    }}
                  >
                    {loading
                      ? "Signing In..."
                      : `Sign In`}
                  </button>
                </div>
                                {/* Continue as Guest — a real, visible button, not a text link */}
                {userType === "patient" && (
                  <div className="d-flex mt-3">
                    <button
                      type="button"
                      onClick={() => router.push("/patient-dashboard?section=categories")}
                      className="fw-medium rounded-3 w-100 py-3"
                      style={{
                        backgroundColor: "#fff",
                        color: "#8C181B",
                        border: "2px solid #8C181B",
                      }}
                    >
                      Continue as Guest
                    </button>
                  </div>
                )}

                {/* Mobile Links Row */}
                <div className="mobile-links-row d-lg-none">
                  <Link
                    href={userType === "doctor" ? "/signup?type=doctor" : "/signup"}
                    style={{ color: "#000" }}
                  >
                    {userType === "doctor" ? "New doctor? Sign up here" : "Create An Account"}
                  </Link>
                  <span className="separator">|</span>
                  <button
                    type="button"
                    onClick={() => setShowForgotPassword(true)}
                    style={{ color: "#000" }}
                  >
                    Forgotten Password?
                  </button>
                </div>

                {/* Desktop Forgot Password Link */}
                {(userType === "patient" || userType === "doctor") && (
                  <div className="text-center mt-3 forgot-password-link d-none d-lg-block">
                    <button
                      type="button"
                      className="btn btn-link p-0 fw-medium"
                      style={{
                        color: "#8C181B",
                        textDecoration: "none",
                        fontSize: "0.95rem",
                      }}
                      onClick={() => setShowForgotPassword(true)}
                    >
                      Forgot Password?
                    </button>
                  </div>
                )}
                {userType === "patient" && (
                  <div className="mt-5 mobile-social-section">
                    <div
                      className="social-signin-title mb-2 fw-bold d-none d-lg-block"
                      style={{ fontSize: "18px", color: "black" }}
                    >
                      Sign In With Social Media
                    </div>
                    <div className="d-flex flex-column gap-3 align-items-center mt-4">
                      <button
                        type="button"
                        onClick={handleGoogleSignIn}
                        disabled={googleLoading}
                        className="btn btn-outline-secondary social-login-btn mobile-social-btn w-100 d-flex align-items-center justify-content-center py-2 px-4 rounded-3 bg-white"
                        style={{
                          color: "black",
                          borderColor: "black !important",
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
                        {googleLoading
                          ? "Signing in..."
                          : "CONTINUE WITH GOOGLE"}
                      </button>
                      <button
                        type="button"
                        onClick={handleAppleSignIn}
                        disabled={googleLoading}
                        className="btn btn-outline-secondary social-login-btn mobile-social-btn w-100 d-flex align-items-center justify-content-center py-2 px-4 rounded-3 bg-white"
                        style={{
                          color: "black",
                          borderColor: "black !important",
                          opacity: googleLoading ? 0.6 : 1,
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
                        {appleLoading ? "Signing in..." : "CONTINUE WITH APPLE"}
                      </button>
                    </div>
                  </div>
                )}
                {/* Desktop Sign Up Link */}
                {userType === "patient" && (
                  <div className="mt-5 d-none d-lg-block">
                    <p
                      className="signup-text mt-4 text-center"
                      style={{ color: "rgba(0, 0, 0, 1)", fontSize: "0.98rem" }}
                    >
                      Don't Have Account?{" "}
                      <Link
                        href="/signup"
                        className="fw-medium"
                        style={{ color: "rgba(140, 24, 27, 1)" }}
                      >
                        Sign Up
                      </Link>
                    </p>
                  
                  </div>
                )}
                {userType === "doctor" && (
                  <div className="mt-4 d-none d-lg-block">
                    <p
                      className="signup-text mt-4 text-center"
                      style={{ color: "rgba(0, 0, 0, 1)", fontSize: "0.98rem" }}
                    >
                      New doctor?{" "}
                      <Link
                        href="/signup?type=doctor"
                        className="fw-medium"
                        style={{ color: "rgba(140, 24, 27, 1)" }}
                      >
                        Sign up here
                      </Link>
                    </p>
                  </div>
                )}
              </form>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Forgot Password Modal */}
      {showForgotPassword && (
        <div
          className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center"
          style={{
            backgroundColor: "rgba(0, 0, 0, 0.5)",
            zIndex: 9999,
            backdropFilter: "blur(5px)",
          }}
        >
          <div
            className="bg-white rounded-4 p-4 mx-3"
            style={{
              maxWidth: "450px",
              width: "100%",
              boxShadow:
                "0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)",
            }}
          >
            <div className="d-flex justify-content-between align-items-center mb-4">
              <h4
                className="mb-0 fw-bold"
                style={{ color: "#8C181B", fontSize: "1.5rem" }}
              >
                Reset Password
              </h4>
              <button
                type="button"
                className="btn btn-link p-0 text-secondary"
                style={{ fontSize: "1.5rem", textDecoration: "none" }}
                onClick={() => {
                  setShowForgotPassword(false);
                  setForgotPasswordEmail("");
                  setForgotPasswordMessage("");
                }}
              >
                ×
              </button>
            </div>

            <p className="text-muted mb-4" style={{ fontSize: "0.95rem" }}>
              Enter your email address and we'll send you a link to reset your
              password.
            </p>

            {forgotPasswordMessage && (
              <div
                className={`alert ${forgotPasswordMessage.includes("sent") ? "alert-success" : "alert-danger"} mb-3`}
                style={{ fontSize: "0.9rem" }}
              >
                {forgotPasswordMessage}
              </div>
            )}

            <form onSubmit={handleForgotPassword}>
              <div className="mb-4">
                <label
                  htmlFor="forgotPasswordEmail"
                  className="form-label fw-medium mb-2"
                  style={{ color: "#333", fontSize: "0.95rem" }}
                >
                  Email Address
                </label>
                <input
                  type="email"
                  id="forgotPasswordEmail"
                  className="form-control px-4 py-3 rounded-3 border border-secondary"
                  value={forgotPasswordEmail}
                  onChange={(e) => setForgotPasswordEmail(e.target.value)}
                  placeholder="Enter your email address"
                  style={{
                    boxShadow: "none",
                    fontSize: "0.95rem",
                  }}
                  disabled={forgotPasswordLoading}
                />
              </div>

              <div className="d-flex gap-3">
                <button
                  type="button"
                  className="btn btn-outline-secondary flex-fill py-3 rounded-3 fw-medium"
                  style={{ fontSize: "0.95rem" }}
                  onClick={() => {
                    setShowForgotPassword(false);
                    setForgotPasswordEmail("");
                    setForgotPasswordMessage("");
                  }}
                  disabled={forgotPasswordLoading}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn text-white flex-fill py-3 rounded-3 fw-medium border-0"
                  style={{
                    backgroundColor: forgotPasswordLoading
                      ? "#6c757d"
                      : "#8C181B",
                    opacity: forgotPasswordLoading ? 0.6 : 1,
                    fontSize: "0.95rem",
                  }}
                  disabled={forgotPasswordLoading}
                >
                  {forgotPasswordLoading ? "Sending..." : "Send Reset Email"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <LoginContent />
    </Suspense>
  );
}