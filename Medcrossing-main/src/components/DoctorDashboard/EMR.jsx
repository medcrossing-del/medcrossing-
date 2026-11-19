
"use client";
import React, { useState } from "react";
import Image from "next/image";
import EMRPatientDetails from "./EMRPatientDetails";

const EMR = ({ styles }) => {
  const [selectedPatient, setSelectedPatient] = useState(null);

  const handleVisitEMR = (patient) => {
    setSelectedPatient(patient);
  };

  const handleBack = () => {
    setSelectedPatient(null);
  };

  // If a patient is selected, show the patient details
  if (selectedPatient) {
    return <EMRPatientDetails patient={selectedPatient} styles={styles} onBack={handleBack} />;
  }

  // Sample EMR patient data
  const patients = [
    {
      id: 1,
      name: "Emma Johnson",
      age: "32 Years Old",
      gender: "Female",
      lastVisit: "05/25/24",
      patientId: "P001",
      bloodType: "O+",
      allergies: ["Penicillin", "Peanuts"],
      conditions: ["Hypertension", "Diabetes Type 2"],
      buttonStyle: {
        backgroundColor: "#8C181B",
        color: "white",
      }
    },
    {
      id: 2,
      name: "Michael Brown",
      age: "45 Years Old",
      gender: "Male",
      lastVisit: "05/20/24",
      patientId: "P002",
      bloodType: "A+",
      allergies: ["None"],
      conditions: ["Asthma"],
      buttonStyle: {
        backgroundColor: "#f0c2c7",
        color: "#8C181B",
      }
    },
    {
      id: 3,
      name: "Sarah Wilson",
      age: "28 Years Old",
      gender: "Female",
      lastVisit: "05/18/24",
      patientId: "P003",
      bloodType: "B-",
      allergies: ["Latex"],
      conditions: ["Migraine"],
      buttonStyle: {
        backgroundColor: "#f0c2c7",
        color: "#8C181B",
      }
    },
    {
      id: 4,
      name: "David Miller",
      age: "55 Years Old",
      gender: "Male",
      lastVisit: "05/15/24",
      patientId: "P004",
      bloodType: "AB+",
      allergies: ["Shellfish"],
      conditions: ["High Cholesterol", "Arthritis"],
      buttonStyle: {
        backgroundColor: "#f0c2c7",
        color: "#8C181B",
      }
    },
    {
      id: 5,
      name: "Lisa Garcia",
      age: "38 Years Old",
      gender: "Female",
      lastVisit: "05/12/24",
      patientId: "P005",
      bloodType: "O-",
      allergies: ["Sulfa drugs"],
      conditions: ["Anxiety", "GERD"],
      buttonStyle: {
        backgroundColor: "#f0c2c7",
        color: "#8C181B",
      }
    },
    {
      id: 6,
      name: "James Taylor",
      age: "42 Years Old",
      gender: "Male",
      lastVisit: "05/10/24",
      patientId: "P006",
      bloodType: "A-",
      allergies: ["None"],
      conditions: ["Depression"],
      buttonStyle: {
        backgroundColor: "#f0c2c7",
        color: "#8C181B",
      }
    }
  ];

  return (
    <>
      {/* EMR Header */}
      <div style={{ marginBottom: "30px" }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: "20px",
          }}
        >
          <h2
            style={{
              fontSize: "24px",
              fontWeight: "600",
              color: "#333",
              margin: 0,
              ...styles.bold,
            }}
          >
            Electronic Medical Records (EMR)
          </h2>
          
          {/* Search Bar */}
          <div className="input-group" style={{ maxWidth: "300px" }}>
            <span
              className="input-group-text border-0"
              style={{
                background: "#f5f5f5",
                borderRadius: "25px 0 0 25px",
              }}
            >
              <Image
                src="/images/searchicon.svg"
                alt="Search"
                width={16}
                height={16}
              />
            </span>
            <input
              type="text"
              className="form-control border-0"
              placeholder="Search Patient EMR"
              style={{
                backgroundColor: "#f5f5f5",
                boxShadow: "none",
                border: "none",
                borderRadius: "0 25px 25px 0",
              }}
            />
          </div>
        </div>
      </div>

      {/* Patients EMR Grid */}
      <div style={styles.appointmentsTable}>
        <div className="row g-4">
          {patients.map((patient) => (
            <div key={patient.id} className="col-lg-4 col-md-6">
              <div
                style={{
                  backgroundColor: "#ffffff",
                  borderRadius: "12px",
                  padding: "20px",
                  boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
                  border: "1px solid #f0f0f0",
                  height: "100%",
                  display: "flex",
                  flexDirection: "column",
                }}
              >
                {/* Patient Avatar and Basic Info */}
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "15px",
                    marginBottom: "15px",
                  }}
                >
                  <div
                    style={{
                      width: "60px",
                      height: "60px",
                      borderRadius: "12px",
                      overflow: "hidden",
                      position: "relative",
                    }}
                  >
                    <Image
                      src="/images/doctor1.svg"
                      alt={patient.name}
                      width={60}
                      height={60}
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                      }}
                    />
                  </div>
                  <div style={{ flex: 1 }}>
                    <h3
                      style={{
                        fontSize: "16px",
                        fontWeight: "600",
                        color: "#333",
                        margin: "0 0 5px 0",
                        ...styles.bold,
                      }}
                    >
                      {patient.name}
                    </h3>
                    <p
                      style={{
                        fontSize: "12px",
                        color: "#666",
                        margin: "0 0 2px 0",
                        ...styles.subheading,
                      }}
                    >
                      ID: {patient.patientId}
                    </p>
                    <p
                      style={{
                        fontSize: "12px",
                        color: "#666",
                        margin: 0,
                        ...styles.subheading,
                      }}
                    >
                      {patient.age} • {patient.gender}
                    </p>
                  </div>
                </div>

                {/* Medical Information */}
                <div style={{ marginBottom: "15px", flex: 1 }}>
                  <div style={{ marginBottom: "10px" }}>
                    <p
                      style={{
                        fontSize: "12px",
                        color: "#8C181B",
                        fontWeight: "600",
                        margin: "0 0 5px 0",
                        ...styles.bold,
                      }}
                    >
                      Blood Type: {patient.bloodType}
                    </p>
                  </div>
                  
                  <div style={{ marginBottom: "10px" }}>
                    <p
                      style={{
                        fontSize: "12px",
                        color: "#333",
                        fontWeight: "500",
                        margin: "0 0 3px 0",
                        ...styles.subheading,
                      }}
                    >
                      Allergies:
                    </p>
                    <p
                      style={{
                        fontSize: "11px",
                        color: "#666",
                        margin: 0,
                        ...styles.subheading,
                      }}
                    >
                      {patient.allergies.join(", ")}
                    </p>
                  </div>

                  <div style={{ marginBottom: "10px" }}>
                    <p
                      style={{
                        fontSize: "12px",
                        color: "#333",
                        fontWeight: "500",
                        margin: "0 0 3px 0",
                        ...styles.subheading,
                      }}
                    >
                      Conditions:
                    </p>
                    <p
                      style={{
                        fontSize: "11px",
                        color: "#666",
                        margin: 0,
                        ...styles.subheading,
                      }}
                    >
                      {patient.conditions.join(", ")}
                    </p>
                  </div>

                  <p
                    style={{
                      fontSize: "12px",
                      color: "#999",
                      margin: 0,
                      ...styles.subheading,
                    }}
                  >
                    Last Visit: {patient.lastVisit}
                  </p>
                </div>

                {/* Visit EMR Button */}
                <button
                  onClick={() => handleVisitEMR(patient)}
                  style={{
                    backgroundColor: patient.buttonStyle.backgroundColor,
                    color: patient.buttonStyle.color,
                    border: "none",
                    borderRadius: "25px",
                    padding: "10px 20px",
                    fontSize: "14px",
                    fontWeight: "500",
                    cursor: "pointer",
                    transition: "all 0.2s ease",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "8px",
                    width: "100%",
                    ...styles.subheading,
                  }}
                  onMouseEnter={(e) => {
                    if (patient.buttonStyle.backgroundColor === "#8C181B") {
                      e.currentTarget.style.backgroundColor = "#7a1719";
                    } else {
                      e.currentTarget.style.backgroundColor = "#e8b5ba";
                    }
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = patient.buttonStyle.backgroundColor;
                  }}
                >
                  View EMR
                  <span style={{ fontSize: "12px" }}>📋</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
};

export default EMR;
