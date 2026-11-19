
"use client";
import React, { useState, useEffect } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faCalendarAlt,
  faUser,
  faStethoscope,
  faClock,
  faCheckCircle,
  faHourglassHalf,
  faTimes,
  faStar,
} from "@fortawesome/free-solid-svg-icons";
import { getConsultationRequestsByEmail } from "../../lib/consultationRequests";

const PatientConsultationRequests = () => {
  const [consultationRequests, setConsultationRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const loadConsultationRequests = async () => {
      try {
        const userData = localStorage.getItem("userData");
        if (!userData) {
          setError("User data not found");
          return;
        }

        const user = JSON.parse(userData);
        const email = user.email;

        if (!email) {
          setError("User email not found");
          return;
        }

        const result = await getConsultationRequestsByEmail(email);

        if (result.success) {
          setConsultationRequests(result.requests);
        } else {
          setError(result.error || "Failed to load consultation requests");
        }
      } catch (error) {
        console.error("Error loading consultation requests:", error);
        setError("An error occurred while loading your consultation requests");
      } finally {
        setLoading(false);
      }
    };

    loadConsultationRequests();
  }, []);

  const getStatusBadge = (status) => {
    const statusConfig = {
      pending: {
        color: "#ffc107",
        bgColor: "#fff3cd",
        icon: faHourglassHalf,
        text: "Pending Review"
      },
      reviewed: {
        color: "#17a2b8",
        bgColor: "#d1ecf1",
        icon: faClock,
        text: "Under Review"
      },
      approved: {
        color: "#28a745",
        bgColor: "#d4edda",
        icon: faCheckCircle,
        text: "Approved"
      },
      rejected: {
        color: "#dc3545",
        bgColor: "#f8d7da",
        icon: faTimes,
        text: "Rejected"
      }
    };

    const config = statusConfig[status] || statusConfig.pending;

    return (
      <span
        style={{
          backgroundColor: config.bgColor,
          color: config.color,
          padding: "4px 12px",
          borderRadius: "12px",
          fontSize: "12px",
          fontWeight: "600",
          fontFamily: "Gilroy-SemiBold, sans-serif",
          display: "inline-flex",
          alignItems: "center",
          gap: "4px",
        }}
      >
        <FontAwesomeIcon icon={config.icon} size="sm" />
        {config.text}
      </span>
    );
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  };

  if (loading) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border text-primary" role="status">
          <span className="visually-hidden">Loading...</span>
        </div>
        <p className="text-muted mt-3">Loading your consultation requests...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="alert alert-danger" role="alert">
        <h5 className="alert-heading">Error</h5>
        <p className="mb-0">{error}</p>
      </div>
    );
  }

  return (
    <div style={{ fontFamily: "Gilroy-Regular" }}>
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h3 className="fw-bold mb-1" style={{ fontFamily: "Gilroy-Bold" }}>
            Consultation Requests
          </h3>
          <p className="text-muted mb-0">
            Track your VIP doctor consultation requests
          </p>
        </div>
      </div>

      {consultationRequests.length === 0 ? (
        <div className="text-center py-5">
          <div
            style={{
              fontSize: "48px",
              color: "#e9ecef",
              marginBottom: "16px",
            }}
          >
            <FontAwesomeIcon icon={faStethoscope} />
          </div>
          <h5 className="text-muted mb-3">No Consultation Requests</h5>
          <p className="text-muted">
            You haven't submitted any consultation requests yet.
          </p>
        </div>
      ) : (
        <div className="row g-4">
          {consultationRequests.map((request) => (
            <div key={request.id} className="col-12">
              <div
                className="card h-100"
                style={{
                  borderRadius: "12px",
                  border: request.isVipRequest ? "2px solid #FFD700" : "1px solid #e0e0e0",
                  background: request.isVipRequest 
                    ? "linear-gradient(135deg, #fff9e6 0%, #ffffff 100%)" 
                    : "#ffffff",
                  boxShadow: request.isVipRequest 
                    ? "0 4px 12px rgba(255, 215, 0, 0.3)" 
                    : "0 2px 8px rgba(0, 0, 0, 0.1)",
                }}
              >
                <div className="card-body p-4">
                  <div className="d-flex justify-content-between align-items-start mb-3">
                    <div className="d-flex align-items-center gap-3">
                      {request.isVipRequest && (
                        <span
                          style={{
                            backgroundColor: "#FFD700",
                            color: "#000",
                            padding: "4px 12px",
                            borderRadius: "15px",
                            fontSize: "12px",
                            fontWeight: "bold",
                            fontFamily: "Gilroy-Bold, sans-serif",
                          }}
                        >
                          ⭐ VIP REQUEST
                        </span>
                      )}
                      {getStatusBadge(request.status)}
                    </div>
                    <span className="text-muted" style={{ fontSize: "14px" }}>
                      {formatDate(request.createdAt)}
                    </span>
                  </div>

                  <div className="row">
                    <div className="col-md-6">
                      <h5
                        className="mb-2"
                        style={{
                          fontFamily: "Gilroy-SemiBold",
                          color: request.isVipRequest ? "#8B1B1D" : "#333",
                        }}
                      >
                        <FontAwesomeIcon
                          icon={faUser}
                          className="me-2"
                          style={{
                            color: request.isVipRequest ? "#FFD700" : "#666",
                          }}
                        />
                        {request.doctorName}
                      </h5>

                      <p className="mb-2" style={{ fontSize: "14px", color: "#666" }}>
                        <FontAwesomeIcon
                          icon={faStethoscope}
                          className="me-2"
                          style={{ width: "14px" }}
                        />
                        {request.specialty}
                      </p>

                      {request.consultationFee && (
                        <p className="mb-2" style={{ fontSize: "14px", color: "#666" }}>
                          <strong>Fee:</strong> {request.isVipRequest ? `$${request.consultationFee}` : `Rs. ${Number(request.consultationFee).toLocaleString()}`}
                        </p>
                      )}
                    </div>

                    <div className="col-md-6">
                      <div
                        className="p-3 rounded"
                        style={{
                          backgroundColor: "#f8f9fa",
                          border: "1px solid #e9ecef",
                        }}
                      >
                        <h6
                          className="mb-2"
                          style={{ fontFamily: "Gilroy-SemiBold", fontSize: "14px" }}
                        >
                          Symptoms Description:
                        </h6>
                        <p
                          className="mb-0"
                          style={{
                            fontSize: "13px",
                            lineHeight: "1.4",
                            maxHeight: "80px",
                            overflow: "auto",
                          }}
                        >
                          {request.symptoms}
                        </p>
                      </div>
                    </div>
                  </div>

                  {request.status === "pending" && (
                    <div
                      className="mt-3 p-3 rounded"
                      style={{
                        backgroundColor: "#fff3cd",
                        border: "1px solid #ffeaa7",
                      }}
                    >
                      <p className="mb-0" style={{ fontSize: "14px", color: "#856404" }}>
                        <FontAwesomeIcon icon={faHourglassHalf} className="me-2" />
                        Your request has been submitted to our support team. You will receive a notification once the doctor's available slots are updated.
                      </p>
                      
                      {/* Email status indicator for VIP requests */}
                      {request.isVipRequest && (
                        <div className="mt-2">
                          <small 
                            style={{ 
                              color: request.emailSent ? "#28a745" : request.emailSent === false ? "#dc3545" : "#6c757d",
                              fontSize: "12px"
                            }}
                          >
                            <FontAwesomeIcon 
                              icon={request.emailSent ? faCheckCircle : faTimes} 
                              className="me-1" 
                            />
                            Email Status: {
                              request.emailSent === true ? "✅ Sent" : 
                              request.emailSent === false ? "❌ Failed" : 
                              "⏳ Pending"
                            }
                            {request.emailSentAt && (
                              <span className="ms-2">
                                ({new Date(request.emailSentAt).toLocaleString()})
                              </span>
                            )}
                          </small>
                        </div>
                      )}
                    </div>
                  )}

                  {request.status === "approved" && (
                    <div
                      className="mt-3 p-3 rounded"
                      style={{
                        backgroundColor: "#d4edda",
                        border: "1px solid #c3e6cb",
                      }}
                    >
                      <p className="mb-0" style={{ fontSize: "14px", color: "#155724" }}>
                        <FontAwesomeIcon icon={faCheckCircle} className="me-2" />
                        Great! Your consultation request has been approved. Please check your notifications for available time slots.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default PatientConsultationRequests;
