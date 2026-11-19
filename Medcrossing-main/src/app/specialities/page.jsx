
"use client";
import React from "react";
import Image from "next/image";

const Specialities = () => {
  const specialties = [
    {
      id: 1,
      name: "Cardiology",
      icon: "/images/heartrate.svg",
    },
    {
      id: 2,
      name: "Cardiology",
      icon: "/images/heartrate.svg",
    },
    {
      id: 3,
      name: "Urology",
      icon: "/images/medicalservicesicon3.svg",
    },
    {
      id: 4,
      name: "Orthopedic",
      icon: "/images/medicalservicesicon4.svg",
    },
    {
      id: 5,
      name: "Dentist",
      icon: "/images/medicalservicesicon1.svg",
    },
  ];

  const styles = {
    heading: {
      fontFamily: "Gilroy-Bold, sans-serif",
    },
    subheading: {
      fontFamily: "Gilroy-Medium, sans-serif",
    },
    bold: {
      fontFamily: "Gilroy-Bold, sans-serif",
    },
  };

  return (
    <>
      <div
        style={{
          backgroundColor: "#ffffff",
          minHeight: "100vh",
          paddingTop: "80px",
          paddingBottom: "80px",
        }}
      >
        <div className="container" style={{ maxWidth: "1200px" }}>
          {/* Header Section */}
          <div className="specialities-header d-flex justify-content-between align-items-center mb-5">
            <h1
              className="fw-bold"
              style={{ 
                color: "#000", 
                fontSize: "2.5rem",
                margin: 0,
                ...styles.heading 
              }}
            >
              Specialties
            </h1>
            <div className="specialities-controls">
              <button
                style={{
                  background: "#f0f0f0",
                  border: "none",
                  borderRadius: "50%",
                  width: "40px",
                  height: "40px",
                  marginRight: "10px",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "18px",
                  color: "#666",
                  cursor: "pointer",
                }}
              >
                ‹
              </button>
              <button
                style={{
                  background: "#f0f0f0",
                  border: "none",
                  borderRadius: "50%",
                  width: "40px",
                  height: "40px",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "18px",
                  color: "#666",
                  cursor: "pointer",
                }}
              >
                ›
              </button>
            </div>
          </div>

          {/* Specialties Grid */}
          <div className="row g-3 mb-4" style={{ justifyContent: "center" }}>
            {specialties.map((specialty) => (
              <div key={specialty.id} className="speciality-column col" style={{flex: "0 0 auto", width: "200px"}}>
                <div
                  className="card border text-center p-4"
                  style={{
                    borderRadius: "12px",
                    backgroundColor: "#ffffff",
                    border: "1px solid #e0e0e0",
                    minHeight: "180px",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                    transition: "all 0.3s ease",
                  }}
                  onMouseEnter={(e) => {
                    e.target.style.boxShadow = "0 4px 12px rgba(0,0,0,0.1)";
                  }}
                  onMouseLeave={(e) => {
                    e.target.style.boxShadow = "none";
                  }}
                >
                  <div
                    className="d-flex align-items-center justify-content-center rounded-circle mb-3"
                    style={{
                      background: "#fff",
                      width: "70px",
                      height: "70px",
                      border: "1px solid #f0f0f0",
                    }}
                  >
                    <Image
                      src={specialty.icon}
                      alt={specialty.name}
                      width={35}
                      height={35}
                      style={{ filter: "hue-rotate(320deg)" }}
                    />
                  </div>
                  <h5
                    className="fw-bold"
                    style={{ 
                      color: "#000", 
                      fontSize: "1rem",
                      margin: 0,
                      ...styles.heading 
                    }}
                  >
                    {specialty.name}
                  </h5>
                </div>
              </div>
            ))}
          </div>

          {/* View All Button */}
          <div className="text-center mb-5">
            <button
              className="btn text-white fw-bold px-4 py-2"
              style={{
                background: "#8C181B",
                borderRadius: "6px",
                border: "none",
                fontSize: "1rem",
                minWidth: "120px",
                ...styles.bold,
              }}
            >
              View All
            </button>
          </div>

          {/* Get Affordable Healthcare Section */}
          <div
            style={{
              backgroundColor: "#f8f9fa",
              borderRadius: "16px",
              padding: "60px 40px",
              marginTop: "80px",
            }}
          >
            <div className="text-center mb-5">
              <h2
                className="fw-bold mb-4"
                style={{
                  color: "#000",
                  fontSize: "2rem",
                  maxWidth: "800px",
                  margin: "0 auto 30px",
                  ...styles.heading,
                }}
              >
                Get Affordable, Reliable Healthcare – Anytime, Anywhere
              </h2>
              <p
                className="text-muted mb-5"
                style={{
                  fontSize: "1rem",
                  maxWidth: "600px",
                  margin: "0 auto",
                  lineHeight: "1.6",
                  color: "#666",
                  ...styles.subheading,
                }}
              >
                Lorem ipsum dolor sit amet, consectetur adipiscing elit. Elementum nisl aliquet volutpat pellentesque volutpat est. Sapien in etiam vitae nibh nunc mattis imperdiet sed nullam.
              </p>
            </div>

            {/* Two Column Feature Section */}
            <div className="row g-4 mb-5">
              <div className="col-md-6">
                <div className="text-center p-4">
                  <div
                    className="d-flex align-items-center justify-content-center rounded-circle mb-3 mx-auto"
                    style={{
                      background: "#fff",
                      width: "80px",
                      height: "80px",
                      border: "2px solid #8C181B",
                    }}
                  >
                    <Image
                      src="/images/medicalservicesicon1.svg"
                      alt="Accessible Care"
                      width={40}
                      height={40}
                      style={{ filter: "hue-rotate(320deg)" }}
                    />
                  </div>
                  <h4
                    className="fw-bold mb-3"
                    style={{ 
                      color: "#000",
                      fontSize: "1.2rem",
                      ...styles.heading 
                    }}
                  >
                    Accessible Care Without The Wait
                  </h4>
                  <p
                    className="text-muted"
                    style={{
                      fontSize: "0.95rem",
                      lineHeight: "1.6",
                      color: "#666",
                      ...styles.subheading,
                    }}
                  >
                    Don't let high costs or long wait times stop you from getting the care you need. Get medical advice quickly and affordably, without the hassle of long appointments or expensive bills.
                  </p>
                </div>
              </div>
              <div className="col-md-6">
                <div className="text-center p-4">
                  <div
                    className="d-flex align-items-center justify-content-center rounded-circle mb-3 mx-auto"
                    style={{
                      background: "#fff",
                      width: "80px",
                      height: "80px",
                      border: "2px solid #8C181B",
                    }}
                  >
                    <Image
                      src="/images/medicalservicesicon2.svg"
                      alt="Smarter Healthcare"
                      width={40}
                      height={40}
                      style={{ filter: "hue-rotate(320deg)" }}
                    />
                  </div>
                  <h4
                    className="fw-bold mb-3"
                    style={{ 
                      color: "#000",
                      fontSize: "1.2rem",
                      ...styles.heading 
                    }}
                  >
                    Join The Smarter Healthcare Movement
                  </h4>
                  <p
                    className="text-muted"
                    style={{
                      fontSize: "0.95rem",
                      lineHeight: "1.6",
                      color: "#666",
                      ...styles.subheading,
                    }}
                  >
                    Join thousands who are choosing smarter, more affordable virtual healthcare solutions. Experience convenient, high-quality care that fits your schedule and budget.
                  </p>
                </div>
              </div>
            </div>

            {/* Final Call to Action */}
            <div className="text-center">
              <button
                className="btn text-white fw-bold px-5 py-3"
                style={{
                  background: "#8C181B",
                  borderRadius: "8px",
                  border: "none",
                  fontSize: "1.1rem",
                  ...styles.bold,
                }}
              >
                Sign Up & Consult a Doctor Now
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default Specialities;
