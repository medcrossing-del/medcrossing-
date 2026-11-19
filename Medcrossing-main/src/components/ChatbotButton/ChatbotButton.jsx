"use client";
import React from "react";
import { DotLottieReact } from "@lottiefiles/dotlottie-react";

const ChatbotButton = ({ onClick, styles }) => {
  return (
    <div
      onClick={onClick}
      style={{
        position: "fixed",
        bottom: "20px",
        right: "20px",
        cursor: "pointer",
        zIndex: 999,
        width: "70px",
        height: "70px",
        ...styles,
      }}
      title="Chat with MedCrossing AI"
    >
      <DotLottieReact
        src="https://lottie.host/15f507b2-dfed-48d0-8ef8-c999b886af29/K0rkB9TFL0.lottie"
        loop
        autoplay
        style={{
          width: "100%",
          height: "100%",
        }}
      />

      <style jsx>{`
        @media (max-width: 768px) {
          div {
            bottom: 15px !important;
            right: 15px !important;
            width: 50px !important;
            height: 50px !important;
          }
        }

        @media (max-width: 480px) {
          div {
            bottom: 10px !important;
            right: 10px !important;
            width: 45px !important;
            height: 45px !important;
          }
        }
      `}</style>
    </div>
  );
};

export default ChatbotButton;
