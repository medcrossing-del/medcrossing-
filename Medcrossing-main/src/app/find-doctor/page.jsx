"use client";
import React, { useState, useEffect } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { getAllDoctors, getAllVipDoctors } from "../../lib/firestore";

import { getNextAvailableSlot } from "../../lib/availability";

// Turns a { date, time, isToday, isTomorrow } result from
// getNextAvailableSlot into a short label for a doctor card, e.g.
// "Today at 3:00 PM", "Tomorrow at 9:00 AM", or "Fri, Jun 12 · 10:30 AM".
const formatNextAvailability = (entry) => {
  if (!entry || !entry.date || !entry.time) return null;

  if (entry.isToday) return `Today at ${entry.time}`;
  if (entry.isTomorrow) return `Tomorrow at ${entry.time}`;

  const [year, month, day] = entry.date.split("-").map(Number);
  const dateObj = new Date(year, month - 1, day);
  const dateLabel = dateObj.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

  return `${dateLabel} · ${entry.time}`;
};  

export default function FindDoctorPage() {
  const router = useRouter();
  const [searchFilters, setSearchFilters] = useState({
    speciality: "",
    doctorName: "",
    keyword: "",
  });

  const [doctorTypeFilter, setDoctorTypeFilter] = useState("all"); // "all", "vip", "normal"

    // Earliest-availability lookup shown on each doctor card, keyed by doctor
  // id: undefined = not fetched yet, null = fetched but nothing free soon,
  // otherwise { date, time, isToday, isTomorrow }.
  const [nextAvailabilityByDoctor, setNextAvailabilityByDoctor] = useState({});

  // Handle URL parameters for doctor type filtering
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const typeParam = urlParams.get("type");

    if (typeParam) {
      if (typeParam === "all") {
        setDoctorTypeFilter("all");
        setSearchFilters((prev) => ({ ...prev, speciality: "", keyword: "" }));
      } else if (typeParam === "wellness") {
        setDoctorTypeFilter("all");
        setSearchFilters((prev) => ({
          ...prev,
          speciality: "wellness",
          keyword: "",
        }));
      } else if (
        [
          "psychotherapist",
          "dietitian",
          "beautician",
          "massage-therapist",
          "fitness-trainer",
        ].includes(typeParam)
      ) {
        // Specific wellness provider types
        setDoctorTypeFilter("all");
        setSearchFilters((prev) => ({
          ...prev,
          speciality: "",
          keyword: typeParam,
        }));
      } else if (
        ["hakeemi", "ayurvedic", "acupuncturist"].includes(typeParam)
      ) {
        // Specific eastern medicine types
        setDoctorTypeFilter("all");
        setSearchFilters((prev) => ({
          ...prev,
          speciality: "",
          keyword: typeParam,
        }));
      } else {
        setDoctorTypeFilter("all");
        setSearchFilters((prev) => ({
          ...prev,
          speciality: typeParam,
          keyword: "",
        }));
      }
    }

    // A plain keyword search (e.g. from the home page's quick search) —
    // independent of `type`, so it works whether or not a type was also passed.
    const keywordParam = urlParams.get("keyword");
    if (keywordParam) {
      setSearchFilters((prev) => ({ ...prev, keyword: keywordParam }));
    }
  }, []);

  const [currentPage, setCurrentPage] = useState(1);
  const doctorsPerPage = 8;
  const [isTransitioning, setIsTransitioning] = useState(false);

  // Load real doctors from Firestore
  const [doctorsData, setDoctorsData] = useState([]);
  const [vipDoctorsData, setVipDoctorsData] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadDoctors = async () => {
      setLoading(true);
      try {
        const [normalResult, vipResult] = await Promise.all([
          getAllDoctors(),
          getAllVipDoctors(),
        ]);

        let normalDoctors = [];
        let vipDoctors = [];

        if (normalResult.success) {
          normalDoctors = normalResult.doctors;
        }

        if (vipResult.success) {
          vipDoctors = vipResult.vipDoctors;
        }

        setDoctorsData(normalDoctors);
        setVipDoctorsData(vipDoctors);
      } catch (error) {
        console.error("Error loading doctors:", error);
        setDoctorsData([]);
        setVipDoctorsData([]);
      } finally {
        setLoading(false);
      }
    };

    loadDoctors();
  }, []);

  // Helper function to get specialization display name
  const getSpecializationDisplay = (specialization) => {
    const specializationMap = {
      // Medical specializations
      "cardiology": "Cardiology",
      "cardiologist": "Cardiologist",
      "dermatology": "Dermatology", 
      "dermatologist": "Dermatologist",
      "neurology": "Neurology",
      "neurologist": "Neurologist",
      "pediatrics": "General Paediatrics",
      "child-specialist": "Child Specialist",
      "general": "General Medicine",
      "general-physician": "General Physician",
      "orthopedics": "Orthopedics",
      "orthopedist": "Orthopedist",
      "psychiatry": "Psychiatry",
      "psychiatrist": "Psychiatrist",
      "gynecology": "Gynecology",
      "gynecologist": "Gynecologist",
      "ent": "ENT Specialist",
      "ent-specialist": "ENT Specialist",
      "urologist": "Urologist",
      "urology": "Urology",
      // Wellness providers
      "dietitian": "Dietitian",
      "psychotherapist": "Psychotherapist",
      "beautician": "Beautician",
      "massage-therapist": "Massage Therapist",
      "fitness-trainer": "Fitness Trainer",
      // Eastern medicine
      "hakeemi": "Hakeemi",
      "ayurvedic": "Ayurvedic",
      "acupuncturist": "Acupuncturist",
      "homeopathy": "Homeopathy",
    };
    
    const lowerSpecialization = (specialization || "").toLowerCase();
    return (
      specializationMap[lowerSpecialization] || 
      // Capitalize first letter of each word as fallback
      (specialization || "General Medicine").replace(/\b\w/g, l => l.toUpperCase())
    );
  };

  // Helper function to get doctor type display name
  const getDoctorTypeDisplay = (doctorType) => {
    const typeMap = {
      medical: "Medical Doctor",
      wellness: "Wellness Provider",
      psychotherapist: "Psychotherapist",
      dietitian: "Dietitian",
      beautician: "Beautician",
      "massage-therapist": "Massage Therapist",
      "fitness-trainer": "Fitness Trainer",
      eastern: "Eastern Medicine",
      hakeemi: "Hakeemi",
      ayurvedic: "Ayurvedic",
      acupuncturist: "Acupuncturist",
      homeopathy: "Homeopathy",
    };
    return typeMap[doctorType] || doctorType || "Medical Doctor";
  };

  // Helper function to get doctor initials for placeholder
  const getDoctorInitials = (firstName, lastName) => {
    const first = (firstName || "").charAt(0).toUpperCase();
    const last = (lastName || "").charAt(0).toUpperCase();
    return first + last || "DR";
  };

  const getDoctorDisplayName = (firstName, lastName) => {
    const normalizedFirstName = (firstName || "")
      .replace(/^dr\.?\s+/i, "")
      .trim();
    const normalizedLastName = (lastName || "").trim();
    return `${normalizedFirstName}${normalizedLastName ? ` ${normalizedLastName}` : ""}`.trim();
  };

  // Helper function to check if profile image is valid (not a dummy/stock image)
  const isValidProfileImage = (imageUrl) => {
    if (!imageUrl || imageUrl.trim() === "") return false;
    
    // List of known dummy/stock image patterns to filter out
    const dummyImagePatterns = [
      "randomuser.me",
      "placeholder.com",
      "placehold.it", 
      "via.placeholder",
      "picsum.photos",
      "unsplash.com/photos",
      "images.unsplash.com",
      "pravatar.cc",
      "ui-avatars.com",
      "robohash.org",
      "cloudflare-ipfs.com",
      "/images/doctor.svg",
      "/images/doctor1.svg",
      "/images/doctor2.svg",
      "/images/doctor3.svg",
      "/images/doctor4.svg",
      "/images/doctor5.svg",
      "/images/doctor6.svg",
      "/images/doctor7.svg",
      "default-doctor",
      "dummy",
      "placeholder",
      "stock-photo",
      "sample-doctor",
    ];
    
    const lowerUrl = imageUrl.toLowerCase();
    return !dummyImagePatterns.some(pattern => lowerUrl.includes(pattern));
  };

  const specialities = [
    "General Medicine",
    "General Paediatrics",
    "Cardiology",
    "Dermatology",
    "Neurology",
    "Orthopedics",
    "Psychiatry",
    "Gynecology",
    "ENT Specialist",
  ];

  const doctorTypes = [
    "medical",
    "wellness",
    "homeopathy",
    "eastern",
    "hakeemi",
  ];

  const handleFilterChange = (field, value) => {
    setSearchFilters((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  // Filter doctors based on search criteria
  const getFilteredDoctors = () => {
    let filtered = [];

    // Filter by VIP/Normal status first
    if (doctorTypeFilter === "vip") {
      filtered = [...vipDoctorsData];
    } else if (doctorTypeFilter === "normal") {
      filtered = [...doctorsData];
    } else {
      // "all" - combine both with proper VIP marking
      filtered = [
        ...vipDoctorsData.map((doctor) => ({ ...doctor, isVipDoctor: true })),
        ...doctorsData.map((doctor) => ({ ...doctor, isVipDoctor: false })),
      ];
    }

    // Filter by doctor type (Healthcare Provider)
    if (searchFilters.speciality) {
      filtered = filtered.filter((doctor) => {
        const doctorType = (doctor.doctorType || "").toLowerCase();
        const selectedType = searchFilters.speciality.toLowerCase();

        // Handle wellness category which includes multiple types
        if (selectedType === "wellness") {
          return [
            "wellness",
            "psychotherapist",
            "dietitian",
            "beautician",
            "massage-therapist",
            "fitness-trainer",
          ].includes(doctorType);
        }

        // Handle eastern medicine category
        if (selectedType === "eastern") {
          return ["eastern", "hakeemi", "ayurvedic", "acupuncturist"].includes(
            doctorType,
          );
        }

        return doctorType === selectedType;
      });
    }

    // Filter by doctor name (case-insensitive)
    if (searchFilters.doctorName) {
      filtered = filtered.filter((doctor) => {
        const fullName =
          `${doctor.firstName || ""} ${doctor.lastName || ""}`.toLowerCase();
        const searchName = searchFilters.doctorName.toLowerCase().trim();
        return fullName.includes(searchName);
      });
    }

    // Filter by keyword (search in speciality, name, doctor type, or bio)
    if (searchFilters.keyword) {
      const keyword = searchFilters.keyword.toLowerCase().trim();
      filtered = filtered.filter((doctor) => {
        const fullName =
          `${doctor.firstName || ""} ${doctor.lastName || ""}`.toLowerCase();
        
        // Get all possible specialization fields
        const specialization = (doctor.specialization || "").toLowerCase();
        const speciality = (doctor.speciality || "").toLowerCase();
        const doctorType = (doctor.doctorType || "").toLowerCase();
        const bio = (doctor.bio || "").toLowerCase();
        const hospitalAffiliation = (doctor.hospitalAffiliation || "").toLowerCase();
        
        // Check for partial matches in specialization and speciality (case-insensitive)
        if (specialization.includes(keyword) || speciality.includes(keyword)) {
          return true;
        }
        
        // Check for partial matches in doctor type (case-insensitive)
        if (doctorType.includes(keyword)) {
          return true;
        }
        
        // Check for partial matches in name (case-insensitive)
        if (fullName.includes(keyword)) {
          return true;
        }
        
        // Define keyword mappings for medical specializations (case-insensitive)
        const keywordMappings = {
          "cardiologist": ["cardiologist", "cardiology"],
          "cardiology": ["cardiologist", "cardiology"],
          "heart": ["cardiologist", "cardiology"],
          "dermatologist": ["dermatologist", "dermatology"],
          "dermatology": ["dermatologist", "dermatology"],
          "skin": ["dermatologist", "dermatology"],
          "neurologist": ["neurologist", "neurology"],
          "neurology": ["neurologist", "neurology"],
          "pediatrics": ["child-specialist", "pediatrics"],
          "child-specialist": ["child-specialist", "pediatrics"],
          "children": ["child-specialist", "pediatrics"],
          "general-physician": ["general-physician", "general"],
          "general": ["general-physician", "general"],
          "orthopedics": ["orthopedist", "orthopedics"],
          "orthopedist": ["orthopedist", "orthopedics"],
          "bone": ["orthopedist", "orthopedics"],
          "psychiatrist": ["psychiatrist", "psychiatry"],
          "psychiatry": ["psychiatrist", "psychiatry"],
          "mental": ["psychiatrist", "psychiatry", "psychotherapist"],
          "gynecologist": ["gynecologist", "gynecology"],
          "gynecology": ["gynecologist", "gynecology"],
          "women": ["gynecologist", "gynecology"],
          "ent-specialist": ["ent-specialist", "ent"],
          "ent": ["ent-specialist", "ent"],
          "ear": ["ent-specialist", "ent"],
          "nose": ["ent-specialist", "ent"],
          "throat": ["ent-specialist", "ent"],
          "urologist": ["urologist", "urology"],
          "urology": ["urologist", "urology"],
          "urinary": ["urologist", "urology"],
          "psychotherapist": ["psychotherapist"],
          "therapy": ["psychotherapist"],
          "dietitian": ["dietitian"],
          "nutrition": ["dietitian"],
          "diet": ["dietitian"],
          "beautician": ["beautician"],
          "beauty": ["beautician"],
          "massage-therapist": ["massage-therapist"],
          "massage": ["massage-therapist"],
          "fitness-trainer": ["fitness-trainer"],
          "fitness": ["fitness-trainer"],
          "trainer": ["fitness-trainer"],
          "hakeemi": ["hakeemi"],
          "ayurvedic": ["ayurvedic"],
          "acupuncturist": ["acupuncturist"],
          "homeopathy": ["homeopathy"],
        };
        
        // Check if keyword matches any mapped specializations (case-insensitive)
        const mappedSpecializations = keywordMappings[keyword];
        if (mappedSpecializations) {
          return mappedSpecializations.some(spec => 
            specialization.includes(spec) || 
            speciality.includes(spec) ||
            doctorType.includes(spec)
          );
        }
        
        // Check for bio or hospital affiliation containing the keyword (case-insensitive)
        if (keyword.length > 2) {
          return bio.includes(keyword) || hospitalAffiliation.includes(keyword);
        }
        
        return false;
      });
    }

    return filtered;
  };

  const handleSearch = () => {
    setCurrentPage(1); // Reset to first page when searching
  };

  const handleViewAll = () => {
    setSearchFilters({
      speciality: "",
      doctorName: "",
      keyword: "",
    });
    setDoctorTypeFilter("all");
    setCurrentPage(1);
  };

  // Pagination logic with filtered doctors
  const filteredDoctors = getFilteredDoctors();
  const totalPages = Math.ceil(filteredDoctors.length / doctorsPerPage);
  const startIndex = (currentPage - 1) * doctorsPerPage;
  const endIndex = startIndex + doctorsPerPage;
  const currentDoctors = filteredDoctors.slice(startIndex, endIndex);

    // Fetch each visible doctor's earliest available slot for the card. Keyed
  // by doctor id and cached in state so paging back to a doctor we've
  // already looked up doesn't re-fetch.
  const currentDoctorIdsKey = currentDoctors.map((d) => d.id).filter(Boolean).join(",");
  useEffect(() => {
    const doctorIds = currentDoctorIdsKey ? currentDoctorIdsKey.split(",") : [];
    const idsNeedingFetch = doctorIds.filter(
      (id) => !(id in nextAvailabilityByDoctor),
    );
    if (idsNeedingFetch.length === 0) return;

    let cancelled = false;

    (async () => {
      const results = await Promise.all(
        idsNeedingFetch.map(async (id) => {
          try {
            const result = await getNextAvailableSlot(id);
            return [id, result.success && result.date ? result : null];
          } catch (error) {
            console.error("Error fetching next available slot for", id, error);
            return [id, null];
          }
        }),
      );

      if (cancelled) return;

      setNextAvailabilityByDoctor((prev) => {
        const next = { ...prev };
        results.forEach(([id, value]) => {
          next[id] = value;
        });
        return next;
      });
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentDoctorIdsKey]);

  const handlePageChange = (page) => {
    setIsTransitioning(true); // Start the transition

    setTimeout(() => {
      setCurrentPage(page);
      setIsTransitioning(false); // End the transition
    }, 300); // Match the transition duration
  };

  const getPaginationNumbers = () => {
    const pages = [];
    for (let i = 1; i <= totalPages; i++) {
      pages.push(i);
    }
    return pages;
  };

  const handleAppointmentClick = (doctorId, isVipDoctor = false) => {
    // Guests can browse and view any doctor profile freely — the actual
    // login/signup prompt only appears later, at the moment they try to
    // confirm a booking. So every doctor click lands in the dashboard's
    // profile view, whether or not the visitor is currently in the
    // dashboard or logged in.
    const isInDashboard =
      window.location.pathname.includes("/patient-dashboard");
    const profileSection = isVipDoctor ? "vip-doctor-profile" : "doctor-profile";

    if (isInDashboard) {
      // Navigate within dashboard
      window.history.pushState(
        { isDashboardNavigation: true, doctorId, isVipDoctor },
        "",
        `/patient-dashboard?section=${profileSection}&doctorId=${doctorId}`,
      );
      // Trigger a custom event to update dashboard state
      window.dispatchEvent(
        new CustomEvent("navigateToDoctor", {
          detail: { doctorId, isVipDoctor },
        }),
      );
    } else {
      // Land in the dashboard's profile view rather than the old standalone
      // (login-gated) doctor-profile route.
      router.push(`/patient-dashboard?section=${profileSection}&doctorId=${doctorId}`);
    }
  };

  return (
    <div className="find-doctor-page">
      <div
        className="container"
        style={{ maxWidth: "1200px", margin: "0 auto" }}
      >
        {/* Page Title */}
        <div className="page-header mb-5">
          <h1
            style={{
              fontSize: "36px",
              fontWeight: "bold",
              color: "#000",
              marginBottom: "20px",
              fontFamily: "Gilroy-ExtraBold, sans-serif",
            }}
          >
            Find Doctors
          </h1>

          {/* VIP/Normal Toggle */}
          <div className="doctor-type-toggle mb-4">
            <div
              className="toggle-container"
              style={{
                display: "inline-flex",
                backgroundColor: "#f8f9fa",
                borderRadius: "50px",
                padding: "4px",
                border: "1px solid #e9ecef",
                boxShadow: "0 2px 4px rgba(0,0,0,0.1)",
              }}
            >
              <button
                onClick={() => setDoctorTypeFilter("vip")}
                className={`toggle-btn ${doctorTypeFilter === "vip" ? "active" : ""}`}
                style={{
                  padding: "10px 20px",
                  border: "none",
                  borderRadius: "25px",
                  fontWeight: "600",
                  fontSize: "14px",
                  fontFamily: "Gilroy-SemiBold, sans-serif",
                  cursor: "pointer",
                  transition: "all 0.3s ease",
                  backgroundColor:
                    doctorTypeFilter === "vip"
                      ? "rgba(145, 36, 39, 1)"
                      : "transparent",
                  color: doctorTypeFilter === "vip" ? "white" : "#666",
                  minWidth: "100px",
                }}
              >
                VIP Doctors
              </button>
              <button
                onClick={() => setDoctorTypeFilter("normal")}
                className={`toggle-btn ${doctorTypeFilter === "normal" ? "active" : ""}`}
                style={{
                  padding: "10px 20px",
                  border: "none",
                  borderRadius: "25px",
                  fontWeight: "600",
                  fontSize: "14px",
                  fontFamily: "Gilroy-SemiBold, sans-serif",
                  cursor: "pointer",
                  transition: "all 0.3s ease",
                  backgroundColor:
                    doctorTypeFilter === "normal"
                      ? "rgba(145, 36, 39, 1)"
                      : "transparent",
                  color: doctorTypeFilter === "normal" ? "white" : "#666",
                  minWidth: "100px",
                }}
              >
                Doctors
              </button>
              <button
                onClick={() => setDoctorTypeFilter("all")}
                className={`toggle-btn ${doctorTypeFilter === "all" ? "active" : ""}`}
                style={{
                  padding: "10px 20px",
                  border: "none",
                  borderRadius: "25px",
                  fontWeight: "600",
                  fontSize: "14px",
                  fontFamily: "Gilroy-SemiBold, sans-serif",
                  cursor: "pointer",
                  transition: "all 0.3s ease",
                  backgroundColor:
                    doctorTypeFilter === "all"
                      ? "rgba(145, 36, 39, 1)"
                      : "transparent",
                  color: doctorTypeFilter === "all" ? "white" : "#666",
                  minWidth: "80px",
                }}
              >
                All
              </button>
            </div>
          </div>
        </div>

        {/* Search Filters */}
        <div
          className="search-filters mb-3"
          data-tour="tour-doctor-search"
          style={{
            backgroundColor: "rgba(253, 253, 253, 1)",
            padding: "20px",
            borderRadius: "9px",
            border: "1px solid rgba(234, 234, 234, 1)",
          }}
        >
          <div className="row g-3 align-items-end">
            <div className="col-md-3">
              <label
                className="form-label"
                style={{
                  fontWeight: "600",
                  color: "rgba(0, 0, 0, 1)",
                  marginBottom: "8px",
                  fontFamily: "Gilroy-Regular, sans-serif",
                }}
              >
                Choose Type of Healthcare Provider
              </label>
              <select
                className="form-select custom-dropdown"
                value={searchFilters.speciality}
                onChange={(e) =>
                  handleFilterChange("speciality", e.target.value)
                }
                style={{
                  border: "1px solid #ddd",
                  padding: "12px 16px",
                  fontSize: "14px",
                  fontWeight: "500",
                  fontFamily: "Gilroy-Regular, sans-serif",
                  boxShadow: "none",
                  backgroundColor: "#fff",
                }}
              >
                <option value="" style={{ color: "#999" }}>
                  Choose Healthcare Provider
                </option>
                <option
                  value="medical"
                  style={{ color: "#333", fontWeight: "500" }}
                >
                  Medical Doctor
                </option>
                <option
                  value="wellness"
                  style={{ color: "#333", fontWeight: "500" }}
                >
                  Wellness Provider
                </option>
                <option
                  value="eastern"
                  style={{ color: "#333", fontWeight: "500" }}
                >
                  Eastern Medicine
                </option>
                <option
                  value="homeopathy"
                  style={{ color: "#333", fontWeight: "500" }}
                >
                  Homeopathy
                </option>
              </select>
            </div>

            <div className="col-md-3">
              <label
                className="form-label"
                style={{
                  fontWeight: "600",
                  color: "rgba(0, 0, 0, 1)",
                  marginBottom: "8px",
                  fontFamily: "Gilroy-Regular, sans-serif",
                }}
              >
                Doctor/Practitioner's Name
              </label>
              <input
                type="text"
                className="form-control"
                value={searchFilters.doctorName}
                onChange={(e) =>
                  handleFilterChange("doctorName", e.target.value)
                }
                style={{
                  border: "1px solid #ddd",
                  padding: "12px 16px",
                  fontSize: "14px",
                  fontFamily: "Gilroy-Regular, sans-serif",
                  boxShadow: "none",
                }}
              />
            </div>

            <div className="col-md-3">
              <label
                className="form-label"
                style={{
                  fontWeight: "600",
                  color: "rgba(0, 0, 0, 1)",
                  marginBottom: "8px",
                  fontFamily: "Gilroy-Regular, sans-serif",
                }}
              >
                Keyword, Complain Or Disease
              </label>
              <input
                type="text"
                className="form-control"
                value={searchFilters.keyword}
                onChange={(e) => handleFilterChange("keyword", e.target.value)}
                style={{
                  border: "1px solid #ddd",
                  padding: "12px 16px",
                  fontSize: "14px",
                  fontFamily: "Gilroy-Regular, sans-serif",
                  boxShadow: "none",
                }}
              />
            </div>

            <div className="col-md-3">
              <div className="d-flex gap-2">
                <button
                  className="btn"
                  onClick={handleSearch}
                  style={{
                    backgroundColor: "rgba(145, 36, 39, 1)",
                    color: "white",
                    border: "none",
                    borderRadius: "8px",
                    padding: "12px 24px",
                    fontSize: "14px",
                    fontWeight: "500",
                    fontFamily: "Gilroy-Regular, sans-serif",
                    flex: "1",
                  }}
                >
                  Search
                </button>
                <button className="btn black-button" onClick={handleViewAll}>
                  View All
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Doctors Grid */}
        <div className="doctors-grid mb-5">
          {loading ? (
            <div className="text-center py-5">
              <div className="spinner-border text-primary" role="status">
                <span className="visually-hidden">Loading...</span>
              </div>
              <p className="text-muted mt-3">Loading doctors...</p>
            </div>
          ) : doctorsData.length === 0 && vipDoctorsData.length === 0 ? (
            <div className="text-center py-5">
              <h5 className="text-muted mb-3">No doctors registered yet</h5>
              <p className="text-muted">
                Please contact admin to register doctors.
              </p>
            </div>
          ) : currentDoctors.length === 0 ? (
            <div className="text-center py-5">
              <h5 className="text-muted mb-3">
                {doctorTypeFilter === "vip"
                  ? "No VIP doctors found"
                  : doctorTypeFilter === "normal"
                    ? "No doctors found"
                    : "No doctors found"}
              </h5>
              <p className="text-muted">
                {doctorTypeFilter === "vip"
                  ? "No VIP doctors match your search criteria."
                  : "Try adjusting your search criteria."}
              </p>
              <button
                onClick={handleViewAll}
                className="btn"
                style={{
                  backgroundColor: "rgba(145, 36, 39, 1)",
                  color: "white",
                  border: "none",
                  borderRadius: "8px",
                  padding: "12px 24px",
                  fontSize: "14px",
                  fontWeight: "500",
                  fontFamily: "Gilroy-Regular, sans-serif",
                }}
              >
                View All Doctors
              </button>
            </div>
          ) : (
            <div
              className="row g-4"
              style={{
                opacity: isTransitioning ? 0.3 : 1,
                transform: isTransitioning
                  ? "translateY(10px)"
                  : "translateY(0)",
                transition: "all 0.3s cubic-bezier(0.4, 0.0, 0.2, 1)",
              }}
            >
              {currentDoctors.map((doctor, index) => {
                const isVipDoctor =
                  doctor.isVipDoctor ||
                  doctor.doctorStatus === "VIP" ||
                  doctor.isVip === true;
                const doctorDisplayName =
                  getDoctorDisplayName(doctor.firstName, doctor.lastName) ||
                  "Doctor";

                return (
                  <div
                    key={`${doctor.id}-${currentPage}`}
                    className="col-lg-3 col-md-6"
                  >
                    <div
                      className="doctor-card"
                      style={{
                        padding: "20px",
                        textAlign: "center",
                        display: "flex",
                        flexDirection: "column",
                        border: isVipDoctor
                          ? "2px solid #FFD700"
                          : "1px solid #e0e0e0",
                        borderRadius: "12px",
                        background: isVipDoctor
                          ? "linear-gradient(135deg, #fff9e6 0%, #ffffff 100%)"
                          : "#ffffff",
                        position: "relative",
                        boxShadow: isVipDoctor
                          ? "0 4px 12px rgba(255, 215, 0, 0.3)"
                          : "0 2px 8px rgba(0, 0, 0, 0.1)",
                      }}
                    >
                      {/* VIP Badge */}
                      {isVipDoctor && (
                        <div
                          style={{
                            position: "absolute",
                            top: "-5px",
                            right: "-5px",
                            backgroundColor: "#FFD700",
                            color: "#000",
                            padding: "5px 10px",
                            borderRadius: "15px",
                            fontSize: "10px",
                            fontWeight: "bold",
                            fontFamily: "Gilroy-Bold, sans-serif",
                            zIndex: 1,
                            boxShadow: "0 2px 6px rgba(255, 215, 0, 0.4)",
                          }}
                        >
                          ⭐ VIP
                        </div>
                      )}

                      <div className="doctor-image mb-3" style={{ height: "180px", overflow: "hidden", borderRadius: "8px" }}>
                        {isValidProfileImage(doctor.profileImage) ? (
                          <Image
                            src={doctor.profileImage}
                            alt={`${doctorDisplayName} profile`}
                            width={200}
                            height={180}
                            style={{
                              width: "100%",
                              height: "100%",
                              objectFit: "cover",
                              borderRadius: "8px",
                              border: isVipDoctor ? "2px solid #FFD700" : "none",
                            }}
                          />
                        ) : (
                          <div
                            style={{
                              width: "100%",
                              height: "100%",
                              borderRadius: "8px",
                              background: isVipDoctor 
                                ? "linear-gradient(135deg, #8B1B1D 0%, #B22222 100%)"
                                : "linear-gradient(135deg, #912427 0%, #B22222 100%)",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              border: isVipDoctor ? "2px solid #FFD700" : "none",
                            }}
                          >
                            <span
                              style={{
                                fontSize: "56px",
                                fontWeight: "bold",
                                color: "#ffffff",
                                fontFamily: "Gilroy-Bold, sans-serif",
                                textShadow: "0 2px 4px rgba(0,0,0,0.2)",
                                letterSpacing: "2px",
                              }}
                            >
                              {getDoctorInitials(doctor.firstName, doctor.lastName)}
                            </span>
                          </div>
                        )}
                      </div>

                      <div
                        className="doctor-info"
                        style={{
                          flex: "1",
                          display: "flex",
                          flexDirection: "column",
                        }}
                      >
                        <h4
                          style={{
                            fontSize: "18px",
                            fontWeight: "500",
                            color: isVipDoctor ? "#8B1B1D" : "#000",
                            marginBottom: "8px",
                            fontFamily: "Gilroy-SemiBold, sans-serif",
                          }}
                        >
                          {doctorDisplayName}
                        </h4>

                        <p
                          style={{
                            fontSize: "14px",
                            color: isVipDoctor
                              ? "#FFD700"
                              : "rgba(145, 36, 39, 1)",
                            marginBottom: "8px",
                            fontFamily: "Gilroy-Regular, sans-serif",
                            fontWeight: isVipDoctor ? "600" : "400",
                          }}
                        >
                          {getSpecializationDisplay(doctor.specialization)}
                        </p>

                        <p
                          style={{
                            fontSize: "12px",
                            color: "rgba(102, 102, 102, 1)",
                            marginBottom: "8px",
                            fontFamily: "Gilroy-Regular, sans-serif",
                          }}
                        >
                          {getDoctorTypeDisplay(doctor.doctorType)}
                        </p>

                        {/* Consultation Fee Display */}
                        {doctor.consultationFee && (
                          <p
                            style={{
                              fontSize: "14px",
                              color: isVipDoctor ? "#8B1B1D" : "#912427",
                              marginBottom: "8px",
                              fontFamily: "Gilroy-SemiBold, sans-serif",
                              fontWeight: "600",
                            }}
                          >
                            {isVipDoctor
                              ? `Fee: $${doctor.consultationFee}`
                              : `Fee: Rs. ${Number(doctor.consultationFee).toLocaleString()}`}
                          </p>
                        )}
                                                {/* Earliest Availability */}
                        {(() => {
                          const availability = nextAvailabilityByDoctor[doctor.id];
                          if (availability === undefined) {
                            return (
                              <p
                                style={{
                                  fontSize: "12.5px",
                                  color: "#adb5bd",
                                  marginBottom: "8px",
                                  fontFamily: "Gilroy-Regular, sans-serif",
                                }}
                              >
                                Checking availability...
                              </p>
                            );
                          }
                          const label = formatNextAvailability(availability);
                          return (
                            <p
                              style={{
                                fontSize: "12.5px",
                                color: label ? "#1e7e34" : "#868e96",
                                marginBottom: "8px",
                                fontFamily: "Gilroy-Medium, sans-serif",
                                fontWeight: "600",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                gap: "5px",
                              }}
                            >
                              <span
                                style={{
                                  width: "7px",
                                  height: "7px",
                                  borderRadius: "50%",
                                  backgroundColor: label ? "#1e7e34" : "#adb5bd",
                                  display: "inline-block",
                                }}
                              />
                              {label ? `Next available: ${label}` : "No upcoming slots"}
                            </p>
                          );
                        })()}

                        <div
                          style={{
                            marginTop: "auto",
                            display: "flex",
                            flexDirection: "column",
                            gap: "8px",
                          }}
                        >
                          <button
                            className="black-button"
                            data-tour={index === 0 ? "tour-doctor-card-book" : undefined}
                            onClick={() =>
                              handleAppointmentClick(doctor.id, isVipDoctor)
                            }
                            style={{
                              backgroundColor: isVipDoctor ? "#FFD700" : "#000",
                              color: isVipDoctor ? "#000" : "#fff",
                              fontWeight: isVipDoctor ? "bold" : "normal",
                              border: isVipDoctor
                                ? "2px solid #8B1B1D"
                                : "none",
                              fontFamily: "Gilroy-SemiBold, sans-serif",
                            }}
                          >
                            {isVipDoctor
                              ? "⭐ View VIP Profile"
                              : "Book Appointment"}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="pagination-section d-flex justify-content-center">
            <nav>
              <ul
                className="pagination"
                style={{
                  display: "flex",
                  gap: "8px",
                  listStyle: "none",
                  padding: "0",
                  margin: "0",
                }}
              >
                {/* Previous Button */}
                <li>
                  <button
                    className="page-link"
                    onClick={() =>
                      handlePageChange(Math.max(1, currentPage - 1))
                    }
                    disabled={currentPage === 1}
                    style={{
                      width: "40px",
                      height: "40px",
                      border: "1px solid #ddd",
                      backgroundColor:
                        currentPage === 1
                          ? "rgba(217, 217, 217, 1)"
                          : "rgba(217, 217, 217, 1)",
                      color:
                        currentPage === 1
                          ? "rgba(0, 0, 0, 1)"
                          : "rgba(0, 0, 0, 1)",
                      borderRadius: "30px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      cursor: currentPage === 1 ? "not-allowed" : "pointer",
                      fontSize: "16px",
                      boxShadow: "none",
                    }}
                  >
                    ‹
                  </button>
                </li>

                {/* Page Numbers */}
                {getPaginationNumbers().map((page) => (
                  <li key={page}>
                    <button
                      className="page-link"
                      onClick={() => handlePageChange(page)}
                      style={{
                        width: "40px",
                        height: "40px",
                        border: "1px solid #ddd",
                        backgroundColor:
                          currentPage === page
                            ? "rgba(217, 217, 217, 1)"
                            : "rgba(217, 217, 217, 1)",
                        color:
                          currentPage === page
                            ? "rgba(0, 0, 0, 1)"
                            : "rgba(0, 0, 0, 1)",
                        borderRadius: "30px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        cursor: "pointer",
                        boxShadow: "none",
                        fontSize: "14px",
                        fontWeight: currentPage === page ? "600" : "400",
                      }}
                    >
                      {page}
                    </button>
                  </li>
                ))}

                {/* Next Button */}
                <li>
                  <button
                    className="page-link"
                    onClick={() =>
                      handlePageChange(Math.min(totalPages, currentPage + 1))
                    }
                    disabled={currentPage === totalPages}
                    style={{
                      width: "40px",
                      height: "40px",
                      border: "1px solid #ddd",
                      backgroundColor:
                        currentPage === totalPages
                          ? "rgba(217, 217, 217, 1)"
                          : "rgba(217, 217, 217, 1)",
                      color:
                        currentPage === totalPages
                          ? "rgba(0, 0, 0, 1)"
                          : "rgba(0, 0, 0, 1)",
                      borderRadius: "30px",
                      display: "flex",
                      alignItems: "center",
                      boxShadow: "none",
                      justifyContent: "center",
                      cursor:
                        currentPage === totalPages ? "not-allowed" : "pointer",
                      fontSize: "14px",
                    }}
                  >
                    ›
                  </button>
                </li>
              </ul>
            </nav>
          </div>
        )}
      </div>
    </div>
  );
}