"use client";
import React, { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";

const About = () => {
  const router = useRouter();
  const [hoveredCard, setHoveredCard] = useState(null);

  const styles = {
    heading: {
      fontFamily: "Gilroy-Bold, sans-serif",
    },
    subheading: {
      fontFamily: "Gilroy-Medium, sans-serif",
    },
    regular: {
      fontFamily: "Gilroy-Regular, sans-serif",
    },
    bold: {
      fontFamily: "Gilroy-Bold, sans-serif",
    },
  };

  const features = [
    {
      icon: "/images/medicalservicesicon1.svg",
      title: "24/7 Availability",
      description: "Access healthcare whenever you need it, day or night"
    },
    {
      icon: "/images/heart.svg",
      title: "Expert Care",
      description: "Connect with verified medical professionals"
    },
    {
      icon: "/images/medicalservicesicon2.svg",
      title: "Affordable Pricing",
      description: "Quality healthcare at prices that won't break the bank"
    }
  ];

  return (
    <>
      <style jsx>{`
        @keyframes fadeInUp {
          from {
            opacity: 0;
            transform: translateY(30px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        @keyframes slideInLeft {
          from {
            opacity: 0;
            transform: translateX(-50px);
          }
          to {
            opacity: 1;
            transform: translateX(0);
          }
        }

        @keyframes slideInRight {
          from {
            opacity: 0;
            transform: translateX(50px);
          }
          to {
            opacity: 1;
            transform: translateX(0);
          }
        }

        .animate-fade-in-up {
          animation: fadeInUp 0.8s ease-out forwards;
        }

        .animate-slide-in-left {
          animation: slideInLeft 0.8s ease-out forwards;
        }

        .animate-slide-in-right {
          animation: slideInRight 0.8s ease-out forwards;
        }

        .feature-card {
          transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
          position: relative;
          overflow: hidden;
        }

        .feature-card::before {
          content: '';
          position: absolute;
          top: 0;
          left: -100%;
          width: 100%;
          height: 100%;
          background: linear-gradient(90deg, transparent, rgba(181, 97, 108, 0.1), transparent);
          transition: left 0.5s ease;
        }

        .feature-card:hover::before {
          left: 100%;
        }

        .feature-card:hover {
          transform: translateY(-8px);
          box-shadow: 0 20px 40px rgba(140, 24, 27, 0.15);
        }

        .checkmark {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 24px;
          height: 24px;
          border-radius: 50%;
          background: linear-gradient(135deg, #B5616C, #8C181B);
          margin-right: 12px;
          flex-shrink: 0;
          box-shadow: 0 2px 8px rgba(140, 24, 27, 0.2);
        }

        .checkmark-icon {
          color: white;
          font-size: 14px;
          font-weight: bold;
        }

        .stat-card {
          background: white;
          border-radius: 20px;
          padding: 30px;
          text-align: center;
          transition: all 0.3s ease;
          border: 2px solid transparent;
        }

        .stat-card:hover {
          border-color: #B5616C;
          transform: scale(1.05);
        }

        .gradient-text {
          background: linear-gradient(135deg, #B5616C, #8C181B);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
        }

        .image-wrapper {
          position: relative;
          border-radius: 20px;
          overflow: hidden;
          box-shadow: 0 10px 30px rgba(0, 0, 0, 0.1);
          transition: transform 0.3s ease;
        }

        .image-wrapper:hover {
          transform: scale(1.02);
        }

        .cta-button {
          background: linear-gradient(135deg, #B5616C, #8C181B);
          transition: all 0.3s ease;
          box-shadow: 0 4px 15px rgba(140, 24, 27, 0.3);
        }

        .cta-button:hover {
          transform: translateY(-2px);
          box-shadow: 0 6px 20px rgba(140, 24, 27, 0.4);
          background: linear-gradient(135deg, #8C181B, #B5616C);
        }

        .section-tag {
          display: inline-block;
          padding: 8px 20px;
          background: linear-gradient(135deg, rgba(181, 97, 108, 0.1), rgba(140, 24, 27, 0.1));
          border-radius: 30px;
          color: #8C181B;
          font-size: 0.9rem;
          font-weight: 600;
          margin-bottom: 20px;
          border: 1px solid rgba(140, 24, 27, 0.2);
        }

        @media (max-width: 768px) {
          .feature-card {
            margin-bottom: 20px;
          }
        }
      `}</style>

      <div
        style={{
          background: "linear-gradient(180deg, #ffffff 0%, #fef5f6 50%, #ffffff 100%)",
          minHeight: "100vh",
          paddingTop: "100px",
          paddingBottom: "60px",
        }}
      >
        <div className="container">
          {/* Hero Section */}
          <div className="text-center mb-5 animate-fade-in-up">
            <span className="section-tag" style={styles.bold}>ABOUT MEDCROSSING</span>
            <h1
              className="fw-bold mb-4"
              style={{
                fontSize: "clamp(2.5rem, 5vw, 3.5rem)",
                background: "linear-gradient(135deg, #8C181B, #B5616C)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                backgroundClip: "text",
                lineHeight: "1.2",
                ...styles.heading,
              }}
            >
              Your Health, Your Way
            </h1>
            <p
              className="mb-4"
              style={{
                fontSize: "1.3rem",
                color: "#2c3e50",
                maxWidth: "700px",
                margin: "0 auto",
                lineHeight: "1.8",
                ...styles.subheading,
              }}
            >
              Affordable & Accessible Medical Care
            </p>
            <p
              style={{
                fontSize: "1.05rem",
                color: "#6c757d",
                maxWidth: "650px",
                margin: "0 auto",
                lineHeight: "1.7",
                ...styles.regular,
              }}
            >
              We bring expert medical consultations to your fingertips—fast, affordable, and tailored to your needs. No more expensive healthcare or long wait times.
            </p>
          </div>

          {/* Feature Cards */}
          <div className="row mb-5 g-4">
            {features.map((feature, index) => (
              <div key={index} className="col-md-4">
                <div
                  className="feature-card"
                  onMouseEnter={() => setHoveredCard(index)}
                  onMouseLeave={() => setHoveredCard(null)}
                  style={{
                    background: "white",
                    borderRadius: "20px",
                    padding: "35px 25px",
                    height: "100%",
                    textAlign: "center",
                    boxShadow: "0 5px 20px rgba(0, 0, 0, 0.08)",
                    border: "2px solid transparent",
                    borderColor: hoveredCard === index ? "#B5616C" : "transparent",
                  }}
                >
                  <div
                    style={{
                      width: "70px",
                      height: "70px",
                      borderRadius: "50%",
                      background: hoveredCard === index 
                        ? "linear-gradient(135deg, #B5616C, #8C181B)"
                        : "linear-gradient(135deg, rgba(181, 97, 108, 0.1), rgba(140, 24, 27, 0.1))",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      margin: "0 auto 20px",
                      transition: "all 0.3s ease",
                    }}
                  >
                    <Image
                      src={feature.icon}
                      alt={feature.title}
                      width={35}
                      height={35}
                      style={{
                        filter: hoveredCard === index ? "brightness(0) invert(1)" : "none",
                        transition: "filter 0.3s ease",
                      }}
                    />
                  </div>
                  <h4
                    style={{
                      fontSize: "1.3rem",
                      color: "#2c3e50",
                      marginBottom: "12px",
                      ...styles.bold,
                    }}
                  >
                    {feature.title}
                  </h4>
                  <p
                    style={{
                      fontSize: "0.95rem",
                      color: "#6c757d",
                      lineHeight: "1.6",
                      marginBottom: 0,
                      ...styles.regular,
                    }}
                  >
                    {feature.description}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* Healthcare Challenges Section */}
          <div className="row align-items-center mb-5 py-4">
            <div className="col-lg-6 mb-4 animate-slide-in-left">
              <div className="image-wrapper">
                <Image
                  src="/images/doctor.svg"
                  alt="Healthcare Professional"
                  width={600}
                  height={450}
                  style={{
                    width: "100%",
                    height: "auto",
                    display: "block",
                  }}
                  priority
                />
              </div>
            </div>
            <div className="col-lg-6 mb-4 ps-lg-5 animate-slide-in-right">
              <span className="section-tag" style={styles.bold}>OUR SOLUTIONS</span>
              <h2
                className="fw-bold mb-4"
                style={{
                  fontSize: "clamp(1.8rem, 4vw, 2.5rem)",
                  color: "#2c3e50",
                  lineHeight: "1.3",
                  ...styles.heading,
                }}
              >
                Healthcare Challenges, <span className="gradient-text">Solved</span>
              </h2>
              <p
                className="mb-4"
                style={{
                  fontSize: "1rem",
                  color: "#6c757d",
                  lineHeight: "1.7",
                  ...styles.regular,
                }}
              >
                We understand the obstacles you face in accessing quality healthcare. That's why we've built a platform that addresses each challenge head-on.
              </p>
              <div style={styles.regular}>
                {[
                  "High Medical Costs",
                  "Compassionate Physicians Who Care",
                  "No Language Barriers",
                  "Zero Wait Times",
                  "Holistic Treatment Options",
                  "Real-time Vital Sign Monitoring",
                  "Easy Access to Specialists",
                  "Flexible Scheduling"
                ].map((item, index) => (
                  <div
                    key={index}
                    className="d-flex align-items-center mb-3"
                    style={{
                      padding: "12px 0",
                      borderBottom: index < 7 ? "1px solid #f0f0f0" : "none",
                    }}
                  >
                    <span className="checkmark">
                      <span className="checkmark-icon">✓</span>
                    </span>
                    <span
                      style={{
                        color: "#2c3e50",
                        fontSize: "1.05rem",
                        fontWeight: "500",
                      }}
                    >
                      {item}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Statistics Section */}
          <div
            className="row mb-5 py-5"
            style={{
              background: "linear-gradient(135deg, rgba(181, 97, 108, 0.05), rgba(140, 24, 27, 0.05))",
              borderRadius: "30px",
              padding: "50px 20px",
            }}
          >
            <div className="col-md-4 mb-4 mb-md-0">
              <div className="stat-card">
                <h3
                  className="gradient-text mb-2"
                  style={{
                    fontSize: "3rem",
                    fontWeight: "bold",
                    ...styles.heading,
                  }}
                >
                  1000+
                </h3>
                <p
                  style={{
                    color: "#6c757d",
                    fontSize: "1.1rem",
                    marginBottom: 0,
                    ...styles.medium,
                  }}
                >
                  Verified Doctors
                </p>
              </div>
            </div>
            <div className="col-md-4 mb-4 mb-md-0">
              <div className="stat-card">
                <h3
                  className="gradient-text mb-2"
                  style={{
                    fontSize: "3rem",
                    fontWeight: "bold",
                    ...styles.heading,
                  }}
                >
                  50k+
                </h3>
                <p
                  style={{
                    color: "#6c757d",
                    fontSize: "1.1rem",
                    marginBottom: 0,
                    ...styles.medium,
                  }}
                >
                  Happy Patients
                </p>
              </div>
            </div>
            <div className="col-md-4">
              <div className="stat-card">
                <h3
                  className="gradient-text mb-2"
                  style={{
                    fontSize: "3rem",
                    fontWeight: "bold",
                    ...styles.heading,
                  }}
                >
                  24/7
                </h3>
                <p
                  style={{
                    color: "#6c757d",
                    fontSize: "1.1rem",
                    marginBottom: 0,
                    ...styles.medium,
                  }}
                >
                  Available Support
                </p>
              </div>
            </div>
          </div>

          {/* Expert Specialists Section */}
          <div className="row align-items-center mb-5 py-4">
            <div className="col-lg-6 mb-4 order-lg-1 pe-lg-5 animate-slide-in-left">
              <span className="section-tag" style={styles.bold}>SPECIALIZATIONS</span>
              <h2
                className="fw-bold mb-4"
                style={{
                  fontSize: "clamp(1.8rem, 4vw, 2.5rem)",
                  color: "#2c3e50",
                  lineHeight: "1.3",
                  ...styles.heading,
                }}
              >
                Expert Specialists <span className="gradient-text">Available</span>
              </h2>
              <p
                className="mb-4"
                style={{
                  fontSize: "1rem",
                  color: "#6c757d",
                  lineHeight: "1.7",
                  ...styles.regular,
                }}
              >
                Connect with top-tier medical professionals across various specializations, all from the comfort of your home.
              </p>
              <div style={styles.regular}>
                {[
                  "General & Family Medicine",
                  "Dermatology Online",
                  "Ayurvedic, Homeopathic & Herbal Medicine",
                  "Mental Health Support",
                  "Diet & Fitness Coaching"
                ].map((specialty, index) => (
                  <div
                    key={index}
                    className="d-flex align-items-center mb-3"
                    style={{
                      padding: "12px 0",
                      borderBottom: index < 4 ? "1px solid #f0f0f0" : "none",
                    }}
                  >
                    <span className="checkmark">
                      <span className="checkmark-icon">✓</span>
                    </span>
                    <span
                      style={{
                        color: "#2c3e50",
                        fontSize: "1.05rem",
                        fontWeight: "500",
                      }}
                    >
                      {specialty}
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <div className="col-lg-6 mb-4 order-lg-2 animate-slide-in-right">
              <div className="image-wrapper">
                <Image
                  src="/images/doctor1.svg"
                  alt="Medical Team"
                  width={600}
                  height={450}
                  style={{
                    width: "100%",
                    height: "auto",
                    display: "block",
                  }}
                />
              </div>
            </div>
          </div>

          {/* Call to Action */}
          <div
            className="text-center py-5"
            style={{
              background: "linear-gradient(135deg, rgba(181, 97, 108, 0.08), rgba(140, 24, 27, 0.08))",
              borderRadius: "30px",
              padding: "60px 30px",
            }}
          >
            <h3
              className="fw-bold mb-3"
              style={{
                fontSize: "clamp(1.5rem, 3vw, 2rem)",
                color: "#2c3e50",
                ...styles.heading,
              }}
            >
              Ready to Experience Better Healthcare?
            </h3>
            <p
              className="mb-4"
              style={{
                fontSize: "1.1rem",
                color: "#6c757d",
                maxWidth: "600px",
                margin: "0 auto 30px",
                ...styles.regular,
              }}
            >
              Join thousands of satisfied patients who've found their perfect healthcare match
            </p>
            <button
              onClick={() => router.push('/find-doctor')}
              className="cta-button btn text-white fw-bold px-5 py-3"
              style={{
                border: "none",
                borderRadius: "12px",
                fontSize: "1.1rem",
                ...styles.bold,
              }}
            >
              Find Your Doctor & Book Now
            </button>
          </div>
        </div>
      </div>
    </>
  );
};

export default About;