"use client";
import React, { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { DotLottieReact } from "@lottiefiles/dotlottie-react";
import SuccessMessage from "../../components/SuccessMessage/SuccessMessage";
import { useSuccessMessage } from "../../hooks/useSuccessMessage";

export default function AdminLoginPage() {
  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const { successMessage, showSuccessMessage, hideSuccessMessage } = useSuccessMessage();
  const router = useRouter();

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
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      const result = await response.json();

      if (response.ok && result.success) {
        // Store admin data in localStorage
        const adminData = {
          email: result.email,
          userType: "admin",
          firstName: "Admin",
          lastName: "User",
          uid: "admin_uid"
        };

        localStorage.setItem("userData", JSON.stringify(adminData));
        localStorage.setItem("isAdmin", "true");

        // Instant redirect to admin dashboard
        router.push("/admin-dashboard");
      } else {
        setErrors({ submit: result.error || "Invalid admin credentials" });
      }
    } catch (error) {
      console.error("Admin login error:", error);
      setErrors({
        submit: "An error occurred during login. Please try again.",
      });
    } finally {
      setLoading(false);
    }
  };

  const styles = {
    heading: {
      fontFamily: "Gilroy-Bold, sans-serif",
    },
    subheading: {
      fontFamily: "Gilroy-Medium, sans-serif",
    }
  };

  return (
    <>
      <SuccessMessage
        message={successMessage.message}
        isVisible={successMessage.isVisible}
        onClose={hideSuccessMessage}
      />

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
                    Welcome To{" "}
                  </h2>
                  <h2
                    className="h3 mt-4 mb-4 fw-bold ms-2"
                    style={{ color: "#8C181B" }}
                  >
                    Medcrossing
                  </h2>
                </div>
                {/* Login Page Illustration */}
                <div className="my-4" style={{ position: "relative" }}>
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
                        margin: "0 auto",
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
                    className="center"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Right Column - Admin Login Form */}
          <div className="col-lg-6 d-flex justify-content-center p-5 mt-5">
            <div className="w-100" style={{ maxWidth: "400px" }}>
              <h2
                className="mb-4 fw-medium"
                style={{ color: "black", fontSize: "2rem", ...styles.heading }}
              >
                Admin Sign In
              </h2>

              {/* Display submit error */}
              {errors.submit && (
                <div className="alert alert-danger" role="alert">
                  {errors.submit}
                </div>
              )}

              <form onSubmit={handleSubmit}>
                <div className="mb-3">
                  <label
                    htmlFor="email"
                    className="form-label fw-medium"
                    style={{
                      color: "black",
                      fontSize: "18px",
                      ...styles.subheading,
                    }}
                  >
                    Email Address
                  </label>
                  <input
                    type="email"
                    className={`form-control px-4 py-3 rounded-3 border ${errors.email ? "border-danger" : "border-secondary"}`}
                    id="email"
                    name="email"
                    value={formData.email}
                    onChange={handleInputChange}
                    placeholder="Enter admin email address"
                    style={{ boxShadow: "none" }}
                  />
                  {errors.email && (
                    <small className="text-danger">{errors.email}</small>
                  )}
                </div>

                <div className="mb-4">
                  <label
                    htmlFor="password"
                    className="form-label fw-medium"
                    style={{ color: "black", fontSize: "18px", ...styles.subheading }}
                  >
                    Password
                  </label>
                  <div className="position-relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      className={`form-control px-4 py-3 pe-5 rounded-3 border ${errors.password ? "border-danger" : "border-secondary"}`}
                      id="password"
                      name="password"
                      value={formData.password}
                      onChange={handleInputChange}
                      placeholder="Enter admin password"
                      style={{ boxShadow: "none" }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="btn p-0 border-0 bg-transparent position-absolute"
                      style={{ right: "16px", top: "50%", transform: "translateY(-50%)", color: "#6B7280" }}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? (
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                          <path d="M3 3L21 21" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                          <path d="M10.5859 10.5864C10.2108 10.9615 10 11.4702 10 12.0005C10 12.5308 10.2108 13.0395 10.5859 13.4146C10.961 13.7898 11.4697 14.0005 12 14.0005C12.5303 14.0005 13.039 13.7898 13.4141 13.4146" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                          <path d="M9.87868 5.09082C10.5692 4.89471 11.2819 4.79549 12 4.79549C16.5 4.79549 20.27 8.65709 21 12.0005C20.7068 13.3386 20.0473 14.5682 19.0955 15.5535" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                          <path d="M6.90625 6.90576C4.76115 8.23512 3.3682 10.2698 3 12.0005C3.73 15.3439 7.5 19.2055 12 19.2055C13.7307 19.2055 15.3468 18.6353 16.7195 17.6577" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      ) : (
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                          <path d="M1.875 12C2.90625 8.53125 6.09375 5.25 12 5.25C17.9062 5.25 21.0938 8.53125 22.125 12C21.0938 15.4688 17.9062 18.75 12 18.75C6.09375 18.75 2.90625 15.4688 1.875 12Z" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                          <path d="M12 14.25C13.2426 14.25 14.25 13.2426 14.25 12C14.25 10.7574 13.2426 9.75 12 9.75C10.7574 9.75 9.75 10.7574 9.75 12C9.75 13.2426 10.7574 14.25 12 14.25Z" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                    </button>
                  </div>
                  {errors.password && (
                    <small className="text-danger">{errors.password}</small>
                  )}
                </div>

                <div className="d-flex">
                  <button
                    type="submit"
                    disabled={loading}
                    className="btn text-white fw-medium rounded-3 w-100 py-3 border-0"
                    style={{
                      backgroundColor: loading ? "#6c757d" : "#8C181B",
                      opacity: loading ? 0.6 : 1,
                      ...styles.subheading,
                    }}
                  >
                    {loading ? "Signing In..." : "Login as Admin"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}