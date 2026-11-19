"use client";
import React, { useState, useEffect, memo, useCallback } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { useAuth } from "../../context/AuthContext";
// Styles now imported globally in layout
import "../../styles/auth-modal.css";

import Hero from "../Hero";
import HomeArticles from "./HomeArticles";

const SectionSkeleton = ({ rows = 3 }) => (
  <section className="section-loading" aria-hidden="true">
    <div className="container">
      {Array.from({ length: rows }).map((_, index) => (
        <div
          key={index}
          style={{
            height: "140px",
            borderRadius: "16px",
            background:
              "linear-gradient(90deg, rgba(240,240,240,0.6) 0%, rgba(230,230,230,0.8) 50%, rgba(240,240,240,0.6) 100%)",
            marginBottom: "16px",
            animation: "section-skeleton-pulse 0.5s ease-in-out infinite",
          }}
        />
      ))}
    </div>
    <style jsx>{`
      @keyframes section-skeleton-pulse {
        0% { opacity: 0.45; }
        50% { opacity: 0.9; }
        100% { opacity: 0.45; }
      }
    `}</style>
  </section>
);

const TelehealthSection = dynamic(() => import("./TelehealthSection"), {
  loading: () => <SectionSkeleton rows={3} />,
  ssr: true,
});

const FaqSection = dynamic(() => import("./FaqSection"), {
  loading: () => <SectionSkeleton rows={4} />,
  ssr: true,
});

const ComprehensiveServicesSection = dynamic(
  () => import("./ComprehensiveServicesSection"),
  {
    loading: () => <SectionSkeleton rows={2} />,
    ssr: true,
  }
);

const HomePage = memo(() => {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [expandedService, setExpandedService] = useState(null);
  // Added chatbot state

  // Process tutorial carousel state (desktop only)
  const [currentProcessStep, setCurrentProcessStep] = useState(0);

  const toggleService = useCallback((index) => {
    setExpandedService(expandedService === index ? null : index);
  }, [expandedService]);

  // Handle pharmacy section access - directly go to products
  const handlePharmacyAccess = useCallback(() => {
    // Directly redirect to products page (no authentication check needed here)
    router.push("/products"); // Redirect to products page
  }, [router]);

  // Handle appointment booking
  const handleAppointmentBooking = useCallback(() => {
    // Guests can browse and start booking freely — login is only requested
    // at the moment they try to confirm an actual appointment.
    router.push("/patient-dashboard?section=categories");
  }, [router]);

  // Process steps data
  const processSteps = [
    {
      id: 1,
      title: "Step 1: Create Your Account",
      subtitle: "Sign up and complete your profile",
      description: "Start your healthcare journey by creating a secure account. Fill in your basic information, medical history, and preferences to get personalized recommendations.",
      features: [
        "Quick 2-minute registration",
        "Secure data encryption",
        "Medical history setup",
        "Insurance information"
      ],
  mockupImage: "/images/ourprocesslogo1.svg", // Add your mockup images
  icon: "/images/ourprocessicon.svg"
    },
    {
      id: 2,
      title: "Step 2: Browse & Select Doctor",
      subtitle: "Find the perfect healthcare provider",
      description: "Search through our verified network of medical professionals. Filter by specialty, location, availability, and patient reviews to find your ideal doctor.",
      features: [
        "Advanced search filters",
        "Verified medical professionals",
        "Patient reviews & ratings",
        "Real-time availability"
      ],
  mockupImage: "/images/step2-browse.png",
  icon: "/images/ourprocessicon3.svg"
    },
    {
      id: 3,
      title: "Step 3: Book Your Appointment",
      subtitle: "Schedule at your convenience",
      description: "Choose your preferred date and time slot. Our smart booking system ensures seamless scheduling with instant confirmation and calendar integration.",
      features: [
        "Real-time slot availability",
        "Instant confirmation",
        "Calendar sync",
        "Reminder notifications"
      ],
  mockupImage: "/images/step3-booking.png",
  icon: "/images/ourprocessicon2.svg"
    },
    {
      id: 4,
      title: "Step 4: Join Video Consultation",
      subtitle: "Connect with your doctor securely",
      description: "Experience high-quality video consultations from anywhere. Our HIPAA-compliant platform ensures privacy while providing crystal-clear audio and video.",
      features: [
        "HD video & audio quality",
        "HIPAA-compliant security",
        "Screen sharing capability",
        "Recording available"
      ],
  mockupImage: "/images/step4-consultation.png",
  icon: "/images/ourprocessicon4.svg"
    },
    {
      id: 5,
      title: "Step 5: Receive Care & Follow-up",
      subtitle: "Get your personalized treatment plan",
      description: "Receive digital prescriptions, treatment plans, and follow-up instructions. Access everything through your secure patient portal anytime, anywhere.",
      features: [
        "Digital prescriptions",
        "Treatment plans",
        "Lab order management",
        "Follow-up scheduling"
      ],
      mockupImage: "/images/step5-care.png",
      icon: "/images/ourprocessicon3.svg"
    }
  ];

  const goToProcessStep = (index) => {
    setCurrentProcessStep(index);
  };

  // Placeholder for styles, as they are not defined in the provided snippets.
  // In a real scenario, you would import or define these styles.
  const styles = {};

  // Add home-page class to body for fixed navbar on mobile
  useEffect(() => {
    document.body.classList.add('home-page-active');
    return () => {
      document.body.classList.remove('home-page-active');
    };
  }, []);

  return (
    <div className="home-page">
      <Hero />
      <HomeArticles />

      {/* How it works section */}
      {/* <section className="how-it-works-section">
        <div className="container">
          <div className=" ">
            <div className="">
              <div className="works-content">
                <h2 className="works-heading">Medcrossing How it works</h2>
                <div>
   
                  <video
                    src="/vedio/consultaion1.mp4"
                    controls
                    autoPlay
                    muted
                    loop
                    className="hero-image img-fluid d-block mx-auto w-100"
                    style={{ maxWidth: "100%", height: "auto" }}
                  >
                    Your browser does not support the video tag.
                  </video>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section> */}

      {/* Our Process - Interactive Tutorial Section */}
      <section className="our-process-section">
        <div className="container">
          <div className="row">
            <div className="col-12 text-center">
              <h2 className="process-heading">Medcrossing How it works</h2>
              <p className="process-subtitle">
                Follow this simple step-by-step guide to experience seamless healthcare with Medcrossing
              </p>
            </div>
          </div>

          {/* Interactive Process Tutorial */}
          <div className="process-tutorial-container">
            <div className="row align-items-center">
              {/* Left Side - Process Content */}
              <div className="col-lg-6 col-12">
                <div className="process-content">
                  {/* Step Indicator - Mobile: horizontal arrows, Desktop: vertical */}
                  <div className="step-indicators mb-4">
                    {processSteps.map((step, index) => (
                      <button
                        key={step.id}
                        className={`step-indicator ${index === currentProcessStep ? 'active' : ''}`}
                        onClick={() => goToProcessStep(index)}
                        aria-label={`Go to step ${index + 1}`}
                      >
                        <span className="step-number">{index + 1}</span>
                        <span className="step-line"></span>
                      </button>
                    ))}
                  </div>

                  {/* Current Step Content */}
                  <div className="current-step-content">
                    <div className="step-icon-title">
                      <div className="step-icon">
                        <Image
                          src={processSteps[currentProcessStep].icon}
                          alt={processSteps[currentProcessStep].title}
                            width={34}
                            height={404}
                            priority={currentProcessStep === 0}
                            sizes="34px"
                            decoding="async"
                        />
                      </div>
                      <div className="step-text">
                        <h3 className="step-title">{processSteps[currentProcessStep].title}</h3>
                        <p className="step-subtitle">{processSteps[currentProcessStep].subtitle}</p>
                      </div>
                    </div>

                    <p className="step-description">
                      {processSteps[currentProcessStep].description}
                    </p>

                    <div className="step-features">
                      <h4>What you'll get:</h4>
                      <ul>
                        {processSteps[currentProcessStep].features.map((feature, index) => (
                          <li key={index}>
                            <i className="fas fa-check-circle"></i>
                            {feature}
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Navigation Buttons - Desktop Only */}
                    <div className="step-navigation d-none d-md-flex">
                      <button 
                        className="nav-btn prev-btn" 
                        onClick={() => setCurrentProcessStep((prev) => (prev - 1 + processSteps.length) % processSteps.length)}
                        disabled={currentProcessStep === 0}
                      >
                        <i className="fas fa-chevron-left"></i>
                        Previous
                      </button>
                      
                      <span className="step-counter">
                        {currentProcessStep + 1} of {processSteps.length}
                      </span>
                      
                      <button 
                        className="nav-btn next-btn" 
                        onClick={() => setCurrentProcessStep((prev) => (prev + 1) % processSteps.length)}
                        disabled={currentProcessStep === processSteps.length - 1}
                      >
                        Next
                        <i className="fas fa-chevron-right"></i>
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Side - Visual Mockup - Desktop Only */}
              <div className="col-lg-6 d-none d-lg-block">
                <div className="process-visual">
                  <div className="mockup-container">
                    {/* Browser/Phone Mockup Frame */}
                    <div className="device-frame">
                      <div className="device-header">
                        <div className="device-dots">
                          <span></span>
                          <span></span>
                          <span></span>
                        </div>
                        <div className="device-url">medcrossing.com</div>
                      </div>
                      <div className="device-screen" style={{ minHeight: 350 }}>
                        {/* Placeholder for step mockup image */}
                        <div className="step-mockup" style={{ aspectRatio: "4 / 3" }}>
                          <Image
                            src={`/images/patientsearchingicon.svg`}
                            alt={`${processSteps[currentProcessStep].title} mockup`}
                            width={960}
                            height={720}
                            className="mockup-image"
                            sizes="(min-width: 1200px) 520px, (min-width: 992px) 440px, 100vw"
                            priority
                            decoding="async"
                          />
                          
                          {/* Animated Elements */}
                          <div className="mockup-overlay">
                            <div >
                              <div ></div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Progress Bar - Desktop Only */}
            <div className="row mt-4 d-none d-md-block">
              <div className="col-12">
                <div className="progress-container">
                  <div className="progress-bar">
                    <div 
                      className="progress-fill"
                      style={{ width: `${((currentProcessStep + 1) / processSteps.length) * 100}%` }}
                    ></div>
                  </div>
                  <div className="progress-text">
                    Step {currentProcessStep + 1} of {processSteps.length} completed
                  </div>
                </div>
              </div>
            </div>

            {/* Auto-play Controls - Removed for all devices */}

          </div>
        </div>
      </section>
      <TelehealthSection
        onPharmacyAccess={handlePharmacyAccess}
        loading={loading}
      />

      <FaqSection
        expandedService={expandedService}
        onToggleService={toggleService}
      />

      <ComprehensiveServicesSection
        onAppointmentBooking={handleAppointmentBooking}
        loading={loading}
      />
    </div>
  );
});

HomePage.displayName = 'HomePage';

export default HomePage;