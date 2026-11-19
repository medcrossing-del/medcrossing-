
"use client";
import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { sendPasswordReset } from "../../lib/auth";

const ForgotPassword = () => {
  const [email, setEmail] = useState("");
  const [userType, setUserType] = useState("patient");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage("");
    setError("");

    if (!email) {
      setError("Please enter your email address");
      setLoading(false);
      return;
    }

    try {
      const result = await sendPasswordReset(email);
      if (result.success) {
        setMessage(result.message);
      } else {
        setError(result.error);
      }
    } catch (error) {
      setError("An unexpected error occurred. Please try again.");
    }

    setLoading(false);
  };

  const styles = {
    container: {
      minHeight: "100vh",
      background: "linear-gradient(135deg, #8C181B 0%, #B91C3F 100%)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: "20px",
      fontFamily: "Gilroy-Regular, sans-serif"
    },
    card: {
      backgroundColor: "#ffffff",
      borderRadius: "20px",
      padding: "40px",
      boxShadow: "0 20px 60px rgba(0, 0, 0, 0.1)",
      width: "100%",
      maxWidth: "500px",
      textAlign: "center"
    },
    logo: {
      marginBottom: "30px"
    },
    title: {
      fontSize: "28px",
      fontWeight: "600",
      color: "#8C181B",
      marginBottom: "10px",
      fontFamily: "Gilroy-Bold, sans-serif"
    },
    subtitle: {
      fontSize: "16px",
      color: "#666",
      marginBottom: "30px",
      fontFamily: "Gilroy-Regular, sans-serif"
    },
    form: {
      display: "flex",
      flexDirection: "column",
      gap: "20px"
    },
    inputGroup: {
      textAlign: "left"
    },
    label: {
      fontSize: "14px",
      fontWeight: "500",
      color: "#333",
      marginBottom: "8px",
      display: "block",
      fontFamily: "Gilroy-Medium, sans-serif"
    },
    input: {
      width: "100%",
      padding: "15px",
      border: "2px solid #e0e0e0",
      borderRadius: "10px",
      fontSize: "16px",
      outline: "none",
      transition: "border-color 0.3s ease",
      fontFamily: "Gilroy-Regular, sans-serif"
    },
    select: {
      width: "100%",
      padding: "15px",
      border: "2px solid #e0e0e0",
      borderRadius: "10px",
      fontSize: "16px",
      outline: "none",
      backgroundColor: "#fff",
      cursor: "pointer",
      fontFamily: "Gilroy-Regular, sans-serif"
    },
    button: {
      backgroundColor: "#8C181B",
      color: "white",
      border: "none",
      borderRadius: "10px",
      padding: "15px 30px",
      fontSize: "16px",
      fontWeight: "600",
      cursor: "pointer",
      transition: "all 0.3s ease",
      fontFamily: "Gilroy-Bold, sans-serif"
    },
    buttonDisabled: {
      backgroundColor: "#ccc",
      cursor: "not-allowed"
    },
    message: {
      padding: "15px",
      borderRadius: "8px",
      fontSize: "14px",
      fontWeight: "500",
      fontFamily: "Gilroy-Medium, sans-serif"
    },
    successMessage: {
      backgroundColor: "#d4edda",
      color: "#155724",
      border: "1px solid #c3e6cb"
    },
    errorMessage: {
      backgroundColor: "#f8d7da",
      color: "#721c24",
      border: "1px solid #f5c6cb"
    },
    backLink: {
      color: "#8C181B",
      textDecoration: "none",
      fontSize: "14px",
      fontWeight: "500",
      marginTop: "20px",
      display: "inline-block",
      fontFamily: "Gilroy-Medium, sans-serif"
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <div style={styles.logo}>
          <Image
            src="/images/loginlogo.svg"
            alt="MedCrossing Logo"
            width={180}
            height={60}
          />
        </div>

        <h1 style={styles.title}>Forgot Password</h1>
        <p style={styles.subtitle}>
          Enter your email address and we'll send you a link to reset your password
        </p>

        {message && (
          <div style={{...styles.message, ...styles.successMessage}}>
            {message}
          </div>
        )}

        {error && (
          <div style={{...styles.message, ...styles.errorMessage}}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={styles.form}>
          <div style={styles.inputGroup}>
            <label style={styles.label}>Account Type</label>
            <select
              value={userType}
              onChange={(e) => setUserType(e.target.value)}
              style={styles.select}
              required
            >
              <option value="patient">Patient</option>
              <option value="doctor">Doctor</option>
            </select>
          </div>

          <div style={styles.inputGroup}>
            <label style={styles.label}>Email Address</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email address"
              style={styles.input}
              onFocus={(e) => e.target.style.borderColor = "#8C181B"}
              onBlur={(e) => e.target.style.borderColor = "#e0e0e0"}
              required
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            style={{
              ...styles.button,
              ...(loading ? styles.buttonDisabled : {})
            }}
            onMouseEnter={(e) => {
              if (!loading) e.target.style.backgroundColor = "#7a1719";
            }}
            onMouseLeave={(e) => {
              if (!loading) e.target.style.backgroundColor = "#8C181B";
            }}
          >
            {loading ? "Sending Reset Link..." : "Send Reset Link"}
          </button>
        </form>

        <Link href="/login" style={styles.backLink}>
          ← Back to Login
        </Link>
      </div>
    </div>
  );
};

export default ForgotPassword;
