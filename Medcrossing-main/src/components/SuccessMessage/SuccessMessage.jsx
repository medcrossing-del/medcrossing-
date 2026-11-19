
"use client";
import React, { useEffect, useState } from "react";

const ProfessionalNotification = ({ 
  type = "success", 
  title = "Success!",
  message, 
  isVisible, 
  onClose,
  duration = 4000,
  position = "top-right"
}) => {
  const [isShowing, setIsShowing] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);

  useEffect(() => {
    if (isVisible) {
      setIsShowing(true);
      setIsAnimating(true);
      
      if (duration > 0) {
        const timer = setTimeout(() => {
          handleClose();
        }, duration);
        return () => clearTimeout(timer);
      }
    }
  }, [isVisible, duration]);

  const handleClose = () => {
    setIsAnimating(false);
    setTimeout(() => {
      setIsShowing(false);
      if (onClose) onClose();
    }, 300);
  };

  if (!isVisible || !message) return null;

  const getNotificationStyles = () => {
    const baseStyles = {
      position: "fixed",
      top: "24px",
      right: "24px",
      minWidth: "350px",
      maxWidth: "420px",
      padding: "16px 20px",
      borderRadius: "12px",
      boxShadow: "0 10px 25px rgba(0, 0, 0, 0.1), 0 4px 6px rgba(0, 0, 0, 0.05)",
      backdropFilter: "blur(10px)",
      zIndex: 10000,
      fontFamily: "'Gilroy-Medium', system-ui, -apple-system, sans-serif",
      transform: isAnimating ? "translateY(0) scale(1)" : "translateY(-20px) scale(0.95)",
      opacity: isAnimating ? 1 : 0,
      transition: "all 0.3s cubic-bezier(0.34, 1.56, 0.64, 1)",
    };

    const typeStyles = {
      success: {
        ...baseStyles,
        background: "linear-gradient(135deg, #ffffff 0%, #f9fafb 100%)",
        border: "1px solid rgba(34, 197, 94, 0.2)",
        borderLeft: "4px solid #22c55e",
      },
      error: {
        ...baseStyles,
        background: "linear-gradient(135deg, #ffffff 0%, #fef2f2 100%)",
        border: "1px solid rgba(239, 68, 68, 0.2)",
        borderLeft: "4px solid #ef4444",
      },
      warning: {
        ...baseStyles,
        background: "linear-gradient(135deg, #ffffff 0%, #fffbeb 100%)",
        border: "1px solid rgba(245, 158, 11, 0.2)",
        borderLeft: "4px solid #f59e0b",
      },
      info: {
        ...baseStyles,
        background: "linear-gradient(135deg, #ffffff 0%, #eff6ff 100%)",
        border: "1px solid rgba(59, 130, 246, 0.2)",
        borderLeft: "4px solid #3b82f6",
      }
    };

    return typeStyles[type] || typeStyles.success;
  };

  const getIconConfig = () => {
    const configs = {
      success: {
        color: "#22c55e",
        bgColor: "rgba(34, 197, 94, 0.1)",
        icon: "✓"
      },
      error: {
        color: "#ef4444",
        bgColor: "rgba(239, 68, 68, 0.1)",
        icon: "✕"
      },
      warning: {
        color: "#f59e0b",
        bgColor: "rgba(245, 158, 11, 0.1)",
        icon: "⚠"
      },
      info: {
        color: "#3b82f6",
        bgColor: "rgba(59, 130, 246, 0.1)",
        icon: "ℹ"
      }
    };
    return configs[type] || configs.success;
  };

  const iconConfig = getIconConfig();

  return (
    <div style={getNotificationStyles()}>
      <div style={{
        display: "flex",
        alignItems: "flex-start",
        gap: "12px",
      }}>
        
        {/* Icon */}
        <div style={{
          width: "40px",
          height: "40px",
          borderRadius: "50%",
          backgroundColor: iconConfig.bgColor,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
          marginTop: "2px"
        }}>
          <span style={{
            fontSize: "18px",
            color: iconConfig.color,
            fontWeight: "bold"
          }}>
            {iconConfig.icon}
          </span>
        </div>

        {/* Content */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <h4 style={{
            margin: "0 0 4px 0",
            fontSize: "16px",
            fontWeight: "600",
            color: "#1f2937",
            lineHeight: "1.4",
            fontFamily: "'Gilroy-Bold', system-ui, sans-serif"
          }}>
            {title}
          </h4>
          
          <p style={{
            margin: 0,
            fontSize: "14px",
            lineHeight: "1.5",
            color: "#6b7280",
            fontWeight: "400"
          }}>
            {message}
          </p>
        </div>

        {/* Close Button */}
        <button
          onClick={handleClose}
          style={{
            background: "transparent",
            border: "none",
            color: "#9ca3af",
            fontSize: "18px",
            cursor: "pointer",
            padding: "4px",
            width: "28px",
            height: "28px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            borderRadius: "6px",
            transition: "all 0.2s ease",
            flexShrink: 0
          }}
          onMouseEnter={(e) => {
            e.target.style.backgroundColor = "rgba(0, 0, 0, 0.05)";
            e.target.style.color = "#6b7280";
          }}
          onMouseLeave={(e) => {
            e.target.style.backgroundColor = "transparent";
            e.target.style.color = "#9ca3af";
          }}
          aria-label="Close notification"
        >
          ×
        </button>
      </div>

      {/* Progress Bar */}
      {duration > 0 && (
        <div style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          height: "3px",
          backgroundColor: "rgba(0, 0, 0, 0.05)",
          borderRadius: "0 0 12px 12px",
          overflow: "hidden"
        }}>
          <div style={{
            height: "100%",
            backgroundColor: iconConfig.color,
            width: "100%",
            transformOrigin: "left",
            animation: `progressShrink ${duration}ms linear forwards`
          }} />
        </div>
      )}

      <style jsx>{`
        @keyframes progressShrink {
          from { transform: scaleX(1); }
          to { transform: scaleX(0); }
        }
      `}</style>
    </div>
  );
};

// Backward compatibility wrapper
const SuccessMessage = ({ message, isVisible, onClose }) => {
  return (
    <ProfessionalNotification
      type="success"
      title="Success!"
      message={message}
      isVisible={isVisible}
      onClose={onClose}
      duration={5000}
      position="top-right"
    />
  );
};

export default SuccessMessage;
export { ProfessionalNotification };
