
"use client";
import React, { useState } from "react";
import { changePassword } from "../../lib/auth";

const ChangePasswordModal = ({ isOpen, onClose, styles }) => {
  const [formData, setFormData] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: ""
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showPasswords, setShowPasswords] = useState({
    current: false,
    new: false,
    confirm: false
  });

  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
    // Clear errors when user starts typing
    if (error) setError("");
    if (success) setSuccess("");
  };

  const togglePasswordVisibility = (field) => {
    setShowPasswords(prev => ({
      ...prev,
      [field]: !prev[field]
    }));
  };

  const validateForm = () => {
    if (!formData.currentPassword) {
      setError("Please enter your current password");
      return false;
    }
    if (!formData.newPassword) {
      setError("Please enter a new password");
      return false;
    }
    if (formData.newPassword.length < 6) {
      setError("New password must be at least 6 characters long");
      return false;
    }
    if (formData.newPassword !== formData.confirmPassword) {
      setError("New passwords do not match");
      return false;
    }
    if (formData.currentPassword === formData.newPassword) {
      setError("New password must be different from current password");
      return false;
    }
    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!validateForm()) return;
    
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const result = await changePassword(formData.currentPassword, formData.newPassword);
      
      if (result.success) {
        setSuccess(result.message);
        setFormData({
          currentPassword: "",
          newPassword: "",
          confirmPassword: ""
        });
        
        // Close modal after 2 seconds
        setTimeout(() => {
          onClose();
          setSuccess("");
        }, 2000);
      } else {
        setError(result.error);
      }
    } catch (error) {
      setError("An unexpected error occurred. Please try again.");
    }
    
    setLoading(false);
  };

  const handleClose = () => {
    setFormData({
      currentPassword: "",
      newPassword: "",
      confirmPassword: ""
    });
    setError("");
    setSuccess("");
    setShowPasswords({
      current: false,
      new: false,
      confirm: false
    });
    onClose();
  };

  if (!isOpen) return null;

  const modalStyles = {
    overlay: {
      position: "fixed",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: "rgba(0, 0, 0, 0.7)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      zIndex: 2000,
      padding: "20px"
    },
    modal: {
      backgroundColor: "white",
      borderRadius: "12px",
      padding: "30px",
      maxWidth: "500px",
      width: "100%",
      maxHeight: "90vh",
      overflowY: "auto",
      position: "relative",
      boxShadow: "0 20px 60px rgba(0, 0, 0, 0.1)"
    },
    closeButton: {
      position: "absolute",
      top: "20px",
      right: "20px",
      background: "none",
      border: "none",
      fontSize: "24px",
      cursor: "pointer",
      color: "#999",
      padding: "5px",
      borderRadius: "50%",
      width: "35px",
      height: "35px",
      display: "flex",
      alignItems: "center",
      justifyContent: "center"
    },
    title: {
      fontSize: "24px",
      fontWeight: "600",
      color: "#8C181B",
      margin: "0 0 10px 0",
      ...styles?.bold
    },
    subtitle: {
      fontSize: "14px",
      color: "#666",
      margin: "0 0 25px 0",
      ...styles?.subheading
    },
    form: {
      display: "flex",
      flexDirection: "column",
      gap: "20px"
    },
    inputGroup: {
      display: "flex",
      flexDirection: "column"
    },
    label: {
      fontSize: "14px",
      fontWeight: "500",
      color: "#333",
      marginBottom: "8px",
      ...styles?.subheading
    },
    passwordContainer: {
      position: "relative",
      display: "flex",
      alignItems: "center"
    },
    input: {
      width: "100%",
      padding: "12px 45px 12px 15px",
      border: "1px solid #ddd",
      borderRadius: "8px",
      fontSize: "14px",
      outline: "none",
      transition: "border-color 0.3s ease",
      fontFamily: "Gilroy-Regular, sans-serif",
      ...styles?.subheading
    },
    eyeButton: {
      position: "absolute",
      right: "15px",
      background: "none",
      border: "none",
      cursor: "pointer",
      color: "#666",
      fontSize: "14px",
      padding: "5px"
    },
    message: {
      padding: "12px",
      borderRadius: "8px",
      fontSize: "14px",
      fontWeight: "500",
      ...styles?.subheading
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
    buttonGroup: {
      display: "flex",
      gap: "15px",
      marginTop: "10px"
    },
    button: {
      flex: 1,
      padding: "12px 20px",
      borderRadius: "8px",
      fontSize: "14px",
      fontWeight: "500",
      cursor: "pointer",
      transition: "all 0.3s ease",
      fontFamily: "Gilroy-Regular, sans-serif",
      ...styles?.subheading
    },
    primaryButton: {
      backgroundColor: "#8C181B",
      color: "white",
      border: "none"
    },
    secondaryButton: {
      backgroundColor: "#f8f9fa",
      color: "#333",
      border: "1px solid #ddd"
    },
    disabledButton: {
      backgroundColor: "#6c757d",
      cursor: "not-allowed",
      opacity: 0.6
    }
  };

  return (
    <div style={modalStyles.overlay} onClick={handleClose}>
      <div style={modalStyles.modal} onClick={(e) => e.stopPropagation()}>
        <button
          onClick={handleClose}
          style={modalStyles.closeButton}
          onMouseEnter={(e) => e.target.style.backgroundColor = "#f0f0f0"}
          onMouseLeave={(e) => e.target.style.backgroundColor = "transparent"}
        >
          ×
        </button>

        <h2 style={modalStyles.title}>Change Password</h2>
        <p style={modalStyles.subtitle}>
          Please enter your current password and choose a new password
        </p>

        {success && (
          <div style={{...modalStyles.message, ...modalStyles.successMessage}}>
            {success}
          </div>
        )}

        {error && (
          <div style={{...modalStyles.message, ...modalStyles.errorMessage}}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={modalStyles.form}>
          <div style={modalStyles.inputGroup}>
            <label style={modalStyles.label}>Current Password</label>
            <div style={modalStyles.passwordContainer}>
              <input
                type={showPasswords.current ? "text" : "password"}
                value={formData.currentPassword}
                onChange={(e) => handleInputChange("currentPassword", e.target.value)}
                placeholder="Enter your current password"
                style={modalStyles.input}
                onFocus={(e) => e.target.style.borderColor = "#8C181B"}
                onBlur={(e) => e.target.style.borderColor = "#ddd"}
                disabled={loading}
              />
              <button
                type="button"
                onClick={() => togglePasswordVisibility("current")}
                style={modalStyles.eyeButton}
              >
                {showPasswords.current ? "👁️" : "👁️‍🗨️"}
              </button>
            </div>
          </div>

          <div style={modalStyles.inputGroup}>
            <label style={modalStyles.label}>New Password</label>
            <div style={modalStyles.passwordContainer}>
              <input
                type={showPasswords.new ? "text" : "password"}
                value={formData.newPassword}
                onChange={(e) => handleInputChange("newPassword", e.target.value)}
                placeholder="Enter your new password"
                style={modalStyles.input}
                onFocus={(e) => e.target.style.borderColor = "#8C181B"}
                onBlur={(e) => e.target.style.borderColor = "#ddd"}
                disabled={loading}
              />
              <button
                type="button"
                onClick={() => togglePasswordVisibility("new")}
                style={modalStyles.eyeButton}
              >
                {showPasswords.new ? "👁️" : "👁️‍🗨️"}
              </button>
            </div>
          </div>

          <div style={modalStyles.inputGroup}>
            <label style={modalStyles.label}>Confirm New Password</label>
            <div style={modalStyles.passwordContainer}>
              <input
                type={showPasswords.confirm ? "text" : "password"}
                value={formData.confirmPassword}
                onChange={(e) => handleInputChange("confirmPassword", e.target.value)}
                placeholder="Confirm your new password"
                style={modalStyles.input}
                onFocus={(e) => e.target.style.borderColor = "#8C181B"}
                onBlur={(e) => e.target.style.borderColor = "#ddd"}
                disabled={loading}
              />
              <button
                type="button"
                onClick={() => togglePasswordVisibility("confirm")}
                style={modalStyles.eyeButton}
              >
                {showPasswords.confirm ? "👁️" : "👁️‍🗨️"}
              </button>
            </div>
          </div>

          <div style={modalStyles.buttonGroup}>
            <button
              type="button"
              onClick={handleClose}
              disabled={loading}
              style={{
                ...modalStyles.button,
                ...modalStyles.secondaryButton,
                ...(loading ? modalStyles.disabledButton : {})
              }}
              onMouseEnter={(e) => {
                if (!loading) e.target.style.backgroundColor = "#e9ecef";
              }}
              onMouseLeave={(e) => {
                if (!loading) e.target.style.backgroundColor = "#f8f9fa";
              }}
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={loading}
              style={{
                ...modalStyles.button,
                ...modalStyles.primaryButton,
                ...(loading ? modalStyles.disabledButton : {})
              }}
              onMouseEnter={(e) => {
                if (!loading) e.target.style.backgroundColor = "#7a1719";
              }}
              onMouseLeave={(e) => {
                if (!loading) e.target.style.backgroundColor = "#8C181B";
              }}
            >
              {loading ? "Changing Password..." : "Change Password"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ChangePasswordModal;
