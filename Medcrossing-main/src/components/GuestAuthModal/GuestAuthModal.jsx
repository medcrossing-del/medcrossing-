"use client";
import React, { useEffect, useState } from "react";
import { getAuth, signInWithPopup, GoogleAuthProvider } from "firebase/auth";
import {
  signInUser,
  signUpUser,
  signInWithSocialProvider,
} from "../../lib/auth";
import { useNotification } from "../../hooks/useNotification";
import { getOrCreateAnonId, migrateAnonTourState } from "../../hooks/useOnboardingTour";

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

const splitName = (fullName = "") => {
  const parts = String(fullName).trim().split(/\s+/).filter(Boolean);
  return {
    firstName: parts[0] || "",
    lastName: parts.slice(1).join(" ") || "",
  };
};

const COUNTRY_CODES = [
  { code: "+92", label: "🇵🇰 +92" },
  { code: "+1", label: "🇺🇸 +1" },
  { code: "+44", label: "🇬🇧 +44" },
  { code: "+971", label: "🇦🇪 +971" },
  { code: "+91", label: "🇮🇳 +91" },
];

/**
 * Inline login / signup modal used to gate a "crucial" action (booking an
 * appointment) for guests, without losing whatever they'd already filled in.
 *
 * - `prefill` carries whatever the guest already typed into the booking form
 *   (name, age, gender, email, phone) so they don't have to retype it.
 * - `onAuthenticated(userData)` fires once we have a real, logged-in patient
 *   session (localStorage already written), so the caller can resume the
 *   booking exactly where it left off.
 */
const GuestAuthModal = ({
  isOpen,
  onClose,
  onAuthenticated,
  contextMessage = "Log in or create a free account to confirm your booking.",
  prefill = {},
}) => {
  const notify = useNotification();
  const [mode, setMode] = useState("login"); // 'login' | 'signup'
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [signupNotice, setSignupNotice] = useState("");

  const { firstName: prefillFirst, lastName: prefillLast } = splitName(
    prefill.patientName || prefill.fullName || "",
  );

  const [loginForm, setLoginForm] = useState({ email: "", password: "" });
  const [signupForm, setSignupForm] = useState({
    firstName: "",
    lastName: "",
    username: "",
    age: "",
    gender: "",
    email: "",
    phone: "",
    countryCode: "+92",
    password: "",
  });

  // Re-prime the forms with whatever the guest already entered every time
  // the modal opens (they may have edited the booking form since last time).
  useEffect(() => {
    if (!isOpen) return;

    setErrors({});
    setSignupNotice("");
    setLoginForm((prev) => ({
      ...prev,
      email: prefill.email || prev.email,
    }));
    setSignupForm((prev) => ({
      ...prev,
      firstName: prefillFirst || prev.firstName,
      lastName: prefillLast || prev.lastName,
      age: prefill.age || prev.age,
      gender: prefill.gender || prev.gender,
      email: prefill.email || prev.email,
      phone: prefill.phone || prev.phone,
      username:
        prev.username ||
        (prefill.email ? prefill.email.split("@")[0] : ""),
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  if (!isOpen) return null;

  const persistSession = (userData, firebaseUser) => {
    localStorage.setItem("userData", JSON.stringify(userData));
    localStorage.setItem(
      "firebaseUser",
      JSON.stringify({
        uid: firebaseUser.uid,
        email: firebaseUser.email,
      }),
    );

    // If this guest already saw the patient-dashboard onboarding tour on
    // this device, carry that over to their new account so it doesn't
    // show again right after they sign up.
    const anonId = getOrCreateAnonId();
    if (anonId) {
      migrateAnonTourState(
        `medcrossing_tour_patient_dashboard_v1_guest_${anonId}`,
        `medcrossing_tour_patient_dashboard_v1_${firebaseUser.uid || userData.email}`,
      );
    }

    // Let the rest of the app (Navbar/layout dashboard-state listeners) know.
    window.dispatchEvent(new Event("storage"));
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    if (loading || googleLoading) return;

    if (!loginForm.email.trim() || !loginForm.password) {
      setErrors({ login: "Please enter your email and password." });
      return;
    }

    setLoading(true);
    setErrors({});

    try {
      const result = await signInUser(
        loginForm.email.trim(),
        loginForm.password,
        "patient",
      );

      if (!result.success) {
        setErrors({ login: result.error || "Invalid email or password." });
        setLoading(false);
        return;
      }

      if (
        !result.firebaseUser.emailVerified &&
        result.firebaseUser.providerData[0]?.providerId === "password"
      ) {
        setErrors({
          login:
            "Please verify your email first. Check your inbox for the verification link.",
        });
        setLoading(false);
        return;
      }

      persistSession(result.user, result.firebaseUser);
      notify.loginSuccess(result.user?.name || result.user?.email);
      onAuthenticated?.(result.user);
    } catch (error) {
      console.error("Guest modal login error:", error);
      setErrors({ login: "Something went wrong. Please try again." });
    } finally {
      setLoading(false);
    }
  };

  const handleSignupSubmit = async (e) => {
    e.preventDefault();
    if (loading || googleLoading) return;

    const required = [
      "firstName",
      "lastName",
      "username",
      "age",
      "gender",
      "email",
      "phone",
      "password",
    ];
    const missing = required.filter((field) => !String(signupForm[field] || "").trim());
    if (missing.length > 0) {
      setErrors({ signup: "Please fill in all fields to create your account." });
      return;
    }

    setLoading(true);
    setErrors({});
    setSignupNotice("");

    try {
      const result = await signUpUser({
        ...signupForm,
        userType: "patient",
      });

      if (!result.success) {
        setErrors({ signup: result.error || "Could not create your account." });
        setLoading(false);
        return;
      }

      // Email/password signups require verification before they can log in
      // (same rule the full signup page follows) — we can't auto-resume the
      // booking yet, but the booking data stays saved in localStorage so
      // they land straight back on payment once they verify and log in.
      setSignupNotice(
        "Account created! Check your inbox for a verification link, then log in here to confirm your booking.",
      );
      setMode("login");
      setLoginForm((prev) => ({ ...prev, email: signupForm.email }));
    } catch (error) {
      console.error("Guest modal signup error:", error);
      setErrors({ signup: "Something went wrong. Please try again." });
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleContinue = async () => {
    if (loading || googleLoading) return;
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
        userType: "patient",
        emailVerified: user.emailVerified,
      };

      const socialResult = await signInWithSocialProvider(socialUserData, "patient");
      if (!socialResult.success) {
        throw new Error(socialResult.error || "Google sign-in failed.");
      }

      const persistedUser = {
        ...socialResult.user,
        ...socialUserData,
        uid: user.uid,
        email: user.email || socialResult.user?.email || "",
      };

      persistSession(persistedUser, user);
      notify.loginSuccess(persistedUser.firstName || persistedUser.email);
      onAuthenticated?.(persistedUser);
    } catch (error) {
      console.error("Guest modal Google sign-in error:", error);
      setErrors({
        login: error.message || "Google sign-in failed. Please try again.",
      });
    } finally {
      setGoogleLoading(false);
    }
  };

  const inputStyle = {
    width: "100%",
    padding: "10px 12px",
    borderRadius: "8px",
    border: "1px solid #dee2e6",
    fontFamily: "Gilroy-Regular, sans-serif",
    fontSize: "14px",
    marginBottom: "10px",
  };

  const labelStyle = {
    fontFamily: "Gilroy-Medium, sans-serif",
    fontSize: "13px",
    color: "#495057",
    marginBottom: "4px",
    display: "block",
  };

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: "rgba(0, 0, 0, 0.6)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 10000,
        padding: "16px",
      }}
      onClick={onClose}
    >
      <div
        style={{
          backgroundColor: "#fff",
          borderRadius: "16px",
          padding: "28px",
          maxWidth: "440px",
          width: "100%",
          maxHeight: "90vh",
          overflowY: "auto",
          boxShadow: "0 20px 60px rgba(0,0,0,0.2)",
          position: "relative",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          aria-label="Close"
          style={{
            position: "absolute",
            top: "16px",
            right: "16px",
            background: "none",
            border: "none",
            fontSize: "20px",
            color: "#6c757d",
            cursor: "pointer",
            lineHeight: 1,
          }}
        >
          ×
        </button>

        <h4
          style={{
            fontFamily: "Gilroy-Bold, sans-serif",
            color: "#232323",
            marginBottom: "6px",
            paddingRight: "24px",
          }}
        >
          {mode === "login" ? "Log in to continue" : "Create your account"}
        </h4>
        <p
          style={{
            fontFamily: "Gilroy-Regular, sans-serif",
            fontSize: "13.5px",
            color: "#6c757d",
            marginBottom: "18px",
          }}
        >
          {contextMessage}
        </p>

        {signupNotice && (
          <div
            style={{
              backgroundColor: "#e7f5ec",
              color: "#1e6b3c",
              border: "1px solid #b9e4c9",
              borderRadius: "8px",
              padding: "10px 12px",
              fontSize: "13px",
              marginBottom: "14px",
              fontFamily: "Gilroy-Regular, sans-serif",
            }}
          >
            {signupNotice}
          </div>
        )}

        <button
          type="button"
          onClick={handleGoogleContinue}
          disabled={loading || googleLoading}
          style={{
            width: "100%",
            padding: "10px",
            borderRadius: "8px",
            border: "1px solid #dee2e6",
            backgroundColor: "#fff",
            fontFamily: "Gilroy-Medium, sans-serif",
            fontSize: "14px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "8px",
            cursor: googleLoading ? "wait" : "pointer",
            marginBottom: "14px",
            opacity: googleLoading ? 0.7 : 1,
          }}
        >
          <img src="/images/google.svg" alt="" width={18} height={18} onError={(e) => (e.target.style.display = "none")} />
          {googleLoading ? "Connecting..." : "Continue with Google"}
        </button>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
            margin: "10px 0 16px",
            color: "#adb5bd",
            fontSize: "12px",
          }}
        >
          <div style={{ flex: 1, height: "1px", backgroundColor: "#e9ecef" }} />
          or
          <div style={{ flex: 1, height: "1px", backgroundColor: "#e9ecef" }} />
        </div>

        {mode === "login" ? (
          <form onSubmit={handleLoginSubmit}>
            <label style={labelStyle}>Email</label>
            <input
              type="email"
              style={inputStyle}
              value={loginForm.email}
              onChange={(e) =>
                setLoginForm((prev) => ({ ...prev, email: e.target.value }))
              }
              placeholder="you@example.com"
            />
            <label style={labelStyle}>Password</label>
            <input
              type="password"
              style={inputStyle}
              value={loginForm.password}
              onChange={(e) =>
                setLoginForm((prev) => ({ ...prev, password: e.target.value }))
              }
              placeholder="••••••••"
            />
            {errors.login && (
              <div style={{ color: "#c0392b", fontSize: "12.5px", marginBottom: "10px" }}>
                {errors.login}
              </div>
            )}
            <button
              type="submit"
              disabled={loading || googleLoading}
              style={{
                width: "100%",
                padding: "11px",
                borderRadius: "8px",
                border: "none",
                backgroundColor: "#8C181B",
                color: "#fff",
                fontFamily: "Gilroy-Medium, sans-serif",
                fontSize: "14px",
                cursor: loading ? "wait" : "pointer",
                opacity: loading ? 0.8 : 1,
              }}
            >
              {loading ? "Logging in..." : "Log In & Continue Booking"}
            </button>
            <p style={{ textAlign: "center", fontSize: "13px", marginTop: "14px", color: "#6c757d" }}>
              New here?{" "}
              <button
                type="button"
                onClick={() => setMode("signup")}
                style={{ background: "none", border: "none", color: "#8C181B", fontWeight: 600, cursor: "pointer" }}
              >
                Create an account
              </button>
            </p>
          </form>
        ) : (
          <form onSubmit={handleSignupSubmit}>
            <div style={{ display: "flex", gap: "10px" }}>
              <div style={{ flex: 1 }}>
                <label style={labelStyle}>First name</label>
                <input
                  style={inputStyle}
                  value={signupForm.firstName}
                  onChange={(e) =>
                    setSignupForm((prev) => ({ ...prev, firstName: e.target.value }))
                  }
                />
              </div>
              <div style={{ flex: 1 }}>
                <label style={labelStyle}>Last name</label>
                <input
                  style={inputStyle}
                  value={signupForm.lastName}
                  onChange={(e) =>
                    setSignupForm((prev) => ({ ...prev, lastName: e.target.value }))
                  }
                />
              </div>
            </div>

            <label style={labelStyle}>Username</label>
            <input
              style={inputStyle}
              value={signupForm.username}
              onChange={(e) =>
                setSignupForm((prev) => ({ ...prev, username: e.target.value }))
              }
            />

            <div style={{ display: "flex", gap: "10px" }}>
              <div style={{ flex: 1 }}>
                <label style={labelStyle}>Age</label>
                <input
                  type="number"
                  style={inputStyle}
                  value={signupForm.age}
                  onChange={(e) =>
                    setSignupForm((prev) => ({ ...prev, age: e.target.value }))
                  }
                />
              </div>
              <div style={{ flex: 1 }}>
                <label style={labelStyle}>Gender</label>
                <select
                  style={inputStyle}
                  value={signupForm.gender}
                  onChange={(e) =>
                    setSignupForm((prev) => ({ ...prev, gender: e.target.value }))
                  }
                >
                  <option value="">Select</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                </select>
              </div>
            </div>

            <label style={labelStyle}>Email</label>
            <input
              type="email"
              style={inputStyle}
              value={signupForm.email}
              onChange={(e) =>
                setSignupForm((prev) => ({ ...prev, email: e.target.value }))
              }
            />

            <label style={labelStyle}>Phone</label>
            <div style={{ display: "flex", gap: "8px" }}>
              <select
                style={{ ...inputStyle, width: "auto", flex: "0 0 100px" }}
                value={signupForm.countryCode}
                onChange={(e) =>
                  setSignupForm((prev) => ({ ...prev, countryCode: e.target.value }))
                }
              >
                {COUNTRY_CODES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
              <input
                style={{ ...inputStyle, flex: 1 }}
                value={signupForm.phone}
                onChange={(e) =>
                  setSignupForm((prev) => ({ ...prev, phone: e.target.value }))
                }
                placeholder="3001234567"
              />
            </div>

            <label style={labelStyle}>Password</label>
            <input
              type="password"
              style={inputStyle}
              value={signupForm.password}
              onChange={(e) =>
                setSignupForm((prev) => ({ ...prev, password: e.target.value }))
              }
              placeholder="At least 10 characters"
            />

            {errors.signup && (
              <div style={{ color: "#c0392b", fontSize: "12.5px", marginBottom: "10px" }}>
                {errors.signup}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || googleLoading}
              style={{
                width: "100%",
                padding: "11px",
                borderRadius: "8px",
                border: "none",
                backgroundColor: "#8C181B",
                color: "#fff",
                fontFamily: "Gilroy-Medium, sans-serif",
                fontSize: "14px",
                cursor: loading ? "wait" : "pointer",
                opacity: loading ? 0.8 : 1,
                marginTop: "4px",
              }}
            >
              {loading ? "Creating account..." : "Create Account"}
            </button>
            <p style={{ textAlign: "center", fontSize: "13px", marginTop: "14px", color: "#6c757d" }}>
              Already have an account?{" "}
              <button
                type="button"
                onClick={() => setMode("login")}
                style={{ background: "none", border: "none", color: "#8C181B", fontWeight: 600, cursor: "pointer" }}
              >
                Log in
              </button>
            </p>
          </form>
        )}
      </div>
    </div>
  );
};

export default GuestAuthModal;