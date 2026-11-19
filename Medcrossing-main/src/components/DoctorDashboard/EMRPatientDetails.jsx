
"use client";
import React from "react";
import Image from "next/image";

const EMRPatientDetails = ({ styles, onBack }) => {
  return (
    <>
      {/* Header with Back Button */}
      <div style={{ marginBottom: "30px" }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: "20px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "15px" }}>
            <button
              onClick={onBack}
              style={{
                background: "#8C181B",
                color: "white",
                border: "none",
                borderRadius: "8px",
                padding: "8px 12px",
                cursor: "pointer",
                fontSize: "14px",
                fontWeight: "500",
              }}
            >
              ← Back
            </button>
            <h2
              style={{
                fontSize: "24px",
                fontWeight: "600",
                color: "#333",
                margin: 0,
                ...styles.bold,
              }}
            >
              Patient EMR Details
            </h2>
          </div>
        </div>
      </div>

      {/* Main EMR Content */}
      <div className="row g-4">
        {/* Left Column */}
        <div className="col-lg-6">
          {/* Patient Info Card */}
          <div
            style={{
              backgroundColor: "#ffffff",
              borderRadius: "12px",
              padding: "25px",
              marginBottom: "20px",
              boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "15px", marginBottom: "20px" }}>
              <div
                style={{
                  width: "80px",
                  height: "80px",
                  borderRadius: "12px",
                  overflow: "hidden",
                  position: "relative",
                }}
              >
                <Image
                  src="/images/doctor1.svg"
                  alt="Emma Johnson"
                  width={80}
                  height={80}
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                  }}
                />
              </div>
              <div>
                <h3
                  style={{
                    fontSize: "20px",
                    fontWeight: "600",
                    color: "#333",
                    margin: "0 0 5px 0",
                    ...styles.bold,
                  }}
                >
                  Emma Johnson
                </h3>
                <p
                  style={{
                    fontSize: "14px",
                    color: "#666",
                    margin: "0 0 3px 0",
                    ...styles.subheading,
                  }}
                >
                  Age: 45
                </p>
                <p
                  style={{
                    fontSize: "14px",
                    color: "#666",
                    margin: 0,
                    ...styles.subheading,
                  }}
                >
                  Female
                </p>
              </div>
            </div>

            <div style={{ borderTop: "1px solid #e9ecef", paddingTop: "15px" }}>
              <div style={{ marginBottom: "10px" }}>
                <span
                  style={{
                    fontSize: "14px",
                    fontWeight: "600",
                    color: "#333",
                    ...styles.bold,
                  }}
                >
                  MRN:
                </span>
                <span
                  style={{
                    fontSize: "14px",
                    color: "#666",
                    marginLeft: "8px",
                    ...styles.subheading,
                  }}
                >
                  1234567
                </span>
              </div>
              <div style={{ marginBottom: "10px" }}>
                <span
                  style={{
                    fontSize: "14px",
                    fontWeight: "600",
                    color: "#333",
                    ...styles.bold,
                  }}
                >
                  Contact:
                </span>
                <span
                  style={{
                    fontSize: "14px",
                    color: "#666",
                    marginLeft: "8px",
                    ...styles.subheading,
                  }}
                >
                  123-456-7890
                </span>
              </div>
              <div>
                <span
                  style={{
                    fontSize: "14px",
                    fontWeight: "600",
                    color: "#333",
                    ...styles.bold,
                  }}
                >
                  Allergies:
                </span>
                <span
                  style={{
                    fontSize: "14px",
                    color: "#666",
                    marginLeft: "8px",
                    ...styles.subheading,
                  }}
                >
                  Penicillin
                </span>
              </div>
            </div>
          </div>

          {/* Notes Card */}
          <div
            style={{
              backgroundColor: "#ffffff",
              borderRadius: "12px",
              padding: "25px",
              marginBottom: "20px",
              boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
            }}
          >
            <h4
              style={{
                fontSize: "18px",
                fontWeight: "600",
                color: "#333",
                marginBottom: "15px",
                ...styles.bold,
              }}
            >
              Notes
            </h4>
            <div style={{ marginBottom: "15px" }}>
              <div
                style={{
                  fontSize: "12px",
                  color: "#8C181B",
                  fontWeight: "600",
                  marginBottom: "5px",
                  ...styles.bold,
                }}
              >
                04/24/2024
              </div>
              <div
                style={{
                  fontSize: "14px",
                  fontWeight: "600",
                  color: "#333",
                  marginBottom: "5px",
                  ...styles.bold,
                }}
              >
                Reason: Psutinechicit
              </div>
              <div
                style={{
                  fontSize: "14px",
                  color: "#666",
                  marginBottom: "5px",
                  ...styles.subheading,
                }}
              >
                Vitals: 140/30 mm Hg
              </div>
              <div
                style={{
                  fontSize: "14px",
                  color: "#666",
                  marginBottom: "5px",
                  ...styles.subheading,
                }}
              >
                HRT: 78 bpm
              </div>
              <div
                style={{
                  fontSize: "14px",
                  color: "#666",
                  ...styles.subheading,
                }}
              >
                Notes: Stable condition
              </div>
            </div>
          </div>

          {/* Previous Visits Card */}
          <div
            style={{
              backgroundColor: "#ffffff",
              borderRadius: "12px",
              padding: "25px",
              boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
            }}
          >
            <h4
              style={{
                fontSize: "18px",
                fontWeight: "600",
                color: "#333",
                marginBottom: "15px",
                ...styles.bold,
              }}
            >
              PREVIOUS VISITS
            </h4>
            <div style={{ marginBottom: "15px" }}>
              <div
                style={{
                  fontSize: "14px",
                  fontWeight: "600",
                  color: "#333",
                  marginBottom: "3px",
                  ...styles.bold,
                }}
              >
                03/10/2024 Follow-up visit
              </div>
            </div>
            <div>
              <div
                style={{
                  fontSize: "14px",
                  fontWeight: "600",
                  color: "#333",
                  marginBottom: "3px",
                  ...styles.bold,
                }}
              >
                01/15/2024 Hypertension management
              </div>
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div className="col-lg-6">
          {/* Medical History Card */}
          <div
            style={{
              backgroundColor: "#ffffff",
              borderRadius: "12px",
              padding: "25px",
              marginBottom: "20px",
              boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
            }}
          >
            <h4
              style={{
                fontSize: "18px",
                fontWeight: "600",
                color: "#333",
                marginBottom: "15px",
                ...styles.bold,
              }}
            >
              Medical History
            </h4>
            <div style={{ marginBottom: "20px" }}>
              <h6
                style={{
                  fontSize: "14px",
                  fontWeight: "600",
                  color: "#8C181B",
                  marginBottom: "8px",
                  ...styles.bold,
                }}
              >
                Past Medical Conditions
              </h6>
              <ul style={{ margin: 0, paddingLeft: "15px" }}>
                <li
                  style={{
                    fontSize: "14px",
                    color: "#666",
                    marginBottom: "3px",
                    ...styles.subheading,
                  }}
                >
                  Diabetes
                </li>
                <li
                  style={{
                    fontSize: "14px",
                    color: "#666",
                    ...styles.subheading,
                  }}
                >
                  Hypertension
                </li>
              </ul>
            </div>
            <div style={{ marginBottom: "20px" }}>
              <h6
                style={{
                  fontSize: "14px",
                  fontWeight: "600",
                  color: "#8C181B",
                  marginBottom: "8px",
                  ...styles.bold,
                }}
              >
                Surgical History
              </h6>
              <ul style={{ margin: 0, paddingLeft: "15px" }}>
                <li
                  style={{
                    fontSize: "14px",
                    color: "#666",
                    marginBottom: "3px",
                    ...styles.subheading,
                  }}
                >
                  Appendectomy
                </li>
                <li
                  style={{
                    fontSize: "14px",
                    color: "#666",
                    ...styles.subheading,
                  }}
                >
                  Mother- Hypertension
                </li>
              </ul>
            </div>
            <div>
              <h6
                style={{
                  fontSize: "14px",
                  fontWeight: "600",
                  color: "#8C181B",
                  marginBottom: "8px",
                  ...styles.bold,
                }}
              >
                Social History
              </h6>
              <ul style={{ margin: 0, paddingLeft: "15px" }}>
                <li
                  style={{
                    fontSize: "14px",
                    color: "#666",
                    ...styles.subheading,
                  }}
                >
                  Non-smoker
                </li>
              </ul>
            </div>
          </div>

          {/* Current Visit Card */}
          <div
            style={{
              backgroundColor: "#ffffff",
              borderRadius: "12px",
              padding: "25px",
              marginBottom: "20px",
              boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
            }}
          >
            <h4
              style={{
                fontSize: "18px",
                fontWeight: "600",
                color: "#333",
                marginBottom: "15px",
                ...styles.bold,
              }}
            >
              Current Visit
            </h4>
            <div
              style={{
                fontSize: "12px",
                color: "#8C181B",
                fontWeight: "600",
                marginBottom: "10px",
                ...styles.bold,
              }}
            >
              04/24/2024
            </div>
            <div style={{ marginBottom: "15px" }}>
              <div
                style={{
                  fontSize: "14px",
                  fontWeight: "600",
                  color: "#333",
                  marginBottom: "8px",
                  ...styles.bold,
                }}
              >
                Routine check-d-up
              </div>
              <ul style={{ margin: 0, paddingLeft: "15px" }}>
                <li
                  style={{
                    fontSize: "14px",
                    color: "#666",
                    marginBottom: "3px",
                    ...styles.subheading,
                  }}
                >
                  140/30 mmHg
                </li>
                <li
                  style={{
                    fontSize: "14px",
                    color: "#666",
                    ...styles.subheading,
                  }}
                >
                  78 bpm
                </li>
              </ul>
            </div>
            <div style={{ marginBottom: "15px" }}>
              <h6
                style={{
                  fontSize: "14px",
                  fontWeight: "600",
                  color: "#333",
                  marginBottom: "8px",
                  ...styles.bold,
                }}
              >
                NOTES
              </h6>
              <ul style={{ margin: 0, paddingLeft: "15px" }}>
                <li
                  style={{
                    fontSize: "14px",
                    color: "#666",
                    ...styles.subheading,
                  }}
                >
                  Stable condition
                </li>
              </ul>
            </div>
            <div>
              <h6
                style={{
                  fontSize: "14px",
                  fontWeight: "600",
                  color: "#333",
                  marginBottom: "8px",
                  ...styles.bold,
                }}
              >
                LABS
              </h6>
              <ul style={{ margin: 0, paddingLeft: "15px" }}>
                <li
                  style={{
                    fontSize: "14px",
                    color: "#666",
                    ...styles.subheading,
                  }}
                >
                  Labs A Lipid panel
                </li>
              </ul>
            </div>
          </div>

          {/* Bottom Row - Medications, Lab Results, Documents */}
          <div className="row g-3">
            <div className="col-md-6">
              <div
                style={{
                  backgroundColor: "#ffffff",
                  borderRadius: "12px",
                  padding: "20px",
                  boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
                  height: "100%",
                }}
              >
                <h4
                  style={{
                    fontSize: "16px",
                    fontWeight: "600",
                    color: "#333",
                    marginBottom: "15px",
                    ...styles.bold,
                  }}
                >
                  MEDICATIONS
                </h4>
                <ul style={{ margin: 0, paddingLeft: "15px" }}>
                  <li
                    style={{
                      fontSize: "14px",
                      color: "#666",
                      ...styles.subheading,
                    }}
                  >
                    Metformin 500 mg BID
                  </li>
                </ul>
              </div>
            </div>
            <div className="col-md-6">
              <div
                style={{
                  backgroundColor: "#ffffff",
                  borderRadius: "12px",
                  padding: "20px",
                  boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
                  height: "100%",
                }}
              >
                <h4
                  style={{
                    fontSize: "16px",
                    fontWeight: "600",
                    color: "#333",
                    marginBottom: "15px",
                    ...styles.bold,
                  }}
                >
                  DOCUMENTS
                </h4>
                <ul style={{ margin: 0, paddingLeft: "15px" }}>
                  <li
                    style={{
                      fontSize: "14px",
                      color: "#666",
                      marginBottom: "3px",
                      ...styles.subheading,
                    }}
                  >
                    CT Abdomen
                  </li>
                  <li
                    style={{
                      fontSize: "14px",
                      color: "#666",
                      ...styles.subheading,
                    }}
                  >
                    12/10/2023
                  </li>
                </ul>
              </div>
            </div>
          </div>

          {/* Lab Results Card */}
          <div
            style={{
              backgroundColor: "#ffffff",
              borderRadius: "12px",
              padding: "25px",
              marginTop: "20px",
              boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
            }}
          >
            <h4
              style={{
                fontSize: "18px",
                fontWeight: "600",
                color: "#333",
                marginBottom: "15px",
                ...styles.bold,
              }}
            >
              LAB RESULTS
            </h4>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "10px" }}>
              <span
                style={{
                  fontSize: "14px",
                  color: "#666",
                  ...styles.subheading,
                }}
              >
                A1c
              </span>
              <span
                style={{
                  fontSize: "14px",
                  color: "#666",
                  ...styles.subheading,
                }}
              >
                03/10/2024
              </span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "15px" }}>
              <span
                style={{
                  fontSize: "14px",
                  color: "#666",
                  ...styles.subheading,
                }}
              >
                Cholesterol
              </span>
              <span
                style={{
                  fontSize: "14px",
                  color: "#666",
                  ...styles.subheading,
                }}
              >
                02/20/2024
              </span>
            </div>
            <div style={{ textAlign: "center", marginTop: "20px" }}>
              <div
                style={{
                  width: "120px",
                  height: "80px",
                  backgroundColor: "#f8f9fa",
                  borderRadius: "8px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  margin: "0 auto",
                  fontSize: "48px",
                }}
              >
                🧪
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default EMRPatientDetails;
