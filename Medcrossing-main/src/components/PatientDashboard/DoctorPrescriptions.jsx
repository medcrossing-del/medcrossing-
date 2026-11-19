"use client";

import React, { useState, useEffect } from "react";
import { db } from "../../lib/firebase";
import { collection, query, where, getDocs, doc, getDoc } from "firebase/firestore";
import { jsPDF } from "jspdf";
import Image from "next/image";
import { loadMedcrossingLogo } from "../../lib/pdfLogo";
import {
  SIGNATURE_CLEARANCE,
  drawSignatureArea,
  getDoctorSignature,
} from "../../lib/pdfSignature";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { 
  faDownload, 
  faEye, 
  faSearch, 
  faPills,
  faCalendar,
  faUser,
  faClock,
  faStethoscope,
  faFilter,
  faTimes
} from "@fortawesome/free-solid-svg-icons";

const DoctorPrescriptions = ({ styles }) => {
  const [prescriptions, setPrescriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedPrescription, setSelectedPrescription] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [showFilterDropdown, setShowFilterDropdown] = useState(false);

  useEffect(() => {
    loadPrescriptions();
  }, []);

  const parseFirestoreDate = (value, fallback = new Date()) => {
    if (!value) return fallback;
    if (typeof value === "string" || typeof value === "number") {
      const parsed = new Date(value);
      return Number.isNaN(parsed.getTime()) ? fallback : parsed;
    }
    if (typeof value.toDate === "function") {
      return value.toDate();
    }
    return fallback;
  };

  const loadPrescriptions = async () => {
    try {
      setLoading(true);
      const userDataString = localStorage.getItem("userData");
      if (!userDataString) {
        console.error("No user data found");
        setLoading(false);
        return;
      }

      const userData = JSON.parse(userDataString);
      const patientUserId = String(userData.uid || "").trim();
      const patientEmail = String(userData.email || "").trim().toLowerCase();

      if (!patientUserId && !patientEmail) {
        console.error("No patient identity found in userData");
        setLoading(false);
        return;
      }


      const queryConfigs = [];
      if (patientUserId) {
        queryConfigs.push({ label: "By patientUserId", field: "patientUserId", value: patientUserId });
        queryConfigs.push({ label: "By patientId(uid)", field: "patientId", value: patientUserId });
      }
      if (patientEmail) {
        queryConfigs.push({ label: "By patientEmail", field: "patientEmail", value: patientEmail });
        queryConfigs.push({ label: "By patientId(email legacy)", field: "patientId", value: patientEmail });
      }

      const snapshots = await Promise.all(
        queryConfigs.map(async (config) => {
          const notesQuery = query(
            collection(db, "doctornoteshistory"),
            where(config.field, "==", config.value),
          );
          const snapshot = await getDocs(notesQuery);
          return { config, snapshot };
        }),
      );

      snapshots.forEach(({ config, snapshot }) => {
      });

      // Combine results from canonical and legacy queries, deduping by doc id.
      const allDocs = new Map();

      snapshots.forEach(({ config, snapshot }) => {
        snapshot.forEach((resultDoc) => {
          if (!allDocs.has(resultDoc.id)) {
            allDocs.set(resultDoc.id, resultDoc);
          }
        });
      });

      const prescriptionsData = [];

      for (const [docId, noteDoc] of allDocs) {
        const noteData = noteDoc.data();
        
        
        // Get doctor details
        let doctorData = null;
        if (noteData.doctorId) {
          try {
            const doctorRef = doc(db, "doctors", noteData.doctorId);
            const doctorSnapshot = await getDoc(doctorRef);
            if (doctorSnapshot.exists()) {
              doctorData = doctorSnapshot.data();
            } else {
            }
          } catch (error) {
            console.error("Error fetching doctor data:", error);
          }
        }

        // Get patient details
        let patientData = null;
        try {
          const patientRef = doc(db, "users", patientUserId);
          const patientSnapshot = await getDoc(patientRef);
          if (patientSnapshot.exists()) {
            patientData = patientSnapshot.data();
          }
        } catch (error) {
          console.error("Error fetching patient data:", error);
        }

        // Process medications
        const medications = Array.isArray(noteData.medications)
          ? noteData.medications.filter(Boolean)
          : [];
        
        if (medications.length > 0) {

          const prescriptionDate = parseFirestoreDate(noteData.createdAt, new Date());
          const addedAtDate = parseFirestoreDate(
            noteData.addedAt || noteData.dateAdded || noteData.createdAt,
            prescriptionDate,
          );

          prescriptionsData.push({
            id: noteDoc.id,
            doctorId: noteData.doctorId,
            // Smart fallback: prioritize saved doctorName, then firstName + lastName from doctor collection
            doctorName: noteData.doctorName || 
                        (doctorData?.firstName && doctorData?.lastName 
                          ? `Dr. ${doctorData.firstName} ${doctorData.lastName}` 
                          : doctorData?.displayName || 
                            doctorData?.name || 
                            (noteData.doctorEmail ? `Dr. ${noteData.doctorEmail.split('@')[0]}` : "Dr. Unknown")),
            doctorSpecialization: noteData.doctorSpecialization || 
                                  doctorData?.specialization || 
                                  doctorData?.specialty || 
                                  "General Physician",
            doctorEmail: noteData.doctorEmail || doctorData?.email || "",
            doctorPhone: noteData.doctorPhone || doctorData?.phone || doctorData?.phoneNumber || "",
            patientName: patientData?.displayName || patientData?.name || noteData.patientName || userData.name || "Patient",
            patientAge: calculateAge(patientData?.dateOfBirth),
            patientGender: patientData?.gender || "Not specified",
            patientEmail: userData.email,
            medications: medications,
            consultationNotes: noteData.consultationNotes || [],
            treatmentPlan: noteData.treatmentPlan || "",
            prescriptionDate: prescriptionDate,
            addedAt: addedAtDate,
          });
        } else {
        }
      }

      // Sort by date (most recent first)
      prescriptionsData.sort((a, b) => b.prescriptionDate - a.prescriptionDate);
      
      // Group prescriptions by doctor
      const groupedByDoctor = prescriptionsData.reduce((acc, prescription) => {
        const doctorKey = prescription.doctorId || prescription.doctorName;
        if (!acc[doctorKey]) {
          acc[doctorKey] = {
            doctorId: prescription.doctorId,
            doctorName: prescription.doctorName,
            doctorSpecialization: prescription.doctorSpecialization,
            doctorEmail: prescription.doctorEmail,
            doctorPhone: prescription.doctorPhone,
            prescriptions: []
          };
        }
        acc[doctorKey].prescriptions.push(prescription);
        return acc;
      }, {});

      // Convert to array and sort by most recent prescription
      const groupedPrescriptions = Object.values(groupedByDoctor).map(group => ({
        ...group,
        latestDate: group.prescriptions[0].prescriptionDate,
        totalPrescriptions: group.prescriptions.length,
        totalMedications: group.prescriptions.reduce((sum, p) => sum + p.medications.length, 0)
      })).sort((a, b) => b.latestDate - a.latestDate);
      
      
      setPrescriptions(groupedPrescriptions);
      setLoading(false);
    } catch (error) {
      console.error("❌ Error loading prescriptions:", error);
      setLoading(false);
    }
  };

  const calculateAge = (dateOfBirth) => {
    if (!dateOfBirth) return "N/A";
    const today = new Date();
    const birthDate = new Date(dateOfBirth);
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age;
  };

  const formatDate = (date) => {
    if (!date) return "N/A";
    const d = new Date(date);
    return d.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const generatePDF = async (prescription) => {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 16;
    const contentWidth = pageWidth - margin * 2;
    const burgundy = [140, 24, 27];
    const dark = [30, 30, 30];
    let yPosition = 18;

    let logoData;
    try {
      logoData = await loadMedcrossingLogo();
    } catch (error) {
      console.error("Unable to load the MedCrossing logo for the prescription PDF:", error);
      alert("The prescription PDF could not be created because the MedCrossing logo could not be loaded.");
      return;
    }

    // The signature is generated from the same doctor name printed on the PDF.
    const signature = await getDoctorSignature(prescription.doctorName);

    // Keep the watermark behind the readable prescription content.
    doc.setTextColor(238, 238, 238);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(74);
    doc.text("Rx", pageWidth / 2, 144, { align: "center" });

    doc.addImage(logoData, "PNG", pageWidth / 2 - 38, 5, 76, 21);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(...dark);
    doc.text("www.medcrossing.com", pageWidth / 2, 29, { align: "center" });
    if (prescription.doctorPhone) {
      doc.text(`Tel: ${prescription.doctorPhone}`, pageWidth - margin, 29, {
        align: "right",
      });
    }

    doc.setDrawColor(...burgundy);
    doc.setLineWidth(0.8);
    doc.line(0, 34, pageWidth, 34);
    yPosition = 47;

    doc.setTextColor(...dark);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.text("DOCTOR & PATIENT DETAILS", margin, yPosition);
    yPosition += 8;

    const detailRow = (label, value) => {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.setTextColor(...dark);
      doc.text(`${label}:`, margin, yPosition);
      const labelWidth = doc.getTextWidth(`${label}: `);
      doc.setFont("helvetica", "normal");
      doc.text(value || "Not specified", margin + labelWidth + 2, yPosition);
      doc.setDrawColor(140, 140, 140);
      doc.setLineWidth(0.25);
      doc.line(margin + labelWidth + 1, yPosition + 2, pageWidth - margin, yPosition + 2);
      yPosition += 8;
    };

    detailRow("Doctor's Name", prescription.doctorName);
    detailRow("Patient's Name", prescription.patientName);
    detailRow("Gender", prescription.patientGender);
    yPosition += 7;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(31);
    doc.setTextColor(...burgundy);
    doc.text("Rx", margin, yPosition);
    yPosition += 13;

    doc.setFontSize(12);
    doc.setTextColor(...dark);
    doc.text("Medication Prescribed:", margin, yPosition);
    yPosition += 8;

    prescription.medications.forEach((med, index) => {
      const instructionLines = med.instructions
        ? doc.splitTextToSize(med.instructions, contentWidth - 12)
        : [];
      const rowHeight = 23 + Math.max(instructionLines.length, 1) * 4.5;

      if (yPosition + rowHeight > pageHeight - 57) {
        doc.addPage();
        yPosition = 25;
      }

      doc.setFont("helvetica", "bold");
      doc.setFontSize(12);
      doc.setTextColor(...dark);
      doc.text(`${index + 1}. ${med.medicationName || "Medication"}`, margin, yPosition);
      yPosition += 8;

      const medicationLabelX = margin + 10;
      const medicationValueX = margin + 48;
      [
        ["Dosage", med.dosage],
        ["Frequency", med.frequency],
        ["Duration", med.duration],
      ].forEach(([label, value]) => {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(10);
        doc.text(`${label}:`, medicationLabelX, yPosition);
        doc.text(value || "Not specified", medicationValueX, yPosition);
        doc.setDrawColor(160, 160, 160);
        doc.setLineWidth(0.2);
        doc.line(medicationValueX - 1, yPosition + 2, medicationValueX + 72, yPosition + 2);
        yPosition += 6;
      });

      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.text(
        `Instructions: ${instructionLines.join(" ") || "Follow the directions provided by your doctor."}`,
        margin,
        yPosition + 1,
        { maxWidth: contentWidth },
      );
      yPosition += Math.max(instructionLines.length, 1) * 4.5 + 9;
    });

    const noteText = prescription.treatmentPlan ||
      "This is the prescription provided for your treatment plan.";
    const noteLines = doc.splitTextToSize(noteText, contentWidth - 4);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(...dark);
    doc.text("Important Notes", margin, yPosition);
    yPosition += 8;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);

    // Continue long notes on a new page rather than running into the signature.
    const footerY = pageHeight - 33;
    const contentLimit = footerY - SIGNATURE_CLEARANCE;
    noteLines.forEach((line) => {
      if (yPosition > contentLimit) {
        doc.addPage();
        yPosition = 25;
        doc.setFont("helvetica", "normal");
        doc.setFontSize(10);
        doc.setTextColor(...dark);
      }
      doc.text(line, margin + 4, yPosition);
      yPosition += 4.5;
    });

    doc.setDrawColor(...burgundy);
    doc.setLineWidth(0.5);
    doc.line(margin, footerY, pageWidth - margin, footerY);
    doc.setTextColor(...dark);
    doc.setFontSize(9);
    doc.text(`Date issued: ${formatDate(prescription.prescriptionDate)}`, margin, footerY + 8);
    if (!drawSignatureArea(doc, signature, { right: pageWidth - margin, footerY })) {
      doc.text("Doctor's Signature: __________________", pageWidth - margin, footerY + 8, {
        align: "right",
      });
    }
    doc.setFontSize(9);
    doc.text("Valid for 14 days from date of issue", pageWidth - margin, pageHeight - 14, {
      align: "right",
    });

    const fileName = `Prescription_${prescription.doctorName.replace(/\s+/g, '_')}_${formatDate(prescription.prescriptionDate).replace(/\s+/g, '_')}.pdf`;
    doc.save(fileName);
  };

  const filteredPrescriptions = prescriptions.filter((doctorGroup) => {
    const matchesSearch = 
      doctorGroup.doctorName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      doctorGroup.doctorSpecialization.toLowerCase().includes(searchQuery.toLowerCase()) ||
      doctorGroup.prescriptions.some(prescription => 
        prescription.medications.some(med => 
          med.medicationName?.toLowerCase().includes(searchQuery.toLowerCase())
        )
      );
    
    if (filterType === "all") return matchesSearch;
    if (filterType === "recent") {
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      return matchesSearch && doctorGroup.latestDate >= thirtyDaysAgo;
    }
    
    return matchesSearch;
  });

  if (loading) {
    return (
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          minHeight: "400px",
          flexDirection: "column",
          gap: "20px",
        }}
      >
        <div
          style={{
            width: "50px",
            height: "50px",
            border: "4px solid #f3f3f3",
            borderTop: "4px solid #8C181B",
            borderRadius: "50%",
            animation: "spin 1s linear infinite",
          }}
        />
        <p style={{ color: "#666", fontSize: "16px", ...styles?.subheading }}>
          Loading your prescriptions...
        </p>
        <style jsx>{`
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    );
  }

  return (
    <>
      <style jsx>{`
        @media (max-width: 768px) {
          .prescription-container {
            padding: 12px !important;
          }

          .modal-body .info-section {
            background: #fff !important;
            border: 1px solid #eadbdb;
            border-radius: 12px !important;
            box-shadow: 0 4px 14px rgba(86, 17, 22, 0.05);
          }

          .modal-body .info-section h3 {
            padding-bottom: 12px;
            border-bottom: 1px solid #f0e2e2;
            color: #8c1a1f !important;
            letter-spacing: 0.02em;
          }

          .modal-body .info-row {
            display: grid !important;
            grid-template-columns: minmax(125px, 0.4fr) minmax(0, 1fr);
            gap: 18px;
            align-items: start;
            padding: 8px 0;
            border-bottom: 1px solid #f5eeee;
          }

          .modal-body .info-row:last-child {
            border-bottom: 0;
          }

          .modal-body .info-row > span:last-child {
            text-align: right;
            overflow-wrap: anywhere;
          }

          .modal-body .medication-item {
            background: #fffafa !important;
            border: 1px solid #eadbdb;
            border-left: 4px solid #8c1a1f !important;
            border-radius: 12px !important;
            box-shadow: 0 5px 16px rgba(86, 17, 22, 0.05);
          }

          .modal-body .medication-item h4 {
            padding-bottom: 10px;
            border-bottom: 1px solid #f0e2e2;
            color: #8c1a1f !important;
          }

          .modal-body .medication-item strong {
            display: inline-block;
            min-width: 92px;
            color: #3d3031;
          }
          .prescription-header h2 {
            font-size: 20px !important;
          }
          .prescription-header p {
            font-size: 12px !important;
          }
          .search-filter-bar {
            flex-direction: column !important;
            gap: 10px !important;
          }
          .search-box {
            min-width: 100% !important;
          }
          .filter-button {
            width: 100% !important;
            justify-content: center !important;
          }
          .prescriptions-grid {
            grid-template-columns: 1fr !important;
            gap: 15px !important;
          }
          .doctor-card {
            padding: 15px !important;
          }
          .doctor-info-header {
            flex-direction: column !important;
            align-items: center !important;
            text-align: center !important;
          }
          .doctor-avatar {
            width: 60px !important;
            height: 60px !important;
          }
          .doctor-stats {
            justify-content: center !important;
          }
          .prescription-timeline-item {
            padding: 10px !important;
            padding-left: 25px !important;
          }
          .timeline-dot {
            left: 8px !important;
          }
          .timeline-line {
            left: 11px !important;
          }
          .action-buttons {
            flex-direction: column !important;
          }
          .modal-content {
            margin: 10px !important;
            max-height: 95vh !important;
            border-radius: 12px !important;
          }
          .modal-header {
            padding: 20px 15px !important;
            border-radius: 12px 12px 0 0 !important;
          }
          .modal-header h2 {
            font-size: 18px !important;
            padding-right: 40px !important;
          }
          .modal-header p {
            font-size: 12px !important;
          }
          .modal-body {
            padding: 15px !important;
          }
          .info-section {
            padding: 15px !important;
          }
          .info-row {
            flex-direction: column !important;
            align-items: flex-start !important;
            gap: 4px !important;
          }
          .medication-item {
            padding: 12px !important;
          }
          .close-button {
            top: 15px !important;
            right: 15px !important;
            width: 30px !important;
            height: 30px !important;
          }
        }
        
        @media (max-width: 480px) {
          .prescription-container {
            padding: 10px !important;
          }
          .prescription-header h2 {
            font-size: 18px !important;
          }
          .doctor-card {
            padding: 12px !important;
          }
          .modal-content {
            margin: 5px !important;
            border-radius: 10px !important;
          }
        }
      `}</style>
      
      <div className="prescription-container" style={{ padding: "20px", maxWidth: "1200px", margin: "0 auto" }}>
        {/* Header */}
        <div className="prescription-header" style={{ marginBottom: "30px" }}>
          <h2
            style={{
              fontSize: "28px",
              fontWeight: "700",
              color: "#232323",
              marginBottom: "8px",
              ...styles?.heading,
            }}
          >
            Doctor Prescriptions
          </h2>
          <p
            style={{
              fontSize: "14px",
              color: "#666",
              ...styles?.subheading,
            }}
          >
            View and download your medical prescriptions from doctors
          </p>
        </div>

      {/* Search and Filter Bar */}
      <div
        className="search-filter-bar"
        style={{
          display: "flex",
          gap: "15px",
          marginBottom: "25px",
          flexWrap: "wrap",
          alignItems: "center",
        }}
      >
        {/* Search Box */}
        <div className="search-box" style={{ flex: "1", minWidth: "250px", position: "relative" }}>
          <FontAwesomeIcon
            icon={faSearch}
            style={{
              position: "absolute",
              left: "15px",
              top: "50%",
              transform: "translateY(-50%)",
              color: "#999",
              fontSize: "14px",
            }}
          />
          <input
            type="text"
            placeholder="Search by doctor name, medicine..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: "100%",
              padding: "12px 15px 12px 45px",
              border: "2px solid #e9ecef",
              borderRadius: "10px",
              fontSize: "14px",
              outline: "none",
              transition: "all 0.3s ease",
              ...styles?.subheading,
            }}
            onFocus={(e) => {
              e.target.style.borderColor = "#8C181B";
              e.target.style.boxShadow = "0 0 0 3px rgba(140, 24, 27, 0.1)";
            }}
            onBlur={(e) => {
              e.target.style.borderColor = "#e9ecef";
              e.target.style.boxShadow = "none";
            }}
          />
        </div>

        {/* Filter Dropdown */}
        <div style={{ position: "relative" }}>
          <button
            className="filter-button"
            onClick={() => setShowFilterDropdown(!showFilterDropdown)}
            style={{
              padding: "12px 20px",
              backgroundColor: filterType !== "all" ? "#8C181B" : "#fff",
              color: filterType !== "all" ? "#fff" : "#232323",
              border: "2px solid #8C181B",
              borderRadius: "10px",
              fontSize: "14px",
              fontWeight: "600",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: "8px",
              transition: "all 0.3s ease",
              ...styles?.bold,
            }}
            onMouseEnter={(e) => {
              if (filterType === "all") {
                e.target.style.backgroundColor = "#f8f9fa";
              }
            }}
            onMouseLeave={(e) => {
              if (filterType === "all") {
                e.target.style.backgroundColor = "#fff";
              }
            }}
          >
            <FontAwesomeIcon icon={faFilter} />
            {filterType === "all" ? "All" : "Recent (30 days)"}
          </button>

          {showFilterDropdown && (
            <div
              style={{
                position: "absolute",
                top: "calc(100% + 5px)",
                right: "0",
                backgroundColor: "#fff",
                border: "2px solid #e9ecef",
                borderRadius: "10px",
                boxShadow: "0 4px 12px rgba(0, 0, 0, 0.1)",
                zIndex: 1000,
                minWidth: "180px",
                overflow: "hidden",
              }}
            >
              <button
                onClick={() => {
                  setFilterType("all");
                  setShowFilterDropdown(false);
                }}
                style={{
                  width: "100%",
                  padding: "12px 16px",
                  border: "none",
                  backgroundColor: filterType === "all" ? "#f8f9fa" : "#fff",
                  color: "#232323",
                  fontSize: "14px",
                  textAlign: "left",
                  cursor: "pointer",
                  transition: "all 0.2s ease",
                  ...styles?.subheading,
                }}
                onMouseEnter={(e) => {
                  e.target.style.backgroundColor = "#f8f9fa";
                }}
                onMouseLeave={(e) => {
                  if (filterType !== "all") {
                    e.target.style.backgroundColor = "#fff";
                  }
                }}
              >
                All Prescriptions
              </button>
              <button
                onClick={() => {
                  setFilterType("recent");
                  setShowFilterDropdown(false);
                }}
                style={{
                  width: "100%",
                  padding: "12px 16px",
                  border: "none",
                  backgroundColor: filterType === "recent" ? "#f8f9fa" : "#fff",
                  color: "#232323",
                  fontSize: "14px",
                  textAlign: "left",
                  cursor: "pointer",
                  transition: "all 0.2s ease",
                  ...styles?.subheading,
                }}
                onMouseEnter={(e) => {
                  e.target.style.backgroundColor = "#f8f9fa";
                }}
                onMouseLeave={(e) => {
                  if (filterType !== "recent") {
                    e.target.style.backgroundColor = "#fff";
                  }
                }}
              >
                Recent (Last 30 days)
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Prescriptions List */}
      {filteredPrescriptions.length === 0 ? (
        <div
          style={{
            textAlign: "center",
            padding: "60px 20px",
            backgroundColor: "#f8f9fa",
            borderRadius: "15px",
            border: "2px dashed #dee2e6",
          }}
        >
          <FontAwesomeIcon
            icon={faPills}
            style={{
              fontSize: "60px",
              color: "#dee2e6",
              marginBottom: "20px",
            }}
          />
          <h3
            style={{
              fontSize: "20px",
              color: "#666",
              marginBottom: "10px",
              ...styles?.bold,
            }}
          >
            No Prescriptions Found
          </h3>
          <p
            style={{
              fontSize: "14px",
              color: "#999",
              ...styles?.subheading,
            }}
          >
            {searchQuery
              ? "Try adjusting your search or filters"
              : "Your prescriptions will appear here when doctors add them to your health record"}
          </p>
        </div>
      ) : (
        <div
          className="prescriptions-grid"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(400px, 1fr))",
            gap: "20px",
          }}
        >
          {filteredPrescriptions.map((doctorGroup) => (
            <div
              key={doctorGroup.doctorId}
              className="doctor-card"
              style={{
                backgroundColor: "#fff",
                border: "2px solid #e9ecef",
                borderRadius: "15px",
                padding: "20px",
                transition: "all 0.3s ease",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.borderColor = "#8C181B";
                e.currentTarget.style.boxShadow = "0 8px 20px rgba(140, 24, 27, 0.15)";
                e.currentTarget.style.transform = "translateY(-4px)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = "#e9ecef";
                e.currentTarget.style.boxShadow = "none";
                e.currentTarget.style.transform = "translateY(0)";
              }}
            >
              {/* Doctor Info Header */}
              <div
                className="doctor-info-header"
                style={{
                  display: "flex",
                  alignItems: "start",
                  gap: "15px",
                  marginBottom: "15px",
                  paddingBottom: "15px",
                  borderBottom: "2px solid #f3e8e8",
                }}
              >
                <div
                  className="doctor-avatar"
                  style={{
                    width: "50px",
                    height: "50px",
                    borderRadius: "50%",
                    backgroundColor: "#f3e8e8",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <FontAwesomeIcon
                    icon={faStethoscope}
                    style={{ fontSize: "20px", color: "#8C181B" }}
                  />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <h3
                    style={{
                      fontSize: "18px",
                      fontWeight: "700",
                      color: "#232323",
                      marginBottom: "4px",
                      ...styles?.bold,
                    }}
                  >
                    {doctorGroup.doctorName}
                  </h3>
                  <p
                    style={{
                      fontSize: "13px",
                      color: "#666",
                      marginBottom: "8px",
                      ...styles?.subheading,
                    }}
                  >
                    {doctorGroup.doctorSpecialization}
                  </p>
                  <div
                    className="doctor-stats"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "15px",
                      flexWrap: "wrap",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "5px",
                        fontSize: "12px",
                        color: "#999",
                        ...styles?.subheading,
                      }}
                    >
                      <FontAwesomeIcon icon={faCalendar} style={{ fontSize: "11px" }} />
                      Latest: {formatDate(doctorGroup.latestDate)}
                    </div>
                    <div
                      style={{
                        padding: "4px 10px",
                        backgroundColor: "#f3e8e8",
                        borderRadius: "12px",
                        fontSize: "11px",
                        fontWeight: "600",
                        color: "#8C181B",
                        ...styles?.bold,
                      }}
                    >
                      {doctorGroup.totalPrescriptions} Prescription{doctorGroup.totalPrescriptions > 1 ? 's' : ''}
                    </div>
                  </div>
                </div>
              </div>

              {/* Prescriptions Timeline */}
              <div style={{ marginBottom: "15px" }}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    marginBottom: "12px",
                  }}
                >
                  <FontAwesomeIcon
                    icon={faPills}
                    style={{ fontSize: "14px", color: "#8C181B" }}
                  />
                  <span
                    style={{
                      fontSize: "14px",
                      fontWeight: "600",
                      color: "#232323",
                      ...styles?.bold,
                    }}
                  >
                    Prescription History ({doctorGroup.totalMedications} Total Medications)
                  </span>
                </div>

                {/* Show each prescription with date */}
                {doctorGroup.prescriptions.map((prescription, idx) => (
                  <div
                    key={prescription.id}
                    className="prescription-timeline-item"
                    style={{
                      marginBottom: "12px",
                      padding: "12px",
                      backgroundColor: idx === 0 ? "#f8f9fa" : "#ffffff",
                      border: idx === 0 ? "2px solid #e3f2fd" : "1px solid #e9ecef",
                      borderRadius: "10px",
                      position: "relative",
                      paddingLeft: "30px",
                    }}
                  >
                    {/* Timeline dot */}
                    <div
                      className="timeline-dot"
                      style={{
                        position: "absolute",
                        left: "10px",
                        top: "18px",
                        width: "8px",
                        height: "8px",
                        borderRadius: "50%",
                        backgroundColor: idx === 0 ? "#8C181B" : "#dee2e6",
                      }}
                    />
                    
                    {/* Timeline line */}
                    {idx < doctorGroup.prescriptions.length - 1 && (
                      <div
                        className="timeline-line"
                        style={{
                          position: "absolute",
                          left: "13px",
                          top: "26px",
                          width: "2px",
                          height: "calc(100% + 0px)",
                          backgroundColor: "#e9ecef",
                        }}
                      />
                    )}

                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", marginBottom: "8px" }}>
                      <div
                        style={{
                          fontSize: "12px",
                          fontWeight: "600",
                          color: idx === 0 ? "#8C181B" : "#666",
                          ...styles?.bold,
                        }}
                      >
                        {formatDate(prescription.prescriptionDate)}
                        {idx === 0 && (
                          <span
                            style={{
                              marginLeft: "8px",
                              padding: "2px 8px",
                              backgroundColor: "#8C181B",
                              color: "#fff",
                              borderRadius: "8px",
                              fontSize: "10px",
                            }}
                          >
                            Latest
                          </span>
                        )}
                      </div>
                      <div
                        style={{
                          fontSize: "11px",
                          color: "#999",
                          ...styles?.subheading,
                        }}
                      >
                        {prescription.medications.length} medication{prescription.medications.length > 1 ? 's' : ''}
                      </div>
                    </div>

                    {/* Medications list */}
                    <div style={{ paddingLeft: "0px" }}>
                      {prescription.medications.slice(0, 2).map((med, medIdx) => (
                        <div
                          key={medIdx}
                          style={{
                            fontSize: "13px",
                            color: "#666",
                            marginBottom: "4px",
                            ...styles?.subheading,
                          }}
                        >
                          • {med.medicationName || "Medication"}
                          {med.dosage && ` - ${med.dosage}`}
                        </div>
                      ))}
                      {prescription.medications.length > 2 && (
                        <div
                          style={{
                            fontSize: "12px",
                            color: "#8C181B",
                            fontWeight: "600",
                            marginTop: "5px",
                            ...styles?.bold,
                          }}
                        >
                          +{prescription.medications.length - 2} more medication{prescription.medications.length - 2 > 1 ? 's' : ''}
                        </div>
                      )}
                    </div>

                    {/* Quick action buttons for each prescription */}
                    <div className="action-buttons" style={{ display: "flex", gap: "8px", marginTop: "10px" }}>
                      <button
                        onClick={() => setSelectedPrescription(prescription)}
                        style={{
                          flex: 1,
                          padding: "6px 10px",
                          backgroundColor: "#fff",
                          color: "#8C181B",
                          border: "1px solid #8C181B",
                          borderRadius: "6px",
                          fontSize: "11px",
                          fontWeight: "600",
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: "5px",
                          transition: "all 0.3s ease",
                          ...styles?.bold,
                        }}
                        onMouseEnter={(e) => {
                          e.target.style.backgroundColor = "#f8f9fa";
                        }}
                        onMouseLeave={(e) => {
                          e.target.style.backgroundColor = "#fff";
                        }}
                      >
                        <FontAwesomeIcon icon={faEye} style={{ fontSize: "10px" }} />
                        View
                      </button>
                      <button
                        onClick={() => generatePDF(prescription)}
                        style={{
                          flex: 1,
                          padding: "6px 10px",
                          backgroundColor: "#8C181B",
                          color: "#fff",
                          border: "1px solid #8C181B",
                          borderRadius: "6px",
                          fontSize: "11px",
                          fontWeight: "600",
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: "5px",
                          transition: "all 0.3s ease",
                          ...styles?.bold,
                        }}
                        onMouseEnter={(e) => {
                          e.target.style.backgroundColor = "#6B1316";
                        }}
                        onMouseLeave={(e) => {
                          e.target.style.backgroundColor = "#8C181B";
                        }}
                      >
                        <FontAwesomeIcon icon={faDownload} style={{ fontSize: "10px" }} />
                        PDF
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Prescription Detail Modal */}
      {selectedPrescription && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: "rgba(0, 0, 0, 0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
            padding: "20px",
          }}
          onClick={() => setSelectedPrescription(null)}
        >
          <div
            className="modal-content"
            style={{
              backgroundColor: "#fff",
              borderRadius: "15px",
              maxWidth: "700px",
              width: "100%",
              maxHeight: "90vh",
              overflow: "auto",
              position: "relative",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div
              className="modal-header"
              style={{
                background: "linear-gradient(135deg, #8C181B 0%, #6B1316 100%)",
                padding: "25px",
                borderTopLeftRadius: "15px",
                borderTopRightRadius: "15px",
                color: "#fff",
                position: "sticky",
                top: 0,
                zIndex: 1,
              }}
            >
              <button
                className="close-button"
                onClick={() => setSelectedPrescription(null)}
                style={{
                  position: "absolute",
                  top: "20px",
                  right: "20px",
                  background: "rgba(255, 255, 255, 0.2)",
                  border: "none",
                  borderRadius: "50%",
                  width: "35px",
                  height: "35px",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#fff",
                  fontSize: "16px",
                  transition: "all 0.3s ease",
                }}
                onMouseEnter={(e) => {
                  e.target.style.backgroundColor = "rgba(255, 255, 255, 0.3)";
                }}
                onMouseLeave={(e) => {
                  e.target.style.backgroundColor = "rgba(255, 255, 255, 0.2)";
                }}
              >
                <FontAwesomeIcon icon={faTimes} />
              </button>
              <h2
                style={{
                  fontSize: "24px",
                  fontWeight: "700",
                  marginBottom: "5px",
                  ...styles?.heading,
                }}
              >
                Prescription Details
              </h2>
              <p style={{ fontSize: "14px", opacity: 0.9, ...styles?.subheading }}>
                {formatDate(selectedPrescription.prescriptionDate)}
              </p>
            </div>

            {/* Modal Body */}
            <div className="modal-body" style={{ padding: "25px" }}>
              {/* Doctor Information */}
              <div
                className="info-section"
                style={{
                  backgroundColor: "#f8f9fa",
                  padding: "20px",
                  borderRadius: "10px",
                  marginBottom: "20px",
                }}
              >
                <h3
                  style={{
                    fontSize: "16px",
                    fontWeight: "700",
                    color: "#232323",
                    marginBottom: "15px",
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    ...styles?.bold,
                  }}
                >
                  <FontAwesomeIcon icon={faStethoscope} style={{ color: "#8C181B" }} />
                  Doctor Information
                </h3>
                <div style={{ display: "grid", gap: "10px" }}>
                  <div className="info-row" style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ fontSize: "14px", color: "#666", ...styles?.subheading }}>
                      Name:
                    </span>
                    <span style={{ fontSize: "14px", fontWeight: "600", color: "#232323", ...styles?.bold }}>
                      {selectedPrescription.doctorName}
                    </span>
                  </div>
                  <div className="info-row" style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ fontSize: "14px", color: "#666", ...styles?.subheading }}>
                      Specialization:
                    </span>
                    <span style={{ fontSize: "14px", fontWeight: "600", color: "#232323", ...styles?.bold }}>
                      {selectedPrescription.doctorSpecialization}
                    </span>
                  </div>
                  {selectedPrescription.doctorEmail && (
                    <div className="info-row" style={{ display: "flex", justifyContent: "space-between" }}>
                      <span style={{ fontSize: "14px", color: "#666", ...styles?.subheading }}>
                        Email:
                      </span>
                      <span style={{ fontSize: "14px", fontWeight: "600", color: "#232323", ...styles?.bold, wordBreak: "break-all" }}>
                        {selectedPrescription.doctorEmail}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Patient Information */}
              <div
                className="info-section"
                style={{
                  backgroundColor: "#f8f9fa",
                  padding: "20px",
                  borderRadius: "10px",
                  marginBottom: "20px",
                }}
              >
                <h3
                  style={{
                    fontSize: "16px",
                    fontWeight: "700",
                    color: "#232323",
                    marginBottom: "15px",
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    ...styles?.bold,
                  }}
                >
                  <FontAwesomeIcon icon={faUser} style={{ color: "#8C181B" }} />
                  Patient Information
                </h3>
                <div style={{ display: "grid", gap: "10px" }}>
                  <div className="info-row" style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ fontSize: "14px", color: "#666", ...styles?.subheading }}>
                      Name:
                    </span>
                    <span style={{ fontSize: "14px", fontWeight: "600", color: "#232323", ...styles?.bold }}>
                      {selectedPrescription.patientName}
                    </span>
                  </div>
                  <div className="info-row" style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ fontSize: "14px", color: "#666", ...styles?.subheading }}>
                      Age:
                    </span>
                    <span style={{ fontSize: "14px", fontWeight: "600", color: "#232323", ...styles?.bold }}>
                      {selectedPrescription.patientAge} years
                    </span>
                  </div>
                  <div className="info-row" style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ fontSize: "14px", color: "#666", ...styles?.subheading }}>
                      Gender:
                    </span>
                    <span style={{ fontSize: "14px", fontWeight: "600", color: "#232323", ...styles?.bold }}>
                      {selectedPrescription.patientGender}
                    </span>
                  </div>
                </div>
              </div>

              {/* Medications */}
              <div style={{ marginBottom: "20px" }}>
                <h3
                  style={{
                    fontSize: "16px",
                    fontWeight: "700",
                    color: "#232323",
                    marginBottom: "15px",
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    ...styles?.bold,
                  }}
                >
                  <FontAwesomeIcon icon={faPills} style={{ color: "#8C181B" }} />
                  ℞ Medications
                </h3>
                {selectedPrescription.medications.map((med, index) => (
                  <div
                    key={index}
                    className="medication-item"
                    style={{
                      backgroundColor: "#f8f9fa",
                      padding: "15px",
                      borderRadius: "10px",
                      marginBottom: "12px",
                      borderLeft: "4px solid #8C181B",
                    }}
                  >
                    <h4
                      style={{
                        fontSize: "15px",
                        fontWeight: "700",
                        color: "#232323",
                        marginBottom: "10px",
                        ...styles?.bold,
                      }}
                    >
                      {index + 1}. {med.medicationName || "Medication"}
                    </h4>
                    <div style={{ display: "grid", gap: "6px", paddingLeft: "20px" }}>
                      {med.dosage && (
                        <div style={{ fontSize: "14px", color: "#666", ...styles?.subheading }}>
                          <strong>Dosage:</strong> {med.dosage}
                        </div>
                      )}
                      {med.frequency && (
                        <div style={{ fontSize: "14px", color: "#666", ...styles?.subheading }}>
                          <strong>Frequency:</strong> {med.frequency}
                        </div>
                      )}
                      {med.duration && (
                        <div style={{ fontSize: "14px", color: "#666", ...styles?.subheading }}>
                          <strong>Duration:</strong> {med.duration}
                        </div>
                      )}
                      {med.instructions && (
                        <div style={{ fontSize: "14px", color: "#666", ...styles?.subheading }}>
                          <strong>Instructions:</strong> {med.instructions}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Treatment Plan */}
              {selectedPrescription.treatmentPlan && (
                <div
                  style={{
                    backgroundColor: "#fff7e6",
                    padding: "15px",
                    borderRadius: "10px",
                    marginBottom: "20px",
                    borderLeft: "4px solid #ff9800",
                  }}
                >
                  <h3
                    style={{
                      fontSize: "16px",
                      fontWeight: "700",
                      color: "#232323",
                      marginBottom: "10px",
                      ...styles?.bold,
                    }}
                  >
                    Clinical Notes &amp; Treatment Plan
                  </h3>
                  <p style={{ fontSize: "14px", color: "#666", lineHeight: "1.6", ...styles?.subheading }}>
                    {selectedPrescription.treatmentPlan}
                  </p>
                </div>
              )}

              {/* Download Button */}
              <button
                onClick={() => generatePDF(selectedPrescription)}
                style={{
                  width: "100%",
                  padding: "15px",
                  backgroundColor: "#8C181B",
                  color: "#fff",
                  border: "none",
                  borderRadius: "10px",
                  fontSize: "16px",
                  fontWeight: "700",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "10px",
                  transition: "all 0.3s ease",
                  ...styles?.bold,
                }}
                onMouseEnter={(e) => {
                  e.target.style.backgroundColor = "#6B1316";
                  e.target.style.transform = "scale(1.02)";
                }}
                onMouseLeave={(e) => {
                  e.target.style.backgroundColor = "#8C181B";
                  e.target.style.transform = "scale(1)";
                }}
              >
                <FontAwesomeIcon icon={faDownload} style={{ fontSize: "18px" }} />
                Download Prescription PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
    </>
  );
};

export default DoctorPrescriptions;
