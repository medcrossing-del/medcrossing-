
"use client";
import React, { useState, useRef, useEffect } from "react";

const MedCrossingAI = ({ isOpen, onClose }) => {
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      content:
        "Hello! I'm MedCrossing AI, your healthcare assistant. I'm here to help you with medical questions, information about our platform, and guide you through our healthcare services. How can I assist you today?",
    },
  ]);
  const [inputMessage, setInputMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const sendMessage = async () => {
    if (!inputMessage.trim()) return;

    const userMessage = { role: "user", content: inputMessage };
    setMessages((prev) => [...prev, userMessage]);
    setInputMessage("");
    setIsLoading(true);

    try {
      // Only send last 6 messages for efficiency (3 exchanges)
      const recentMessages = messages.slice(-6);
      
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: inputMessage,
          conversation: recentMessages,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to get response");
      }

      const data = await response.json();
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: data.reply },
      ]);
    } catch (error) {
      console.error("Error:", error);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            "Sorry, I'm having technical issues. Please try again or contact support.",
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  if (!isOpen) return null;

  return (
    <div
      style={{
        position: "fixed",
        bottom: "90px",
        right: "20px",
        width: "350px",
        height: "500px",
        backgroundColor: "#ffffff",
        borderRadius: "12px",
        boxShadow: "0 8px 32px rgba(0, 0, 0, 0.1)",
        border: "1px solid #e1e5e9",
        zIndex: 1000,
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: "16px 20px",
          backgroundColor: "#8C181B",
          color: "white",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          borderRadius: "12px 12px 0 0",
        }}
      >
        <div>
          <h3 style={{ margin: 0, fontSize: "16px", fontWeight: "600" }}>
            MedCrossing AI
          </h3>
          <p style={{ margin: 0, fontSize: "12px", opacity: 0.9 }}>
            Healthcare Assistant
          </p>
        </div>
        <button
          onClick={onClose}
          style={{
            background: "none",
            border: "none",
            color: "white",
            fontSize: "20px",
            cursor: "pointer",
            padding: "0",
            width: "24px",
            height: "24px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          ×
        </button>
      </div>

      {/* Messages */}
      <div
        style={{
          flex: 1,
          padding: "16px",
          overflowY: "auto",
          backgroundColor: "#f8f9fa",
        }}
      >
        {messages.map((message, index) => (
          <div
            key={index}
            style={{
              marginBottom: "12px",
              display: "flex",
              justifyContent:
                message.role === "user" ? "flex-end" : "flex-start",
            }}
          >
            <div
              style={{
                maxWidth: "80%",
                padding: "10px 14px",
                borderRadius:
                  message.role === "user"
                    ? "18px 18px 4px 18px"
                    : "18px 18px 18px 4px",
                backgroundColor:
                  message.role === "user" ? "#8C181B" : "#ffffff",
                color: message.role === "user" ? "white" : "#333333",
                fontSize: "14px",
                lineHeight: "1.4",
                boxShadow: "0 2px 8px rgba(0, 0, 0, 0.1)",
                wordWrap: "break-word",
              }}
            >
              {message.content}
            </div>
          </div>
        ))}

        {isLoading && (
          <div
            style={{
              display: "flex",
              justifyContent: "flex-start",
              marginBottom: "12px",
            }}
          >
            <div
              style={{
                backgroundColor: "#ffffff",
                padding: "10px 14px",
                borderRadius: "18px 18px 18px 4px",
                boxShadow: "0 2px 8px rgba(0, 0, 0, 0.1)",
              }}
            >
              <div
                style={{
                  display: "flex",
                  gap: "4px",
                  alignItems: "center",
                }}
              >
                <div
                  style={{
                    width: "8px",
                    height: "8px",
                    backgroundColor: "#8C181B",
                    borderRadius: "50%",
                    animation: "pulse 1.5s infinite",
                  }}
                ></div>
                <div
                  style={{
                    width: "8px",
                    height: "8px",
                    backgroundColor: "#8C181B",
                    borderRadius: "50%",
                    animation: "pulse 1.5s infinite 0.5s",
                  }}
                ></div>
                <div
                  style={{
                    width: "8px",
                    height: "8px",
                    backgroundColor: "#8C181B",
                    borderRadius: "50%",
                    animation: "pulse 1.5s infinite 1s",
                  }}
                ></div>
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div
        style={{
          padding: "16px",
          backgroundColor: "white",
          borderTop: "1px solid #e1e5e9",
        }}
      >
        <div
          style={{
            display: "flex",
            gap: "8px",
            alignItems: "flex-end",
          }}
        >
          <textarea
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Ask about health or MedCrossing..."
            style={{
              flex: 1,
              padding: "10px 12px",
              border: "1px solid #e1e5e9",
              borderRadius: "20px",
              resize: "none",
              fontSize: "14px",
              lineHeight: "1.4",
              maxHeight: "80px",
              minHeight: "40px",
              outline: "none",
              fontFamily: "inherit",
            }}
            rows={1}
            disabled={isLoading}
          />
          <button
            onClick={sendMessage}
            disabled={!inputMessage.trim() || isLoading}
            style={{
              backgroundColor: "#8C181B",
              color: "white",
              border: "none",
              borderRadius: "50%",
              width: "40px",
              height: "40px",
              cursor: isLoading ? "not-allowed" : "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "18px",
              opacity: !inputMessage.trim() || isLoading ? 0.5 : 1,
              transition: "all 0.2s ease",
            }}
          >
            →
          </button>
        </div>
      </div>

      <style jsx>{`
        @keyframes pulse {
          0%,
          100% {
            opacity: 0.4;
          }
          50% {
            opacity: 1;
          }
        }

        @media (max-width: 768px) {
          div[style*="position: fixed"] {
            width: calc(100vw - 40px) !important;
            height: calc(100vh - 120px) !important;
            bottom: 80px !important;
            right: 20px !important;
            left: 20px !important;
          }
        }

        @media (max-width: 480px) {
          div[style*="position: fixed"] {
            width: calc(100vw - 20px) !important;
            height: calc(100vh - 100px) !important;
            bottom: 70px !important;
            right: 10px !important;
            left: 10px !important;
          }
        }
      `}</style>
    </div>
  );
};

export default MedCrossingAI;
