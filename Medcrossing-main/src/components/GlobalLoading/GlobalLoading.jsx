"use client";
import React, { useEffect, useState } from "react";

const GlobalLoading = ({
  isVisible = true,
  message = "Loading...",
  size = "300px",
  speed = "1",
  overlay = true,
  zIndex = 9999,
}) => {
  const [showFallback, setShowFallback] = useState(true);

  // Load dotlottie web component script
  useEffect(() => {
    const script = document.createElement("script");
    script.src =
      "https://unpkg.com/@dotlottie/player-component@latest/dist/dotlottie-player.mjs";
    script.type = "module";
    document.head.appendChild(script);

    return () => {
      // Cleanup script on unmount
      if (document.head.contains(script)) {
        document.head.removeChild(script);
      }
    };
  }, []);

  // Show fallback animation initially, then switch to DotLottie after a short delay
  useEffect(() => {
    if (isVisible) {
      const timer = setTimeout(() => {
        setShowFallback(false);
      }, 500); // Show CSS animation for 500ms, then switch to DotLottie

      return () => clearTimeout(timer);
    }
  }, [isVisible]);

  if (!isVisible) return null;

  const containerStyle = {
    position: overlay ? "fixed" : "relative",
    top: overlay ? 0 : "auto",
    left: overlay ? 0 : "auto",
    right: overlay ? 0 : "auto",
    bottom: overlay ? 0 : "auto",
    width: overlay ? "100vw" : "100%",
    height: overlay ? "100vh" : "auto",
    backgroundColor: overlay ? "rgba(255, 255, 255, 0.95)" : "transparent",
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    alignItems: "center",
    zIndex: zIndex,
    backdropFilter: overlay ? "blur(2px)" : "none",
  };

  const messageStyle = {
    marginTop: "20px",
    fontSize: "18px",
    fontWeight: "600",
    color: "#8C181B",
    fontFamily: "Gilroy-Medium, sans-serif",
    textAlign: "center",
  };

  // CSS-based loading animation (shows immediately)
  const cssLoadingAnimation = (
    <div
      style={{
        width: parseInt(size),
        height: parseInt(size),
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      <div
        style={{
          width: "60px",
          height: "60px",
          border: "6px solid #f3f3f3",
          borderTop: "6px solid #8C181B",
          borderRadius: "50%",
          animation: "spin 1s linear infinite",
        }}
      />
      <style jsx>{`
        @keyframes spin {
          0% {
            transform: rotate(0deg);
          }
          100% {
            transform: rotate(360deg);
          }
        }
      `}</style>
    </div>
  );

  return (
    <div style={containerStyle}>
      {showFallback ? (
        cssLoadingAnimation
      ) : (
        <DotLottieReact
          src="https://lottie.host/a9e7ff34-ba3b-4e06-b8de-f75d34881a2a/zWrhWxRVTU.lottie"
          style={{
            width: size,
            height: size,
          }}
          speed={speed}
          autoplay
          loop
        />
      )}

      {message && <div style={messageStyle}>{message}</div>}
    </div>
  );
};

export default GlobalLoading;
