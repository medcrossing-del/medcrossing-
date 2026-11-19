"use client";
import React, { useState, useEffect, useCallback, memo } from "react";
import Image from "next/image";
import Link from "next/link";
import "../styles/hero-animations.css";

const Hero = memo(() => {
  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedSpecialist, setSelectedSpecialist] = useState("");
  const [medicalCondition, setMedicalCondition] = useState("");
  const [userName, setUserName] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [errors, setErrors] = useState({
    name: "",
    email: ""
  });

  const specialistOptions = {
    medical: [
      {
        value: "general-physician",
        label: "General Physician (For any general medical conditions)",
      },
      { value: "child-specialist", label: "Paediatrician ( child specialist)" },
      {
        value: "gynecologist",
        label: "Gynecologist (Women reproductive health)",
      },
      {
        value: "cardiologist",
        label:
          "Cardiologist ( heart, blood pressure and major blood vessel specialist)",
      },
      {
        value: "ent-specialist",
        label: "ENT ( ear, nose and throat specialist)",
      },
      {
        value: "dermatologist",
        label: "Dermatologist (Skin, hair, and nail doctor)",
      },
      {
        value: "Diabetologist",
        label: "Diabetologist ( sugar specialist)",
      },
      {
        value: "urologist",
        label: "Urologist (Urinary tract and male reproductive issues)",
      },
      { value: "psychiatrist", label: "Psychiatrist (Mental health issues)" },
      { value: "other", label: "Other - Enter your medical condition" },
    ],
    wellness: [
      {
        value: "psychotherapist",
        label: "Psychotherapist (Mental and emotional health)",
      },
      {
        value: "dietitian",
        label: "Dietitian (Expert on food and nutrition health)",
      },
    ],
    eastern: [
      { value: "hakeemi", label: "Hakeemi" },
      { value: "ayurvedic", label: "Ayurvedic" },
    ],
  };

  const handleCategoryChange = useCallback((e) => {
    setSelectedCategory(e.target.value);
    setSelectedSpecialist(""); // Reset specialist when category changes
    setMedicalCondition(""); // Reset medical condition when category changes
  }, []);

  const handleSpecialistChange = useCallback((e) => {
    setSelectedSpecialist(e.target.value);
  }, []);

  const handleMedicalConditionChange = useCallback((e) => {
    setMedicalCondition(e.target.value);
  }, []);

  const handleNameChange = useCallback((e) => {
    setUserName(e.target.value);
    if (errors.name) {
      setErrors(prev => ({ ...prev, name: "" }));
    }
  }, [errors.name]);

  const handleEmailChange = useCallback((e) => {
    setUserEmail(e.target.value);
    if (errors.email) {
      setErrors(prev => ({ ...prev, email: "" }));
    }
  }, [errors.email]);

  const getSpecialistOptions = useCallback(() => {
    return specialistOptions[selectedCategory] || [];
  }, [selectedCategory]);

  const shouldShowSpecialistSelect = () => {
    return selectedCategory && selectedCategory !== "homeopath";
  };

  const handleSearchDoctor = async () => {
    // Clear previous errors
    setErrors({ name: "", email: "" });
    
    let hasErrors = false;
    const newErrors = { name: "", email: "" };

    // Validation: Check if name and email are provided
    if (!userName.trim()) {
      newErrors.name = "Name is required";
      hasErrors = true;
    }

    if (!userEmail.trim()) {
      newErrors.email = "Email is required";
      hasErrors = true;
    } else {
      // Basic email validation
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(userEmail.trim())) {
        newErrors.email = "Please enter a valid email address";
        hasErrors = true;
      }
    }

    if (hasErrors) {
      setErrors(newErrors);
      // Also show alert for mobile compatibility
      if (newErrors.name) {
        alert(newErrors.name);
      } else if (newErrors.email) {
        alert(newErrors.email);
      }
      return;
    }

    // Store user consultation request in database
    try {
      const { collection, addDoc } = await import("firebase/firestore");
      const { db } = await import("../lib/firebase");

      const consultationRequest = {
        name: userName.trim(),
        email: userEmail.trim(),
        healthcareProvider: selectedCategory,
        specialist: selectedSpecialist,
        medicalCondition:
          selectedSpecialist === "other" ? medicalCondition : "",
        createdAt: new Date().toISOString(),
        status: "pending",
      };

      await addDoc(
        collection(db, "user-search-consultation-data"),
        consultationRequest,
      );

      // Store in localStorage for immediate use
      localStorage.setItem(
        "consultationRequest",
        JSON.stringify(consultationRequest),
      );

    } catch (error) {
      console.error("Error storing consultation request:", error);
    }

    // Redirect to find doctor page
    window.location.href = "/find-doctor";
  };
  return (
    <section
      className="hero-section hero-section--immersive"
      aria-labelledby="home-hero-heading">
      <div className="hero-immersive">
        <Image
          src="/images/home-hero-healthcare-clean.jpg"
          alt="Patient on a video consultation with a MedCrossing doctor"
          fill
          priority
          fetchPriority="high"
          quality={85}
          sizes="100vw"
          className="hero-immersive-image"
        />
        <div className="hero-immersive-overlay" aria-hidden="true" />

        <div className="hero-immersive-content">
          <span className="hero-immersive-eyebrow">Your care, your way</span>
          <h1 id="home-hero-heading" className="hero-immersive-heading">
            Your health.{" "}
            <span className="hero-immersive-accent">Our connection.</span>
          </h1>
          <p className="hero-immersive-copy hero-immersive-tagline" lang="ur" dir="rtl">
            آپ کی صحت، ہماری ترجیح!
          </p>

          <div className="hero-immersive-actions">
            <Link href="/find-doctor" className="hero-immersive-btn primary">
              Find a Doctor/Healthcare Provider
            </Link>
            <Link
              href="/patient-dashboard?section=categories"
              className="hero-immersive-btn secondary"
              lang="ur"
              dir="rtl"
            >
              ڈاکٹرز دریافت کریں
            </Link>
          </div>

          <p className="hero-immersive-signin">
            Already with MedCrossing? <Link href="/signup">Sign In</Link>
          </p>

          <ul className="hero-immersive-trust">
            <li>Verified doctors</li>
            <li>Secure video consultations</li>
            <li>Digital prescriptions</li>
          </ul>
        </div>
      </div>
    </section>
  );
});

Hero.displayName = 'Hero';

export default Hero;
