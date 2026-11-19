"use client";
import React from "react";
import Lottie from "lottie-react";
import logoutAnimation from "../../../public/animations/logout-animation.json";
import { DotLottieReact } from "@lottiefiles/dotlottie-react";
const LogoutModal = ({ isOpen, onClose, onConfirm, isLoading = false }) => {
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
          boxShadow:
            "0 20px 60px rgba(0, 0, 0, 0.15), 0 8px 20px rgba(0, 0, 0, 0.1)",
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
            background: "linear-gradient(90deg, #dc3545 0%, #c82333 100%)",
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
              backgroundColor: "#fff5f5",
              borderRadius: "50%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              border: "2px solid #fee2e2",
              position: "relative",
              overflow: "hidden",
            }}
          >
            {isLoading ? (
              <DotLottieReact
                src="https://lottie.host/a9e7ff34-ba3b-4e06-b8de-f75d34881a2a/zWrhWxRVTU.lottie"
                style={{
                  width: "100px",
                  height: "100px",
                }}
                speed="1.2"
                autoplay
                loop
              />
            ) : (
              <DotLottieReact
                src="https://lottie.host/a9e7ff34-ba3b-4e06-b8de-f75d34881a2a/zWrhWxRVTU.lottie"
                style={{
                  width: "100px",
                  height: "100px",
                }}
                speed="1.2"
                autoplay
                loop
              />
            )}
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
          {isLoading ? "Signing Out..." : "Confirm Sign Out"}
        </h3>

        <p
          style={{
            margin: "0 0 28px 0",
            fontSize: "16px",
            color: "#6b7280",
            lineHeight: "1.5",
            fontFamily: "Gilroy-Regular, sans-serif",
            opacity: isLoading ? 0.7 : 1,
          }}
        >
          {isLoading
            ? "Please wait while we securely sign you out..."
            : "Are you sure you want to sign out? You'll need to log in again to access your account."}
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
                e.currentTarget.style.boxShadow =
                  "0 4px 8px rgba(0, 0, 0, 0.08)";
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
            Cancel
          </button>

          <button
            onClick={onConfirm}
            disabled={isLoading}
            style={{
              padding: "12px 24px",
              borderRadius: "10px",
              border: "1px solid #dc3545",
              backgroundColor: "#dc3545",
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
                e.currentTarget.style.backgroundColor = "#b91c1c";
                e.currentTarget.style.borderColor = "#b91c1c";
                e.currentTarget.style.transform = "translateY(-1px)";
                e.currentTarget.style.boxShadow =
                  "0 6px 16px rgba(220, 53, 69, 0.3)";
              }
            }}
            onMouseLeave={(e) => {
              if (!isLoading) {
                e.currentTarget.style.backgroundColor = "#dc3545";
                e.currentTarget.style.borderColor = "#dc3545";
                e.currentTarget.style.transform = "translateY(0)";
                e.currentTarget.style.boxShadow = "none";
              }
            }}
          >
            {isLoading ? (
              <>
                <div
                  style={{
                    width: "16px",
                    height: "16px",
                    border: "2px solid rgba(255, 255, 255, 0.3)",
                    borderTop: "2px solid #ffffff",
                    borderRadius: "50%",
                    animation: "spin 1s linear infinite",
                  }}
                />
                Signing Out...
              </>
            ) : (
              <>
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <polyline
                    points="16,17 21,12 16,7"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <line
                    x1="21"
                    y1="12"
                    x2="9"
                    y2="12"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
                Sign Out
              </>
            )}
          </button>
        </div>

        {/* CSS Animations */}
        <style jsx>{`
          @keyframes spin {
            0% {
              transform: rotate(0deg);
            }
            100% {
              transform: rotate(360deg);
            }
          }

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

export default LogoutModal;
