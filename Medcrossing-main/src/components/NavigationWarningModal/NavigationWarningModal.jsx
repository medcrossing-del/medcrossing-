
"use client";
import React from "react";
import Lottie from "lottie-react";
import warningAnimation from "../../../public/animations/warning-animation.json";

const NavigationWarningModal = ({ isOpen, onClose, onConfirm, isLoading = false }) => {
  if (!isOpen) return null;

  return (
    <div 
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: "rgba(0, 0, 0, 0.75)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 10000,
        backdropFilter: "blur(10px)",
        animation: "fadeIn 0.2s ease-out",
        padding: "20px",
      }}
      onClick={!isLoading ? onClose : undefined}
    >
      <div
        style={{
          backgroundColor: "#ffffff",
          borderRadius: "16px",
          padding: "32px",
          maxWidth: "420px",
          width: "100%",
          boxShadow: "0 20px 60px rgba(0, 0, 0, 0.15), 0 8px 20px rgba(0, 0, 0, 0.1)",
          transform: "scale(1)",
          transition: "all 0.2s cubic-bezier(0.4, 0, 0.2, 1)",
          textAlign: "center",
          border: "1px solid rgba(0, 0, 0, 0.08)",
          position: "relative",
          overflow: "hidden",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Subtle background gradient */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: "4px",
            background: "linear-gradient(90deg, #ff9800 0%, #f57c00 100%)",
            borderRadius: "16px 16px 0 0",
          }}
        />

        {/* Icon container */}
        <div style={{ marginBottom: "20px" }}>
          <div
            style={{
              width: "80px",
              height: "80px",
              margin: "0 auto",
              backgroundColor: "#fff8e1",
              borderRadius: "50%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              border: "2px solid #ffecb3",
              position: "relative",
              overflow: "hidden",
            }}
          >
            <Lottie
              animationData={warningAnimation}
              loop={true}
              autoplay={true}
              style={{
                width: "50px",
                height: "50px",
              }}
            />
          </div>
        </div>

        {/* Modal Content */}
        <h3
          style={{
            margin: "0 0 12px 0",
            fontSize: "24px",
            fontWeight: "700",
            color: "#1a202c",
            fontFamily: "Gilroy-Bold, sans-serif",
            lineHeight: "1.3",
          }}
        >
          Leaving Dashboard
        </h3>
        
        <p
          style={{
            margin: "0 0 28px 0",
            fontSize: "16px",
            color: "#6b7280",
            lineHeight: "1.5",
            fontFamily: "Gilroy-Regular, sans-serif",
          }}
        >
          Are you sure you want to leave this page? You'll need to log in again to access your account.
        </p>

        {/* Action Buttons */}
        <div
          style={{
            display: "flex",
            gap: "12px",
            justifyContent: "center",
            flexWrap: "wrap",
          }}
        >
          <button
            onClick={onClose}
            disabled={isLoading}
            style={{
              padding: "12px 24px",
              borderRadius: "10px",
              border: "1px solid #e5e7eb",
              backgroundColor: "#ffffff",
              color: "#374151",
              fontSize: "15px",
              fontWeight: "600",
              cursor: isLoading ? "not-allowed" : "pointer",
              transition: "all 0.2s cubic-bezier(0.4, 0, 0.2, 1)",
              fontFamily: "Gilroy-SemiBold, sans-serif",
              opacity: isLoading ? 0.5 : 1,
              minWidth: "100px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
            onMouseEnter={(e) => {
              if (!isLoading) {
                e.currentTarget.style.backgroundColor = "#f8fafc";
                e.currentTarget.style.borderColor = "#d1d5db";
                e.currentTarget.style.transform = "translateY(-1px)";
                e.currentTarget.style.boxShadow = "0 4px 8px rgba(0, 0, 0, 0.08)";
              }
            }}
            onMouseLeave={(e) => {
              if (!isLoading) {
                e.currentTarget.style.backgroundColor = "#ffffff";
                e.currentTarget.style.borderColor = "#e5e7eb";
                e.currentTarget.style.transform = "translateY(0)";
                e.currentTarget.style.boxShadow = "none";
              }
            }}
          >
            Stay Here
          </button>
          
          <button
            onClick={onConfirm}
            disabled={isLoading}
            style={{
              padding: "12px 24px",
              borderRadius: "10px",
              border: "1px solid #ff9800",
              backgroundColor: "#ff9800",
              color: "#ffffff",
              fontSize: "15px",
              fontWeight: "600",
              cursor: isLoading ? "not-allowed" : "pointer",
              transition: "all 0.2s cubic-bezier(0.4, 0, 0.2, 1)",
              fontFamily: "Gilroy-SemiBold, sans-serif",
              opacity: isLoading ? 0.8 : 1,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "8px",
              minWidth: "120px",
            }}
            onMouseEnter={(e) => {
              if (!isLoading) {
                e.currentTarget.style.backgroundColor = "#f57c00";
                e.currentTarget.style.borderColor = "#f57c00";
                e.currentTarget.style.transform = "translateY(-1px)";
                e.currentTarget.style.boxShadow = "0 6px 16px rgba(255, 152, 0, 0.3)";
              }
            }}
            onMouseLeave={(e) => {
              if (!isLoading) {
                e.currentTarget.style.backgroundColor = "#ff9800";
                e.currentTarget.style.borderColor = "#ff9800";
                e.currentTarget.style.transform = "translateY(0)";
                e.currentTarget.style.boxShadow = "none";
              }
            }}
          >
            Yes, Leave
          </button>
        </div>

        {/* CSS Animations */}
        <style jsx>{`
          @keyframes fadeIn {
            from { 
              opacity: 0;
              backdrop-filter: blur(0px);
            }
            to { 
              opacity: 1;
              backdrop-filter: blur(10px);
            }
          }
        `}</style>
      </div>
    </div>
  );
};

export default NavigationWarningModal;
