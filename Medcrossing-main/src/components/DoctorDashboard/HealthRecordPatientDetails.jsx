"use client";
import React from "react";
import Image from "next/image";
import { getSafeExternalUrl } from "../../lib/safeUrl";

// Memoized file attachment component for better performance
const FileAttachment = React.memo(({ file, fileName, fileType, onViewFile }) => {
  if (!file) return null;
  
  const isImage = React.useMemo(() => {
    if (fileType) return fileType.startsWith('image/');
    if (fileName) {
      const extension = fileName.toLowerCase().split('.').pop();
      return ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'svg'].includes(extension);
    }
    return false;
  }, [fileType, fileName]);

  return (
    <button
      onClick={() => onViewFile({ url: file, name: fileName, type: fileType })}
      className="file-attachment-btn"
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "8px",
        padding: "8px 16px",
        backgroundColor: "#f8f9fa",
        color: "#495057",
        border: "2px solid #e9ecef",
        borderRadius: "8px",
        fontSize: "13px",
        fontWeight: "500",
        cursor: "pointer",
        marginTop: "8px",
        textDecoration: "none",
        transition: "all 0.2s ease-in-out",
      }}
      onMouseOver={(e) => {
        e.target.style.backgroundColor = "#e9ecef";
        e.target.style.borderColor = "#6c757d";
        e.target.style.transform = "translateY(-1px)";
      }}
      onMouseOut={(e) => {
        e.target.style.backgroundColor = "#f8f9fa";
        e.target.style.borderColor = "#e9ecef";
        e.target.style.transform = "translateY(0)";
      }}
    >
      <span style={{ fontSize: "16px" }}>{isImage ? "🖼️" : "📄"}</span>
      <span>View {isImage ? "Image" : "File"}</span>
      {fileName && <span style={{ color: "#6c757d" }}>({fileName})</span>}
    </button>
  );
});

const HealthRecordPatientDetails = React.memo(({ patient, styles, onBack }) => {
  // Memoize date formatting functions
  const formatDate = React.useCallback((date) => {
    if (!date) return "N/A";

    let formattedDate;
    if (date.toDate) {
      formattedDate = date.toDate();
    } else if (date.seconds) {
      formattedDate = new Date(date.seconds * 1000);
    } else {
      formattedDate = new Date(date);
    }

    if (isNaN(formattedDate.getTime())) {
      return "N/A";
    }

    return formattedDate.toLocaleDateString("en-US", {
      month: "2-digit",
      day: "2-digit",
      year: "2-digit",
    });
  }, []);

  const formatFullDate = React.useCallback((date) => {
    if (!date) return "N/A";

    let formattedDate;
    if (date.toDate) {
      formattedDate = date.toDate();
    } else if (date.seconds) {
      formattedDate = new Date(date.seconds * 1000);
    } else {
      formattedDate = new Date(date);
    }

    if (isNaN(formattedDate.getTime())) {
      return "N/A";
    }

    return formattedDate.toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    });
  }, []);

  const buildStableNoteKey = React.useCallback((note, type, sourceId, index) => {
    const idPart = String(note?.id || note?.noteId || "no-id").trim();
    const datePart = String(
      note?.dateAdded || note?.createdAt || note?.date || "no-date",
    ).trim();
    return `${sourceId}-${type}-${idPart}-${datePart}-${index}`;
  }, []);

  // State variables - Start with available patient data immediately
  const [patientDetails, setPatientDetails] = React.useState(patient);
  const [medicalHistory, setMedicalHistory] = React.useState([]);
  const [patientNotes, setPatientNotes] = React.useState([]);
  const [loading, setLoading] = React.useState({
    userDetails: false,
    notes: false, // Start as false to show content immediately
    medicalHistory: false,
    prescriptions: false,
    labResults: false,
  });
  const [uniqueIdentifiers, setUniqueIdentifiers] = React.useState([]);
  const [viewingFile, setViewingFile] = React.useState(null);
  const [showFileModal, setShowFileModal] = React.useState(false);

  // Function to handle file viewing
  const handleViewFile = React.useCallback((file) => {
    setViewingFile(file);
    setShowFileModal(true);
  }, []);

  // Function to close file modal
  const handleCloseFileModal = React.useCallback(() => {
    setViewingFile(null);
    setShowFileModal(false);
  }, []);

  // Function to determine if file is an image
  const isImageFile = React.useCallback((fileType, fileName) => {
    if (fileType) {
      return fileType.startsWith('image/');
    }
    if (fileName) {
      const extension = fileName.toLowerCase().split('.').pop();
      return ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'svg'].includes(extension);
    }
    return false;
  }, []);

  // Function to render file attachment button using memoized component
  const renderFileAttachment = React.useCallback((file, fileName, fileType) => {
    return <FileAttachment file={file} fileName={fileName} fileType={fileType} onViewFile={handleViewFile} />;
  }, [handleViewFile]);

  React.useEffect(() => {
    // Load data progressively instead of all at once
    if (patient?.id) {
      loadUserDetails();
      loadPatientNotes();
      loadMedicalRecords();
    }
  }, [patient?.id]);

  // Load user details first (fastest)
  const loadUserDetails = async () => {
    setLoading(prev => ({ ...prev, userDetails: true }));
    try {
      const { doc, getDoc } = await import("firebase/firestore");
      const { db } = await import("../../lib/firebase");

      const userRef = doc(db, "users", patient.id);
      const userSnap = await getDoc(userRef);

      if (userSnap.exists()) {
        const userData = userSnap.data();
        const updatedPatientDetails = {
          ...patient,
          ...userData,
          age: userData.age || patient.age || "N/A",
          gender: userData.gender || patient.gender || "N/A",
          bloodType: userData.bloodType || "N/A",
          allergies: userData.allergies || "None known",
          phoneNumber: userData.phoneNumber || userData.phone || "N/A",
          email: userData.email || patient.email || "N/A",
        };
        setPatientDetails(updatedPatientDetails);
      }
    } catch (error) {
      // Handle error silently
    } finally {
      setLoading(prev => ({ ...prev, userDetails: false }));
    }
  };

  // Load notes in parallel
  const loadPatientNotes = async () => {
    setLoading(prev => ({ ...prev, notes: true }));
    try {
      const { collection, getDocs, query, where } = await import("firebase/firestore");
      const { db } = await import("../../lib/firebase");

      // Build patient identifiers for queries
      const patientIdentifiers = [
        patient.id,
        patient.email,
        patient.patientId,
        patient.uid,
      ].filter(Boolean);

      const uniqueIdentifiers = [...new Set(patientIdentifiers.filter(id => id && id.trim()))];
      setUniqueIdentifiers(uniqueIdentifiers);

      // Use Promise.all for parallel querying - much faster!
      const [doctorNotesResults, medicalHistoryResults, prescriptionResults, labResultsResults] = await Promise.all([
        // Load doctor notes
        Promise.all(uniqueIdentifiers.map(async (identifier) => {
          try {
            const doctorNotesHistoryRef = collection(db, "doctornoteshistory");
            let doctorNotesQuery = query(doctorNotesHistoryRef, where("patientId", "==", identifier));
            let doctorNotesSnap = await getDocs(doctorNotesQuery);

            if (doctorNotesSnap.size === 0 && identifier.includes('@')) {
              doctorNotesQuery = query(doctorNotesHistoryRef, where("patientEmail", "==", identifier));
              doctorNotesSnap = await getDocs(doctorNotesQuery);
            }

            return doctorNotesSnap.docs;
          } catch (error) {
            return []; // Return empty array on error
          }
        })),

        // Load medical history
        Promise.all(uniqueIdentifiers.map(async (identifier) => {
          try {
            const medicalHistoryRef = collection(db, "medicalHistory");
            let medicalQuery = query(medicalHistoryRef, where("patientId", "==", identifier));
            let medicalSnap = await getDocs(medicalQuery);
            
            if (medicalSnap.size === 0 && identifier.includes('@')) {
              medicalQuery = query(medicalHistoryRef, where("patientEmail", "==", identifier));
              medicalSnap = await getDocs(medicalQuery);
            }
            
            return medicalSnap.docs;
          } catch (error) {
            return [];
          }
        })),

        // Load prescriptions
        Promise.all(uniqueIdentifiers.map(async (identifier) => {
          try {
            const prescriptionsRef = collection(db, "prescriptions");
            let prescriptionQuery = query(prescriptionsRef, where("patientId", "==", identifier));
            let prescriptionSnap = await getDocs(prescriptionQuery);
            
            if (prescriptionSnap.size === 0 && identifier.includes('@')) {
              prescriptionQuery = query(prescriptionsRef, where("patientEmail", "==", identifier));
              prescriptionSnap = await getDocs(prescriptionQuery);
            }
            
            return prescriptionSnap.docs;
          } catch (error) {
            return [];
          }
        })),

        // Load lab results
        Promise.all(uniqueIdentifiers.map(async (identifier) => {
          try {
            const labResultsRef = collection(db, "labResults");
            let labQuery = query(labResultsRef, where("patientId", "==", identifier));
            let labSnap = await getDocs(labQuery);
            
            if (labSnap.size === 0 && identifier.includes('@')) {
              labQuery = query(labResultsRef, where("patientEmail", "==", identifier));
              labSnap = await getDocs(labQuery);
            }
            
            return labSnap.docs;
          } catch (error) {
            return [];
          }
        }))
      ]);

      // Process doctor notes
      const notesData = [];
      doctorNotesResults.flat().forEach((doc) => {
        const data = doc.data();
        const docId = doc.id;

        // Process all note types efficiently
        const noteTypes = [
          { array: data.consultationNotes, type: 'consultation' },
          { array: data.medications, type: 'medication' },
          { array: data.followupNotes, type: 'followup' },
          { array: data.generalNotes, type: 'general' }
        ];

        noteTypes.forEach(({ array, type }) => {
          if (array && Array.isArray(array)) {
            array.forEach((note, index) => {
              notesData.push({
                id: `${docId}_${type}_${index}`,
                title: note.title || `${type.charAt(0).toUpperCase() + type.slice(1)} Note`,
                content: note.content || note.diagnosis || (type === 'medication' ? `${note.medicationName} - ${note.dosage}` : ""),
                type,
                ...note, // Include all note properties
                doctorName: data.doctorName || "Doctor",
                dateAdded: note.createdAt || data.createdAt || data.dateAdded || new Date().toISOString(),
                source: `health_record_${type}`,
              });
            });
          }
        });
      });

      // Process medical history
      const medicalHistoryData = medicalHistoryResults.flat().map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          condition: data.condition || data.title || "Medical Condition",
          description: data.description || "",
          dateAdded: data.dateAdded || data.uploadDate || data.createdAt || new Date().toISOString(),
          dateOfRecord: data.dateOfRecord || data.dateAdded,
          status: data.status || "active",
          title: data.title || data.condition,
          type: data.type || "medical-history",
          fileUrl: data.fileUrl || "",
          fileName: data.fileName || "",
          fileType: data.fileType || "",
        };
      });

      // Process prescriptions
      const prescriptionsData = prescriptionResults.flat().map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          medicationName: data.medication || data.medicationName || data.title || "Medication",
          dosage: data.dosage || "",
          frequency: data.frequency || "",
          duration: data.duration || "",
          instructions: data.instructions || data.description || "",
          description: data.description || "",
          doctorName: data.doctorName || "Doctor",
          prescribedDate: data.prescribedDate || data.dateOfRecord || data.uploadDate || data.dateAdded,
          dateAdded: data.dateAdded || data.uploadDate || data.createdAt || new Date().toISOString(),
          status: data.status || "active",
          title: data.title || data.medication || data.medicationName,
          type: data.type || "prescriptions",
          fileUrl: data.fileUrl || "",
          fileName: data.fileName || "",
          fileType: data.fileType || "",
        };
      });

      // Process lab results
      const labResultsData = labResultsResults.flat().map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          testName: data.testName || data.title || "Lab Test",
          result: data.result || data.testResult || "",
          normalRange: data.normalRange || "",
          unit: data.unit || "",
          description: data.description || data.notes || "",
          testDate: data.testDate || data.dateOfRecord || data.uploadDate || data.dateAdded,
          dateAdded: data.dateAdded || data.uploadDate || data.createdAt || new Date().toISOString(),
          status: data.status || "active",
          title: data.title || data.testName,
          type: data.type || "lab-results",
          fileUrl: data.fileUrl || "",
          fileName: data.fileName || "",
          fileType: data.fileType || "",
        };
      });

      // Sort all data by date (most recent first)
      const sortByDate = (a, b) => new Date(b.dateAdded) - new Date(a.dateAdded);
      notesData.sort(sortByDate);
      medicalHistoryData.sort(sortByDate);
      prescriptionsData.sort(sortByDate);
      labResultsData.sort(sortByDate);

      // Update state progressively
      setPatientNotes(notesData);
      setMedicalHistory(medicalHistoryData);
      setPatientDetails(previous => ({
        ...previous,
        prescriptions: prescriptionsData,
        labResults: labResultsData,
      }));

    } catch (error) {
      // Handle error silently
    } finally {
      setLoading(prev => ({ ...prev, notes: false }));
    }
  };

  // Load medical records separately for better performance
  const loadMedicalRecords = async () => {
    setLoading(prev => ({ ...prev, medicalHistory: true, prescriptions: true, labResults: true }));
    // This function can be empty or load additional data if needed
    // Since we're already loading everything in loadPatientNotes for now
    setLoading(prev => ({ ...prev, medicalHistory: false, prescriptions: false, labResults: false }));
  };

  return (
    <>
      <style jsx>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }        
        /* Mobile Responsive Styles */
        @media (max-width: 992px) {
          .patient-card { padding: 20px !important; }
          .medical-section { padding: 20px !important; }
          .record-card { padding: 16px !important; }
          .info-grid { grid-template-columns: 1fr 1fr !important; gap: 12px !important; }
        }
        
        @media (max-width: 768px) {
          .patient-card { padding: 18px !important; margin-bottom: 18px !important; }
          .avatar-container { width: 60px !important; height: 60px !important; }
          .medical-section { padding: 16px !important; margin-bottom: 18px !important; }
          .section-icon { width: 28px !important; height: 28px !important; font-size: 14px !important; }
          .record-card { padding: 14px !important; margin-bottom: 12px !important; }
          .info-grid { grid-template-columns: 1fr !important; gap: 10px !important; }
          .info-label { font-size: 11px !important; }
          .info-value { font-size: 13px !important; }
        }
        
        @media (max-width: 576px) {
          .patient-card { padding: 15px !important; }
          .avatar-container { width: 50px !important; height: 50px !important; }
          .medical-section { padding: 14px !important; }
          .section-icon { width: 24px !important; height: 24px !important; font-size: 12px !important; }
          .record-card { padding: 12px !important; }
          .info-label { font-size: 10px !important; }
          .info-value { font-size: 12px !important; }
          .status-badge { font-size: 9px !important; padding: 3px 10px !important; }
          .empty-state { padding: 32px 16px !important; }
          .empty-state-icon { font-size: 36px !important; }
          .back-button { padding: 8px 16px !important; font-size: 12px !important; }
        }
        
        .patient-card {
          background: linear-gradient(135deg, #ffffff 0%, #f8f9fa 100%);
          border-radius: 16px;
          padding: 32px;
          margin-bottom: 24px;
          box-shadow: 0 8px 32px rgba(0, 0, 0, 0.08);
          border: 1px solid rgba(255, 255, 255, 0.2);
          animation: fadeIn 0.6s ease-out;
        }
        
        .medical-section {
          background: #ffffff;
          border-radius: 16px;
          padding: 28px;
          margin-bottom: 24px;
          box-shadow: 0 4px 20px rgba(0, 0, 0, 0.06);
          border: 1px solid #e9ecef;
          transition: all 0.3s ease;
        }
        
        .medical-section:hover {
          box-shadow: 0 8px 32px rgba(0, 0, 0, 0.12);
          transform: translateY(-2px);
        }
        
        .section-header {
          display: flex;
          align-items: center;
          gap: 12px;
          margin-bottom: 20px;
          padding-bottom: 12px;
          border-bottom: 2px solid #f1f3f4;
        }
        
        .section-icon {
          width: 32px;
          height: 32px;
          border-radius: 8px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 16px;
        }
        
        .record-card {
          background: #ffffff;
          border: 2px solid #e9ecef;
          border-radius: 12px;
          padding: 20px;
          margin-bottom: 16px;
          transition: all 0.3s ease;
          position: relative;
          overflow: hidden;
        }
        
        .record-card::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          width: 4px;
          height: 100%;
          background: linear-gradient(135deg, #8C181B 0%, #dc3545 100%);
        }
        
        .record-card:hover {
          border-color: #8C181B;
          box-shadow: 0 6px 24px rgba(140, 24, 27, 0.15);
          transform: translateY(-1px);
        }
        
        .note-type-consultation {
          background: linear-gradient(135deg, #e3f2fd 0%, #f3e5f5 100%);
          border-left-color: #2196f3;
        }
        
        .note-type-medication {
          background: linear-gradient(135deg, #e8f5e8 0%, #f1f8e9 100%);
          border-left-color: #4caf50;
        }
        
        .note-type-followup {
          background: linear-gradient(135deg, #fff8e1 0%, #fef7cd 100%);
          border-left-color: #ff9800;
        }
        
        .note-type-general {
          background: linear-gradient(135deg, #f5f5f5 0%, #fafafa 100%);
          border-left-color: #607d8b;
        }
        
        .status-badge {
          display: inline-flex;
          align-items: center;
          padding: 4px 12px;
          border-radius: 20px;
          font-size: 11px;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }
        
        .status-active {
          background: linear-gradient(135deg, #4caf50 0%, #66bb6a 100%);
          color: white;
        }
        
        .status-inactive {
          background: linear-gradient(135deg, #9e9e9e 0%, #bdbdbd 100%);
          color: white;
        }
        
        .info-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 16px;
          margin-top: 16px;
        }
        
        .info-item {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }
        
        .info-label {
          font-size: 12px;
          font-weight: 600;
          color: #6c757d;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }
        
        .info-value {
          font-size: 14px;
          font-weight: 500;
          color: #333;
        }
        
        .empty-state {
          text-align: center;
          padding: 48px 24px;
          color: #6c757d;
        }
        
        .empty-state-icon {
          font-size: 48px;
          margin-bottom: 16px;
          opacity: 0.6;
        }
        
        .loading-spinner {
          width: 40px;
          height: 40px;
          border: 3px solid #f3f3f3;
          border-top: 3px solid #8C181B;
          border-radius: 50%;
          animation: spin 1s linear infinite;
        }
        
        .back-button {
          background: linear-gradient(135deg, #8C181B 0%, #dc3545 100%);
          color: white;
          border: none;
          border-radius: 12px;
          padding: 12px 24px;
          cursor: pointer;
          font-size: 14px;
          font-weight: 600;
          transition: all 0.3s ease;
          display: flex;
          align-items: center;
          gap: 8px;
        }
        
        .back-button:hover {
          transform: translateY(-2px);
          box-shadow: 0 6px 20px rgba(140, 24, 27, 0.3);
        }
        
        .avatar-container {
          width: 80px;
          height: 80px;
          border-radius: 16px;
          overflow: hidden;
          position: relative;
          box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
        }
      `}</style>

      {/* Header */}
      <div style={{ marginBottom: "32px" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "24px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "20px" }}>
            <button onClick={onBack} className="back-button">
              <span>←</span>
              <span>Back</span>
            </button>
            <h2 style={{ fontSize: "28px", fontWeight: "700", color: "#333", margin: 0, ...styles.bold }}>
              Patient Health Record Details
            </h2>
          </div>
        </div>
      </div>

      {/* Only show main loading if user details are loading */}
      {loading.userDetails && (
        <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "200px", marginBottom: "24px" }}>
          <div className="loading-spinner"></div>
          <span style={{ marginLeft: "16px", color: "#666", fontSize: "16px" }}>Loading patient details...</span>
        </div>
      )}

      {/* Main Content */}
      <div className="row g-4">
        {/* Left Column */}
        <div className="col-lg-6">
          {/* Patient Info Card */}
          <div className="patient-card">
            <div style={{ display: "flex", alignItems: "center", gap: "20px", marginBottom: "24px" }}>
              <div className="avatar-container">
                <Image
                  src="/images/doctor1.svg"
                  alt={patient.name}
                  width={80}
                  height={80}
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                />
              </div>
              <div>
                <h3 style={{ fontSize: "24px", fontWeight: "700", color: "#333", margin: "0 0 8px 0", ...styles.bold }}>
                  {patientDetails.name}
                </h3>
                <div style={{ display: "flex", gap: "16px", fontSize: "14px", color: "#666" }}>
                  <span><strong>Age:</strong> {patientDetails.age}</span>
                  <span><strong>Gender:</strong> {patientDetails.gender}</span>
                </div>
              </div>
            </div>

            <div className="info-grid">
              <div className="info-item">
                <span className="info-label">Patient ID</span>
                <span className="info-value">{patientDetails.patientId ? patientDetails.patientId.slice(-8) : "N/A"}</span>
              </div>
              <div className="info-item">
                <span className="info-label">Contact</span>
                <span className="info-value">{patientDetails.phoneNumber || patientDetails.phone}</span>
              </div>
              <div className="info-item">
                <span className="info-label">Email</span>
                <span className="info-value">{patientDetails.email}</span>
              </div>
              <div className="info-item">
                <span className="info-label">Blood Type</span>
                <span className="info-value" style={{ color: "#8C181B", fontWeight: "700" }}>{patientDetails.bloodType}</span>
              </div>
              <div className="info-item">
                <span className="info-label">Allergies</span>
                <span className="info-value">
                  {Array.isArray(patientDetails.allergies) ? patientDetails.allergies.join(", ") : patientDetails.allergies}
                </span>
              </div>
            </div>
          </div>

          {/* Doctor Notes Section */}
          <div className="medical-section">
            <div className="section-header">
              <div className="section-icon" style={{ backgroundColor: "#e3f2fd", color: "#1976d2" }}>📋</div>
              <h4 style={{ fontSize: "20px", fontWeight: "600", color: "#333", margin: 0, ...styles.bold }}>
                Doctor Notes & Consultations
                {loading.notes && <span style={{ marginLeft: "12px", fontSize: "12px", color: "#666" }}>Loading...</span>}
              </h4>
            </div>

            {loading.notes ? (
              <div style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: "40px" }}>
                <div className="loading-spinner" style={{ width: "24px", height: "24px" }}></div>
                <span style={{ marginLeft: "12px", color: "#666", fontSize: "14px" }}>Loading notes...</span>
              </div>
            ) : patientNotes && patientNotes.length > 0 ? (
              <div>
                {Object.entries(
                  patientNotes.reduce((grouped, note) => {
                    const sourceId = note.id.split('_')[0];
                    if (!grouped[sourceId]) {
                      grouped[sourceId] = [];
                    }
                    grouped[sourceId].push(note);
                    return grouped;
                  }, {})
                ).slice(0, 5).map(([sourceId, notes], recordIndex) => {
                  const latestNote = notes.sort((a, b) => new Date(b.dateAdded) - new Date(a.dateAdded))[0];
                  const consultationNotes = notes.filter(n => n.type === 'consultation');
                  const medicationNotes = notes.filter(n => n.type === 'medication');
                  const followupNotes = notes.filter(n => n.type === 'followup');
                  const generalNotes = notes.filter(n => n.type === 'general');

                  return (
                    <div key={sourceId} className="record-card" style={{ marginBottom: "20px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
                        <div>
                          <h6 style={{ fontSize: "16px", fontWeight: "600", color: "#333", margin: "0 0 4px 0" }}>
                            Medical Consultation Record
                          </h6>
                          <p style={{ fontSize: "12px", color: "#666", margin: 0 }}>
                            👨‍⚕️ {latestNote.doctorName} • 📅 {formatDate(latestNote.dateAdded)}
                          </p>
                        </div>
                        <div className="status-badge status-active">ACTIVE</div>
                      </div>

                      <div style={{ fontSize: "12px", color: "#666", backgroundColor: "#f8f9fa", padding: "12px", borderRadius: "8px", marginBottom: "16px" }}>
                        <strong>Summary:</strong> {notes.length} notes •
                        <strong> Consultations:</strong> {consultationNotes.length} •
                        <strong> Medications:</strong> {medicationNotes.length} •
                        <strong> Follow-ups:</strong> {followupNotes.length}
                      </div>

                      {/* Consultation Notes */}
                      {consultationNotes.length > 0 && (
                        <div style={{ marginBottom: "16px" }}>
                          <h6 style={{ fontSize: "14px", fontWeight: "600", color: "#1976d2", marginBottom: "8px" }}>
                            🩺 Consultations ({consultationNotes.length})
                          </h6>
                          {consultationNotes.slice(0, 2).map((note, noteIndex) => (
                            <div key={buildStableNoteKey(note, "consultation", sourceId, noteIndex)} className="note-type-consultation" style={{ padding: "12px", borderRadius: "8px", marginBottom: "8px", borderLeft: "4px solid #1976d2" }}>
                              <div style={{ fontSize: "13px", fontWeight: "600", color: "#333", marginBottom: "4px" }}>
                                {note.title}
                              </div>
                              {note.diagnosis && (
                                <p style={{ fontSize: "12px", color: "#666", margin: "0 0 4px 0" }}>
                                  <strong>Diagnosis:</strong> {note.diagnosis}
                                </p>
                              )}
                              {note.symptoms && (
                                <p style={{ fontSize: "12px", color: "#666", margin: "0 0 4px 0" }}>
                                  <strong>Symptoms:</strong> {note.symptoms}
                                </p>
                              )}
                              <p style={{ fontSize: "11px", color: "#999", margin: 0 }}>
                                📅 {formatDate(note.dateAdded)}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Medication Notes */}
                      {medicationNotes.length > 0 && (
                        <div style={{ marginBottom: "16px" }}>
                          <h6 style={{ fontSize: "14px", fontWeight: "600", color: "#4caf50", marginBottom: "8px" }}>
                            💊 Medications ({medicationNotes.length})
                          </h6>
                          {medicationNotes.slice(0, 2).map((medication, medIndex) => (
                            <div key={buildStableNoteKey(medication, "medication", sourceId, medIndex)} className="note-type-medication" style={{ padding: "12px", borderRadius: "8px", marginBottom: "8px", borderLeft: "4px solid #4caf50" }}>
                              <div style={{ fontSize: "13px", fontWeight: "600", color: "#333", marginBottom: "4px" }}>
                                💊 {medication.medicationName || medication.title}
                              </div>
                              {medication.dosage && (
                                <p style={{ fontSize: "12px", color: "#666", margin: "0 0 4px 0" }}>
                                  <strong>Dosage:</strong> {medication.dosage}
                                </p>
                              )}
                              {medication.frequency && (
                                <p style={{ fontSize: "12px", color: "#666", margin: "0 0 4px 0" }}>
                                  <strong>Frequency:</strong> {medication.frequency}
                                </p>
                              )}
                              <p style={{ fontSize: "11px", color: "#999", margin: 0 }}>
                                📅 {formatDate(medication.dateAdded)}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Follow-up Notes */}
                      {followupNotes.length > 0 && (
                        <div>
                          <h6 style={{ fontSize: "14px", fontWeight: "600", color: "#ff9800", marginBottom: "8px" }}>
                            📅 Follow-ups ({followupNotes.length})
                          </h6>
                          {followupNotes.slice(0, 1).map((followup, followIndex) => (
                            <div key={buildStableNoteKey(followup, "followup", sourceId, followIndex)} className="note-type-followup" style={{ padding: "12px", borderRadius: "8px", marginBottom: "8px", borderLeft: "4px solid #ff9800" }}>
                              <div style={{ fontSize: "13px", fontWeight: "600", color: "#333", marginBottom: "4px" }}>
                                {followup.title}
                              </div>
                              {followup.followUpDate && (
                                <p style={{ fontSize: "12px", color: "#666", margin: "0 0 4px 0" }}>
                                  <strong>Follow-up Date:</strong> {formatDate(followup.followUpDate)}
                                </p>
                              )}
                              <p style={{ fontSize: "11px", color: "#999", margin: 0 }}>
                                📅 {formatDate(followup.dateAdded)}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="empty-state">
                <div className="empty-state-icon">📋</div>
                <h6 style={{ fontSize: "16px", color: "#666", marginBottom: "8px" }}>No Doctor Notes Found</h6>
                <p style={{ fontSize: "14px", color: "#999", margin: 0 }}>
                  No consultation records have been created for this patient yet.
                </p>
              </div>
            )}
          </div>

          {/* Previous Visits */}
          <div className="medical-section">
            <div className="section-header">
              <div className="section-icon" style={{ backgroundColor: "#fff3e0", color: "#f57c00" }}>📅</div>
              <h4 style={{ fontSize: "20px", fontWeight: "600", color: "#333", margin: 0, ...styles.bold }}>
                Previous Visits
              </h4>
            </div>

            {patient.appointments && patient.appointments.length > 1 ? (
              patient.appointments
                .sort((a, b) => new Date(b.appointmentDate) - new Date(a.appointmentDate))
                .slice(1, 4)
                .map((appointment, index) => (
                  <div key={index} className="record-card" style={{ marginBottom: index < 2 ? "16px" : "0" }}>
                    <h6 style={{ fontSize: "14px", fontWeight: "600", color: "#333", marginBottom: "4px" }}>
                      {formatFullDate(appointment.appointmentDate)} - {appointment.reason || "General Consultation"}
                    </h6>
                    <p style={{ fontSize: "12px", color: "#666", margin: 0 }}>
                      Status: {appointment.status || "Completed"} | Time: {appointment.timeSlot || "N/A"}
                    </p>
                  </div>
                ))
            ) : (
              <div className="empty-state">
                <div className="empty-state-icon">📅</div>
                <p style={{ fontSize: "14px", color: "#666", margin: 0 }}>No previous visits found</p>
              </div>
            )}
          </div>
        </div>

        {/* Right Column */}
        <div className="col-lg-6">
          {/* Medical History */}
          <div className="medical-section">
            <div className="section-header">
              <div className="section-icon" style={{ backgroundColor: "#ffebee", color: "#c62828" }}>🩺</div>
              <h4 style={{ fontSize: "20px", fontWeight: "600", color: "#333", margin: 0, ...styles.bold }}>
                Medical History
                {loading.medicalHistory && <span style={{ marginLeft: "12px", fontSize: "12px", color: "#666" }}>Loading...</span>}
              </h4>
            </div>

            {loading.medicalHistory ? (
              <div style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: "40px" }}>
                <div className="loading-spinner" style={{ width: "24px", height: "24px" }}></div>
                <span style={{ marginLeft: "12px", color: "#666", fontSize: "14px" }}>Loading medical history...</span>
              </div>
            ) : medicalHistory && medicalHistory.length > 0 ? (
              <div>
                {medicalHistory.map((record, index) => (
                  <div key={record.id} className="record-card">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", marginBottom: "12px" }}>
                      <h6 style={{ fontSize: "15px", fontWeight: "600", color: "#333", margin: 0 }}>
                        {record.condition || record.title}
                      </h6>
                      <div className={`status-badge ${record.status === 'active' ? 'status-active' : 'status-inactive'}`}>
                        {record.status || "Active"}
                      </div>
                    </div>
                    {record.description && (
                      <p style={{ fontSize: "13px", color: "#666", marginBottom: "12px" }}>
                        {record.description}
                      </p>
                    )}
                    {record.fileUrl && renderFileAttachment(record.fileUrl, record.fileName, record.fileType)}
                    <p style={{ fontSize: "12px", color: "#8C181B", fontWeight: "500", margin: "8px 0 0 0" }}>
                      📅 {formatDate(record.dateAdded)}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty-state">
                <div className="empty-state-icon">🩺</div>
                <p style={{ fontSize: "14px", color: "#666", margin: 0 }}>No medical conditions recorded</p>
              </div>
            )}
          </div>

          {/* Prescriptions */}
          <div className="medical-section">
            <div className="section-header">
              <div className="section-icon" style={{ backgroundColor: "#e8f5e8", color: "#2e7d32" }}>💊</div>
              <h4 style={{ fontSize: "20px", fontWeight: "600", color: "#333", margin: 0, ...styles.bold }}>
                Prescriptions
                {loading.prescriptions && <span style={{ marginLeft: "12px", fontSize: "12px", color: "#666" }}>Loading...</span>}
              </h4>
            </div>

            {loading.prescriptions ? (
              <div style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: "40px" }}>
                <div className="loading-spinner" style={{ width: "24px", height: "24px" }}></div>
                <span style={{ marginLeft: "12px", color: "#666", fontSize: "14px" }}>Loading prescriptions...</span>
              </div>
            ) : patientDetails.prescriptions && patientDetails.prescriptions.length > 0 ? (
              <div>
                {patientDetails.prescriptions.map((prescription, index) => (
                  <div key={prescription.id} className="record-card">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", marginBottom: "12px" }}>
                      <h6 style={{ fontSize: "15px", fontWeight: "600", color: "#333", margin: 0 }}>
                        💊 {prescription.medicationName || prescription.title}
                      </h6>
                      <div className={`status-badge ${prescription.status === 'active' ? 'status-active' : 'status-inactive'}`}>
                        {prescription.status || "Active"}
                      </div>
                    </div>
                    
                    <div className="info-grid" style={{ marginBottom: "12px" }}>
                      {prescription.dosage && (
                        <div className="info-item">
                          <span className="info-label">Dosage</span>
                          <span className="info-value">{prescription.dosage}</span>
                        </div>
                      )}
                      {prescription.frequency && (
                        <div className="info-item">
                          <span className="info-label">Frequency</span>
                          <span className="info-value">{prescription.frequency}</span>
                        </div>
                      )}
                      {prescription.duration && (
                        <div className="info-item">
                          <span className="info-label">Duration</span>
                          <span className="info-value">{prescription.duration}</span>
                        </div>
                      )}
                    </div>
                    
                    {prescription.instructions && (
                      <p style={{ fontSize: "13px", color: "#666", marginBottom: "12px" }}>
                        <strong>Instructions:</strong> {prescription.instructions}
                      </p>
                    )}
                    
                    {prescription.fileUrl && renderFileAttachment(prescription.fileUrl, prescription.fileName, prescription.fileType)}
                    
                    <p style={{ fontSize: "12px", color: "#28a745", fontWeight: "500", margin: "8px 0 0 0" }}>
                      👨‍⚕️ {prescription.doctorName || "Doctor"} • 📅 {formatDate(prescription.prescribedDate || prescription.dateAdded)}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty-state">
                <div className="empty-state-icon">💊</div>
                <p style={{ fontSize: "14px", color: "#666", margin: 0 }}>No prescriptions recorded</p>
              </div>
            )}
          </div>

          {/* Lab Results */}
          <div className="medical-section">
            <div className="section-header">
              <div className="section-icon" style={{ backgroundColor: "#e3f2fd", color: "#1565c0" }}>🧪</div>
              <h4 style={{ fontSize: "20px", fontWeight: "600", color: "#333", margin: 0, ...styles.bold }}>
                Lab Results
                {loading.labResults && <span style={{ marginLeft: "12px", fontSize: "12px", color: "#666" }}>Loading...</span>}
              </h4>
            </div>

            {loading.labResults ? (
              <div style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: "40px" }}>
                <div className="loading-spinner" style={{ width: "24px", height: "24px" }}></div>
                <span style={{ marginLeft: "12px", color: "#666", fontSize: "14px" }}>Loading lab results...</span>
              </div>
            ) : patientDetails.labResults && patientDetails.labResults.length > 0 ? (
              <div>
                {patientDetails.labResults.map((result, index) => (
                  <div key={result.id} className="record-card">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", marginBottom: "12px" }}>
                      <h6 style={{ fontSize: "15px", fontWeight: "600", color: "#333", margin: 0 }}>
                        🔬 {result.testName || result.title}
                      </h6>
                      <div className={`status-badge ${result.status === 'active' ? 'status-active' : 'status-inactive'}`}>
                        {result.status || "Active"}
                      </div>
                    </div>
                    
                    <div className="info-grid" style={{ marginBottom: "12px" }}>
                      {result.result && (
                        <div className="info-item">
                          <span className="info-label">Result</span>
                          <span className="info-value">{result.result}{result.unit && ` ${result.unit}`}</span>
                        </div>
                      )}
                      {result.normalRange && (
                        <div className="info-item">
                          <span className="info-label">Normal Range</span>
                          <span className="info-value">{result.normalRange}</span>
                        </div>
                      )}
                    </div>
                    
                    {result.description && (
                      <p style={{ fontSize: "13px", color: "#666", marginBottom: "12px" }}>
                        <strong>Notes:</strong> {result.description}
                      </p>
                    )}
                    
                    {result.fileUrl && renderFileAttachment(result.fileUrl, result.fileName, result.fileType)}
                    
                    <p style={{ fontSize: "12px", color: "#007bff", fontWeight: "500", margin: "8px 0 0 0" }}>
                      📅 Test Date: {formatDate(result.testDate || result.dateAdded)}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty-state">
                <div className="empty-state-icon">🧪</div>
                <p style={{ fontSize: "14px", color: "#666", margin: 0 }}>No lab results recorded</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* File Viewing Modal */}
      {showFileModal && viewingFile && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: "rgba(0, 0, 0, 0.8)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            zIndex: 9999,
          }}
          onClick={handleCloseFileModal}
        >
          <div
            style={{
              backgroundColor: "white",
              borderRadius: "16px",
              padding: "24px",
              maxWidth: "90vw",
              maxHeight: "90vh",
              overflow: "auto",
              position: "relative",
              boxShadow: "0 20px 60px rgba(0, 0, 0, 0.3)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={handleCloseFileModal}
              style={{
                position: "absolute",
                top: "16px",
                right: "16px",
                background: "none",
                border: "none",
                fontSize: "24px",
                cursor: "pointer",
                color: "#666",
                padding: "8px",
                borderRadius: "50%",
                width: "40px",
                height: "40px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                transition: "all 0.2s ease",
              }}
              onMouseOver={(e) => {
                e.target.style.backgroundColor = "#f0f0f0";
              }}
              onMouseOut={(e) => {
                e.target.style.backgroundColor = "transparent";
              }}
            >
              ✕
            </button>

            <div style={{ textAlign: "center" }}>
              <h4 style={{ marginBottom: "20px", color: "#333", fontSize: "18px", fontWeight: "600" }}>
                {viewingFile.name || "File Viewer"}
              </h4>
              
              {isImageFile(viewingFile.type, viewingFile.name) ? (
                <img
                  src={viewingFile.url}
                  alt={viewingFile.name || "Medical file"}
                  style={{
                    maxWidth: "100%",
                    maxHeight: "70vh",
                    objectFit: "contain",
                    border: "1px solid #ddd",
                    borderRadius: "12px",
                  }}
                  onError={(e) => {
                    e.target.style.display = "none";
                    e.target.nextSibling.style.display = "block";
                  }}
                />
              ) : (
                <div style={{ padding: "48px", backgroundColor: "#f8f9fa", borderRadius: "12px", border: "2px dashed #dee2e6" }}>
                  <div style={{ fontSize: "48px", marginBottom: "16px" }}>📄</div>
                  <div style={{ fontSize: "16px", color: "#666", marginBottom: "20px" }}>
                    {viewingFile.name || "File"}
                  </div>
                  <a
                    href={getSafeExternalUrl(viewingFile.url) || "#"}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      display: "inline-block",
                      padding: "12px 24px",
                      backgroundColor: "#007bff",
                      color: "white",
                      textDecoration: "none",
                      borderRadius: "8px",
                      fontWeight: "600",
                      transition: "all 0.2s ease",
                    }}
                  >
                    📥 Download File
                  </a>
                </div>
              )}
              
              <div
                style={{
                  display: "none",
                  padding: "48px",
                  backgroundColor: "#f8f9fa",
                  borderRadius: "12px",
                  border: "2px dashed #dee2e6",
                }}
              >
                <div style={{ fontSize: "48px", marginBottom: "16px" }}>❌</div>
                <div style={{ fontSize: "16px", color: "#666", marginBottom: "20px" }}>
                  Unable to display image
                </div>
                <a
                  href={getSafeExternalUrl(viewingFile.url) || "#"}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: "inline-block",
                    padding: "12px 24px",
                    backgroundColor: "#007bff",
                    color: "white",
                    textDecoration: "none",
                    borderRadius: "8px",
                    fontWeight: "600",
                  }}
                >
                  📥 Open in New Tab
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
});

export default HealthRecordPatientDetails;
