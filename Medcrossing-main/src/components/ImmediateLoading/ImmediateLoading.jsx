
"use client";
import React, { useState, useEffect } from "react";
import { DotLottieReact } from "@lottiefiles/dotlottie-react";

const ImmediateLoading = () => {
  const [showFallback, setShowFallback] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setShowFallback(false);
    }, 300); // Show CSS animation for 300ms, then switch to DotLottie

    return () => clearTimeout(timer);
  }, []);

  if (showFallback) {
    return (
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          minHeight: "100vh",
          backgroundColor: "#f5f5f5",
          fontFamily: "Gilroy-Regular, sans-serif",
        }}
      >
        <div
          style={{
            textAlign: "center",
            color: "#8C181B",
          }}
        >
          <div
            style={{
              width: "100px",
              height: "100px",
              border: "8px solid #f3f3f3",
              borderTop: "8px solid #8C181B",
              borderRadius: "50%",
              animation: "spin 1s linear infinite",
              margin: "0 auto",
            }}
          />
          <style jsx>{`
            @keyframes spin {
              0% { transform: rotate(0deg); }
              100% { transform: rotate(360deg); }
            }
          `}</style>
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        minHeight: "100vh",
        backgroundColor: "#f5f5f5",
        fontFamily: "Gilroy-Regular, sans-serif",
      }}
    >
      <div
        style={{
          textAlign: "center",
          color: "#8C181B",
        }}
      >
        <DotLottieReact
          src="https://lottie.host/a9e7ff34-ba3b-4e06-b8de-f75d34881a2a/zWrhWxRVTU.lottie"
          style={{
            width: "100px",
            height: "100px",
          }}
          speed="1"
          autoplay
          loop
        />
      </div>
    </div>
  );
};

export default ImmediateLoading;
