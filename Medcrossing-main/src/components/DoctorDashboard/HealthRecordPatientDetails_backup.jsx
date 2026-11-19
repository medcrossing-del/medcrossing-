"use client";
import React from "react";
import Image from "next/image";
import { getSafeExternalUrl } from "../../lib/safeUrl";

const HealthRecordPatientDetails = ({ patient, styles, onBack }) => {
  const formatDate = (date) => {
    if (!date) return "N/A";

    let formattedDate;
    if (date.toDate) {
      // Firestore Timestamp
      formattedDate = date.toDate();
    } else if (date.seconds) {
      // Firestore Timestamp object with seconds
      formattedDate = new Date(date.seconds * 1000);
    } else {
      // Regular date or string
      formattedDate = new Date(date);
    }

    // Check if date is valid
    if (isNaN(formattedDate.getTime())) {
      return "N/A";
    }

    return formattedDate.toLocaleDateString("en-US", {
      month: "2-digit",
      day: "2-digit",
      year: "2-digit",
    });
  };

  const formatFullDate = (date) => {
    if (!date) return "N/A";

    let formattedDate;
    if (date.toDate) {
      // Firestore Timestamp
      formattedDate = date.toDate();
    } else if (date.seconds) {
      // Firestore Timestamp object with seconds
      formattedDate = new Date(date.seconds * 1000);
    } else {
      // Regular date or string
      formattedDate = new Date(date);
    }

    // Check if date is valid
    if (isNaN(formattedDate.getTime())) {
      return "N/A";
    }

    return formattedDate.toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    });
  };

  // Function to handle file viewing
  const handleViewFile = (file) => {
    setViewingFile(file);
    setShowFileModal(true);
  };

  // Function to close file modal
  const handleCloseFileModal = () => {
    setViewingFile(null);
    setShowFileModal(false);
  };

  // Function to determine if file is an image
  const isImageFile = (fileType, fileName) => {
    if (fileType) {
      return fileType.startsWith('image/');
    }
    if (fileName) {
      const extension = fileName.toLowerCase().split('.').pop();
      return ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'svg'].includes(extension);
    }
    return false;
  };

  // Function to render file attachment button
  const renderFileAttachment = (file, fileName, fileType) => {
    if (!file) return null;
    
    const isImage = isImageFile(fileType, fileName);
    
    return (
      <button
        onClick={() => handleViewFile({ url: file, name: fileName, type: fileType })}
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "5px",
          padding: "6px 10px",
          backgroundColor: "#e3f2fd",
          color: "#1976d2",
          border: "1px solid #1976d2",
          borderRadius: "6px",
          fontSize: "12px",
          fontWeight: "500",
          cursor: "pointer",
          marginTop: "5px",
          textDecoration: "none",
        }}
        onMouseOver={(e) => {
          e.target.style.backgroundColor = "#bbdefb";
        }}
        onMouseOut={(e) => {
          e.target.style.backgroundColor = "#e3f2fd";
        }}
      >
        {isImage ? "🖼️" : "📄"} View {isImage ? "Image" : "File"}
        {fileName && ` (${fileName})`}
      </button>
    );
  };

  // Get latest medical record for current visit
  const latestMedicalRecord =
    patient.medicalHistory && patient.medicalHistory.length > 0
      ? patient.medicalHistory.sort((a, b) => {
          const dateA = a.dateAdded?.toDate
            ? a.dateAdded.toDate()
            : new Date(a.dateAdded || 0);
          const dateB = b.dateAdded?.toDate
            ? b.dateAdded.toDate()
            : new Date(b.dateAdded || 0);
          return dateB - dateA;
        })[0]
      : null;

  // Get latest appointment
  const latestAppointment =
    patient.appointments && patient.appointments.length > 0
      ? patient.appointments.sort(
          (a, b) => new Date(b.appointmentDate) - new Date(a.appointmentDate),
        )[0]
      : null;

  // State for patient details and medical history
  const [patientDetails, setPatientDetails] = React.useState(patient);
  const [medicalHistory, setMedicalHistory] = React.useState([]);
  const [patientNotes, setPatientNotes] = React.useState([]);
  const [loading, setLoading] = React.useState(true);
  const [uniqueIdentifiers, setUniqueIdentifiers] = React.useState([]);
  
  // State for file viewing
  const [viewingFile, setViewingFile] = React.useState(null);
  const [showFileModal, setShowFileModal] = React.useState(false);

  React.useEffect(() => {
    loadPatientDetails();
  }, [patient]);

  const loadPatientDetails = async () => {
    setLoading(true);
    try {
      const { collection, doc, getDoc, getDocs, query, where, orderBy } =
        await import("firebase/firestore");
      const { db } = await import("../../lib/firebase");

      // Get patient user data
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
      } else {
        // If user document doesn't exist, still set patient details from props
        setPatientDetails(patient);
      }

      // Build comprehensive list of patient identifiers to search with
      const patientIdentifiers = [
        patient.id,
        patient.email,
        patient.patientId,
        patient.uid, // Assuming patient might have uid in props
      ].filter(Boolean);

      // If user data was fetched, add its identifiers as well
      if (userSnap.exists()) {
        const userData = userSnap.data();
        patientIdentifiers.push(
          userData.email,
          userData.uid,
          userData.patientId,
        );
      }

      // Remove duplicates and ensure we have all possible identifiers
      const uniqueIdentifiers = [...new Set(patientIdentifiers.filter(id => id && id.trim()))];
      setUniqueIdentifiers(uniqueIdentifiers);


      const notesData = [];

      // Load notes ONLY from doctornoteshistory collection

      try {
        const doctorNotesHistoryRef = collection(db, "doctornoteshistory");

        // Search for all doctornoteshistory documents for this patient
        for (const identifier of uniqueIdentifiers) {
          try {

            // Try searching by patientId first
            let doctorNotesQuery = query(
              doctorNotesHistoryRef,
              where("patientId", "==", identifier),
            );
            let doctorNotesSnap = await getDocs(doctorNotesQuery);

            // If no results and identifier looks like email, also try patientEmail field
            if (doctorNotesSnap.size === 0 && identifier.includes('@')) {
              doctorNotesQuery = query(
                doctorNotesHistoryRef,
                where("patientEmail", "==", identifier),
              );
              doctorNotesSnap = await getDocs(doctorNotesQuery);
            }

            doctorNotesSnap.forEach((doc) => {
              const data = doc.data();
              const docId = doc.id; // Capture doc.id here

              // Process consultation notes
              if (
                data.consultationNotes &&
                Array.isArray(data.consultationNotes)
              ) {
                data.consultationNotes.forEach((note, index) => {
                  const noteId = `${docId}_consultation_${index}`;
                  notesData.push({
                    id: noteId,
                    title: note.title || "Consultation Note",
                    content: note.content || note.diagnosis || "",
                    type: "consultation",
                    diagnosis: note.diagnosis || "",
                    symptoms: note.symptoms || "",
                    vitalSigns: note.vitalSigns || "",
                    labResults: note.labResults || "",
                    doctorName: data.doctorName || "Doctor",
                    dateAdded:
                      note.createdAt ||
                      data.createdAt ||
                      data.dateAdded ||
                      new Date().toISOString(),
                    createdAt:
                      note.createdAt ||
                      data.createdAt ||
                      data.dateAdded ||
                      new Date().toISOString(),
                    date: note.date || new Date().toISOString().split("T")[0],
                    source: "health_record_consultation",
                  });
                });
              }

              // Process medication notes
              if (data.medications && Array.isArray(data.medications)) {
                data.medications.forEach((medication, index) => {
                  const noteId = `${docId}_medication_${index}`;
                  notesData.push({
                    id: noteId,
                    title: medication.title || "Medication Note",
                    content:
                      medication.content ||
                      `${medication.medicationName} - ${medication.dosage}`,
                    type: "medication",
                    medicationName: medication.medicationName || "",
                    dosage: medication.dosage || "",
                    frequency: medication.frequency || "",
                    duration: medication.duration || "",
                    instructions: medication.instructions || "",
                    doctorName: data.doctorName || "Doctor",
                    dateAdded:
                      medication.createdAt ||
                      data.createdAt ||
                      data.dateAdded ||
                      new Date().toISOString(),
                    createdAt:
                      medication.createdAt ||
                      data.createdAt ||
                      data.dateAdded ||
                      new Date().toISOString(),
                    date:
                      medication.date || new Date().toISOString().split("T")[0],
                    source: "health_record_medication",
                  });
                });
              }

              // Process follow-up notes
              if (data.followupNotes && Array.isArray(data.followupNotes)) {
                data.followupNotes.forEach((note, index) => {
                  const noteId = `${docId}_followup_${index}`;
                  notesData.push({
                    id: noteId,
                    title: note.title || "Follow-up Note",
                    content: note.content || "",
                    type: "followup",
                    followUpDate: note.followUpDate || "",
                    doctorName: data.doctorName || "Doctor",
                    dateAdded:
                      note.createdAt ||
                      data.createdAt ||
                      data.dateAdded ||
                      new Date().toISOString(),
                    createdAt:
                      note.createdAt ||
                      data.createdAt ||
                      data.dateAdded ||
                      new Date().toISOString(),
                    date: note.date || new Date().toISOString().split("T")[0],
                    source: "health_record_followup",
                  });
                });
              }

              // Process general notes
              if (data.generalNotes && Array.isArray(data.generalNotes)) {
                data.generalNotes.forEach((note, index) => {
                  const noteId = `${docId}_general_${index}`;
                  notesData.push({
                    id: noteId,
                    title: note.title || "General Note",
                    content: note.content || "",
                    type: "general",
                    doctorName: data.doctorName || "Doctor",
                    dateAdded:
                      note.createdAt ||
                      data.createdAt ||
                      data.dateAdded ||
                      new Date().toISOString(),
                    createdAt:
                      note.createdAt ||
                      data.createdAt ||
                      data.dateAdded ||
                      new Date().toISOString(),
                    date: note.date || new Date().toISOString().split("T")[0],
                    source: "health_record_general",
                  });
                });
              }
            });
          } catch (notesError) {
            console.error(`❌ Error loading doctornoteshistory for identifier ${identifier}:`, notesError);
          }
        }
      } catch (error) {
        console.error(
          "❌ Error loading notes from doctornoteshistory:",
          error,
        );

        // Fallback: Get all doctornoteshistory documents and filter client-side
        try {
          const doctorNotesHistoryRef = collection(db, "doctornoteshistory");
          const allNotesSnap = await getDocs(doctorNotesHistoryRef);

          allNotesSnap.forEach((doc) => {
            const data = doc.data();
            const docId = doc.id; // Capture doc.id here
            // Check if this document belongs to our patient
            const docPatientId = data.patientId || data.patientEmail;
            if (uniqueIdentifiers.includes(docPatientId)) {

              // Process the document same as above
              // Process consultation notes
              if (data.consultationNotes && Array.isArray(data.consultationNotes)) {
                data.consultationNotes.forEach((note, index) => {
                  const noteId = `${docId}_consultation_${index}`;
                  notesData.push({
                    id: noteId,
                    title: note.title || "Consultation Note",
                    content: note.content || note.diagnosis || "",
                    type: "consultation",
                    diagnosis: note.diagnosis || "",
                    symptoms: note.symptoms || "",
                    vitalSigns: note.vitalSigns || "",
                    labResults: note.labResults || "",
                    doctorName: data.doctorName || "Doctor",
                    dateAdded: note.createdAt || data.createdAt || data.dateAdded || new Date().toISOString(),
                    createdAt: note.createdAt || data.createdAt || data.dateAdded || new Date().toISOString(),
                    date: note.date || new Date().toISOString().split("T")[0],
                    source: "health_record_consultation",
                  });
                });
              }

              // Process medication notes
              if (data.medications && Array.isArray(data.medications)) {
                data.medications.forEach((medication, index) => {
                  const noteId = `${docId}_medication_${index}`;
                  notesData.push({
                    id: noteId,
                    title: medication.title || "Medication Note",
                    content: medication.content || `${medication.medicationName} - ${medication.dosage}`,
                    type: "medication",
                    medicationName: medication.medicationName || "",
                    dosage: medication.dosage || "",
                    frequency: medication.frequency || "",
                    duration: medication.duration || "",
                    instructions: medication.instructions || "",
                    doctorName: data.doctorName || "Doctor",
                    dateAdded: medication.createdAt || data.createdAt || data.dateAdded || new Date().toISOString(),
                    createdAt: medication.createdAt || data.createdAt || data.dateAdded || new Date().toISOString(),
                    date: medication.date || new Date().toISOString().split("T")[0],
                    source: "health_record_medication",
                  });
                });
              }

              // Process follow-up notes
              if (data.followupNotes && Array.isArray(data.followupNotes)) {
                data.followupNotes.forEach((note, index) => {
                  const noteId = `${docId}_followup_${index}`;
                  notesData.push({
                    id: noteId,
                    title: note.title || "Follow-up Note",
                    content: note.content || "",
                    type: "followup",
                    followUpDate: note.followUpDate || "",
                    doctorName: data.doctorName || "Doctor",
                    dateAdded: note.createdAt || data.createdAt || data.dateAdded || new Date().toISOString(),
                    createdAt: note.createdAt || data.createdAt || data.dateAdded || new Date().toISOString(),
                    date: note.date || new Date().toISOString().split("T")[0],
                    source: "health_record_followup",
                  });
                });
              }

              // Process general notes
              if (data.generalNotes && Array.isArray(data.generalNotes)) {
                data.generalNotes.forEach((note, index) => {
                  const noteId = `${docId}_general_${index}`;
                  notesData.push({
                    id: noteId,
                    title: note.title || "General Note",
                    content: note.content || "",
                    type: "general",
                    doctorName: data.doctorName || "Doctor",
                    dateAdded: note.createdAt || data.createdAt || data.dateAdded || new Date().toISOString(),
                    createdAt: note.createdAt || data.createdAt || data.dateAdded || new Date().toISOString(),
                    date: note.date || new Date().toISOString().split("T")[0],
                    source: "health_record_general",
                  });
                });
              }
            }
          });

        } catch (fallbackError) {
          console.error("❌ Fallback search also failed:", fallbackError);
        }
      }

      // Sort all notes by date (most recent first)
      notesData.sort((a, b) => {
        const dateA = new Date(a.dateAdded || a.createdAt);
        const dateB = new Date(b.dateAdded || b.createdAt);
        return dateB - dateA;
      });


      // Load medical history, prescriptions, and lab results from respective collections
      try {
        const medicalHistoryData = [];
        const prescriptionsData = [];
        const labResultsData = [];

        // Load from medicalHistory collection
        const medicalHistoryRef = collection(db, "medicalHistory");
        for (const identifier of uniqueIdentifiers) {
          try {
            let medicalQuery = query(medicalHistoryRef, where("patientId", "==", identifier));
            let medicalSnap = await getDocs(medicalQuery);
            
            if (medicalSnap.size === 0 && identifier.includes('@')) {
              medicalQuery = query(medicalHistoryRef, where("patientEmail", "==", identifier));
              medicalSnap = await getDocs(medicalQuery);
            }
            
            medicalSnap.forEach((doc) => {
              const data = doc.data();
              medicalHistoryData.push({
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
              });
            });
          } catch (error) {
            console.error(`❌ Error loading medical history for ${identifier}:`, error);
          }
        }

        // Load from prescriptions collection
        const prescriptionsRef = collection(db, "prescriptions");
        for (const identifier of uniqueIdentifiers) {
          try {
            let prescriptionQuery = query(prescriptionsRef, where("patientId", "==", identifier));
            let prescriptionSnap = await getDocs(prescriptionQuery);
            
            if (prescriptionSnap.size === 0 && identifier.includes('@')) {
              prescriptionQuery = query(prescriptionsRef, where("patientEmail", "==", identifier));
              prescriptionSnap = await getDocs(prescriptionQuery);
            }
            
            prescriptionSnap.forEach((doc) => {
              const data = doc.data();
              prescriptionsData.push({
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
              });
            });
          } catch (error) {
            console.error(`❌ Error loading prescriptions for ${identifier}:`, error);
          }
        }

        // Load from labResults collection
        const labResultsRef = collection(db, "labResults");
        for (const identifier of uniqueIdentifiers) {
          try {
            let labQuery = query(labResultsRef, where("patientId", "==", identifier));
            let labSnap = await getDocs(labQuery);
            
            if (labSnap.size === 0 && identifier.includes('@')) {
              labQuery = query(labResultsRef, where("patientEmail", "==", identifier));
              labSnap = await getDocs(labQuery);
            }
            
            labSnap.forEach((doc) => {
              const data = doc.data();
              labResultsData.push({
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
              });
            });
          } catch (error) {
            console.error(`❌ Error loading lab results for ${identifier}:`, error);
          }
        }

        // Also try loading from medicalHistory collection with type filters (fallback)
        for (const identifier of uniqueIdentifiers) {
          try {
            const medicalHistoryRef = collection(db, "medicalHistory");
            
            // Search by patientId first
            let medicalRecordsQuery = query(
              medicalHistoryRef,
              where("patientId", "==", identifier),
            );
            let medicalRecordsSnap = await getDocs(medicalRecordsQuery);

            // If no results and identifier looks like email, also try patientEmail field
            if (medicalRecordsSnap.size === 0 && identifier.includes('@')) {
              medicalRecordsQuery = query(
                medicalHistoryRef,
                where("patientEmail", "==", identifier),
              );
              medicalRecordsSnap = await getDocs(medicalRecordsQuery);
            }

            medicalRecordsSnap.forEach((doc) => {
              const data = doc.data();
              
              // Check if this record is already added to avoid duplicates
              const recordExists = (arr, id) => arr.some(item => item.id === id);

              if (data.type === "medical-history" && !recordExists(medicalHistoryData, doc.id)) {
                medicalHistoryData.push({
                  id: doc.id,
                  condition: data.condition || data.title || "Medical Condition",
                  description: data.description || "",
                  dateAdded: data.dateAdded || data.uploadDate || data.createdAt || new Date().toISOString(),
                  dateOfRecord: data.dateOfRecord || data.dateAdded,
                  status: data.status || "active",
                  title: data.title || data.condition,
                  type: data.type,
                  fileUrl: data.fileUrl || "",
                  fileName: data.fileName || "",
                  fileType: data.fileType || "",
                });
              } else if ((data.type === "prescriptions" || data.type === "prescription") && !recordExists(prescriptionsData, doc.id)) {
                prescriptionsData.push({
                  id: doc.id,
                  medicationName: data.medication || data.medicationName || data.title || "Medication",
                  dosage: data.dosage || "",
                  frequency: data.frequency || "",
                  duration: data.duration || "",
                  instructions: data.instructions || data.description || "",
                  description: data.description || "",
                  doctorName: data.doctorName || "Doctor",
                  prescribedDate: data.prescribedDate || data.dateOfRecord || data.dateAdded,
                  dateAdded: data.dateAdded || data.createdAt || new Date().toISOString(),
                  status: data.status || "active",
                  title: data.title || data.medication || data.medicationName,
                  type: data.type,
                  fileUrl: data.fileUrl || "",
                  fileName: data.fileName || "",
                  fileType: data.fileType || "",
                });
              } else if ((data.type === "lab-results" || data.type === "lab-result" || data.type === "labResult") && !recordExists(labResultsData, doc.id)) {
                labResultsData.push({
                  id: doc.id,
                  testName: data.testName || data.title || "Lab Test",
                  result: data.result || data.testResult || "",
                  normalRange: data.normalRange || "",
                  unit: data.unit || "",
                  description: data.description || data.notes || "",
                  testDate: data.testDate || data.dateOfRecord || data.dateAdded,
                  dateAdded: data.dateAdded || data.createdAt || new Date().toISOString(),
                  status: data.status || "active",
                  title: data.title || data.testName,
                  type: data.type,
                  fileUrl: data.fileUrl || "",
                  fileName: data.fileName || "",
                  fileType: data.fileType || "",
                });
              }
            });
          } catch (historyError) {
            console.error(`❌ Error loading fallback medical records for ${identifier}:`, historyError);
          }
        }

        // Sort all arrays by date (most recent first)
        medicalHistoryData.sort((a, b) => {
          const dateA = new Date(a.dateAdded);
          const dateB = new Date(b.dateAdded);
          return dateB - dateA;
        });

        prescriptionsData.sort((a, b) => {
          const dateA = new Date(a.dateAdded);
          const dateB = new Date(b.dateAdded);
          return dateB - dateA;
        });

        labResultsData.sort((a, b) => {
          const dateA = new Date(a.dateAdded);
          const dateB = new Date(b.dateAdded);
          return dateB - dateA;
        });

        // Sort notes again after adding doctor notes history
        notesData.sort((a, b) => {
          const dateA = new Date(a.dateAdded || a.createdAt);
          const dateB = new Date(b.dateAdded || b.createdAt);
          return dateB - dateA;
        });

        setPatientNotes(notesData);
        setMedicalHistory(medicalHistoryData);
        
        // Update patient details with new prescription and lab data
        setPatientDetails(previous => ({
          ...previous,
          prescriptions: prescriptionsData,
          labResults: labResultsData,
        }));

        
        
        // Additional debug logging for UI display
      } catch (medicalHistoryError) {
        console.error("❌ Error loading medical records:", medicalHistoryError);
        setMedicalHistory([]);
      }
    } catch (error) {
      console.error("❌ Error loading patient details:", error);
      console.error("❌ Error stack:", error.stack);
      console.error("❌ Error message:", error.message);
    } finally {
      setLoading(false);
    }
  };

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
              Patient Health Record Details
            </h2>
          </div>
        </div>
      </div>

      {/* Loading State */}
      {loading && (
        <div
          style={{
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            minHeight: "200px",
            marginBottom: "20px",
          }}
        >
          <div
            style={{
              width: "40px",
              height: "40px",
              border: "3px solid #f3f3f3",
              borderTop: "3px solid #8C181B",
              borderRadius: "50%",
              animation: "spin 1s linear infinite",
            }}
          ></div>
          <span style={{ marginLeft: "15px", color: "#666" }}>
            Loading patient details...
          </span>
        </div>
      )}

      {/* Add CSS for loading animation */}
      <style jsx>{`
        @keyframes spin {
          0% {
            transform: rotate(0deg);
          }
          100% {
            transform: rotate(360deg);
          }
        }
      `}</style>

      {/* Main Health Record Content */}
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
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "15px",
                marginBottom: "20px",
              }}
            >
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
                  alt={patient.name}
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
                  {patientDetails.name}
                </h3>
                <p
                  style={{
                    fontSize: "14px",
                    color: "#666",
                    margin: "0 0 3px 0",
                    ...styles.subheading,
                  }}
                >
                  Age: {patientDetails.age}
                </p>
                <p
                  style={{
                    fontSize: "14px",
                    color: "#666",
                    margin: 0,
                    ...styles.subheading,
                  }}
                >
                  {patientDetails.gender}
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
                  Patient ID:
                </span>
                <span
                  style={{
                    fontSize: "14px",
                    color: "#666",
                    marginLeft: "8px",
                    ...styles.subheading,
                  }}
                >
                  {patientDetails.patientId
                    ? patientDetails.patientId.slice(-8)
                    : "N/A"}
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
                  {patientDetails.phoneNumber || patientDetails.phone}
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
                  Email:
                </span>
                <span
                  style={{
                    fontSize: "14px",
                    color: "#666",
                    marginLeft: "8px",
                    ...styles.subheading,
                  }}
                >
                  {patientDetails.email}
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
                  Blood Type:
                </span>
                <span
                  style={{
                    fontSize: "14px",
                    color: "#8C181B",
                    marginLeft: "8px",
                    fontWeight: "600",
                    ...styles.subheading,
                  }}
                >
                  {patientDetails.bloodType}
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
                  {Array.isArray(patientDetails.allergies)
                    ? patientDetails.allergies.join(", ")
                    : patientDetails.allergies}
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

            <div
              style={{
                marginBottom: "15px",
                fontSize: "12px",
                color: "#999",
                backgroundColor: "#f8f9fa",
                padding: "10px",
                borderRadius: "5px",
              }}
            >
              <div>
                <strong>📊 Notes Summary (Doctor Notes History):</strong>
              </div>
              <div>
                • Total Health Records:{" "}
                <strong>{medicalHistory ? medicalHistory.length : 0}</strong>
              </div>
              <div>
                • Patient: {patientDetails.name} ({patientDetails.email})
              </div>
              {patientNotes && patientNotes.length > 0 && (
                <>
                  <div>
                    • Total Notes Found: <strong>{patientNotes.length}</strong>
                  </div>
                  <div>
                    • Note Types:{" "}
                    {[...new Set(patientNotes.map((n) => n.type))].join(", ")}
                  </div>
                  <div>
                    • Consultation Notes:{" "}
                    <strong>
                      {
                        patientNotes.filter((n) => n.type === "consultation")
                          .length
                      }
                    </strong>
                  </div>
                  <div>
                    • Medication Notes:{" "}
                    <strong>
                      {
                        patientNotes.filter((n) => n.type === "medication")
                          .length
                      }
                    </strong>
                  </div>
                  <div>
                    • Follow-up Notes:{" "}
                    <strong>
                      {patientNotes.filter((n) => n.type === "followup").length}
                    </strong>
                  </div>
                  <div>
                    • General Notes:{" "}
                    <strong>
                      {patientNotes.filter((n) => n.type === "general").length}
                    </strong>
                  </div>
                </>
              )}
            </div>

            {/* Display Notes from Patient Notes Array */}
            {patientNotes && patientNotes.length > 0 ? (
              <div>
                <div
                  style={{
                    fontSize: "13px",
                    fontWeight: "600",
                    color: "#8C181B",
                    marginBottom: "15px",
                    textTransform: "uppercase",
                    borderBottom: "1px solid #e9ecef",
                    paddingBottom: "5px",
                  }}
                >
                  🏥 Doctor Notes ({patientNotes.length})
                </div>

                {/* Group notes by source document */}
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
                      <div
                        key={sourceId}
                        style={{
                          backgroundColor: "#fff",
                          border: "2px solid #8C181B",
                          borderRadius: "12px",
                          padding: "15px",
                          marginBottom: "15px",
                        }}
                      >
                        {/* Record Header */}
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            marginBottom: "12px",
                            paddingBottom: "8px",
                            borderBottom: "1px solid #e9ecef",
                          }}
                        >
                          <div>
                            <div
                              style={{
                                fontSize: "16px",
                                fontWeight: "600",
                                color: "#333",
                              }}
                            >
                              📋 Doctor's Notes & Consultation Record
                            </div>
                            <div
                              style={{
                                fontSize: "12px",
                                color: "#666",
                                marginTop: "2px",
                              }}
                            >
                              👨‍⚕️ {latestNote.doctorName} • 📅{" "}
                              {formatDate(latestNote.dateAdded)}
                            </div>
                          </div>
                          <div
                            style={{
                              fontSize: "11px",
                              backgroundColor: "#8C181B",
                              color: "white",
                              padding: "4px 8px",
                              borderRadius: "12px",
                              fontWeight: "600",
                            }}
                          >
                            DOCTOR NOTES
                          </div>
                        </div>

                        {/* Notes Summary */}
                        <div
                          style={{
                            fontSize: "12px",
                            color: "#666",
                            backgroundColor: "#f8f9fa",
                            padding: "8px",
                            borderRadius: "6px",
                            marginBottom: "10px",
                          }}
                        >
                          <strong>Total Notes:</strong> {notes.length} •
                          <strong> Consultations:</strong> {consultationNotes.length} •
                          <strong> Medications:</strong> {medicationNotes.length} •
                          <strong> Follow-ups:</strong> {followupNotes.length} •
                          <strong> General:</strong> {generalNotes.length}
                        </div>

                        {/* Consultation Notes */}
                        {consultationNotes.length > 0 && (
                          <div style={{ marginBottom: "12px" }}>
                            <div
                              style={{
                                fontSize: "12px",
                                fontWeight: "600",
                                color: "#007bff",
                                marginBottom: "6px",
                              }}
                            >
                              🩺 Consultation Notes ({consultationNotes.length})
                            </div>
                            {consultationNotes.slice(0, 3).map((note, noteIndex) => (
                              <div
                                key={note.id}
                                style={{
                                  backgroundColor: "#e3f2fd",
                                  padding: "8px",
                                  borderRadius: "6px",
                                  marginBottom: "6px",
                                  borderLeft: "3px solid #007bff",
                                }}
                              >
                                <div
                                  style={{
                                    fontSize: "13px",
                                    fontWeight: "600",
                                    color: "#333",
                                  }}
                                >
                                  {note.title || "Consultation Note"}
                                </div>
                                {note.diagnosis && (
                                  <div
                                    style={{
                                      fontSize: "12px",
                                      color: "#666",
                                      marginTop: "3px",
                                    }}
                                  >
                                    <strong>🔍 Diagnosis:</strong> {note.diagnosis}
                                  </div>
                                )}
                                {note.symptoms && (
                                  <div
                                    style={{
                                      fontSize: "12px",
                                      color: "#666",
                                      marginTop: "3px",
                                    }}
                                  >
                                    <strong>🤒 Symptoms:</strong> {note.symptoms}
                                  </div>
                                )}
                                {note.vitalSigns && (
                                  <div
                                    style={{
                                      fontSize: "12px",
                                      color: "#666",
                                      marginTop: "3px",
                                    }}
                                  >
                                    <strong>💓 Vitals:</strong> {note.vitalSigns}
                                  </div>
                                )}
                                {note.content && (
                                  <div
                                    style={{
                                      fontSize: "12px",
                                      color: "#666",
                                      marginTop: "3px",
                                    }}
                                  >
                                    <strong>📄 Details:</strong>{" "}
                                    {note.content.length > 100
                                      ? `${note.content.substring(0, 100)}...`
                                      : note.content}
                                  </div>
                                )}
                                <div
                                  style={{
                                    fontSize: "11px",
                                    color: "#999",
                                    marginTop: "3px",
                                  }}
                                >
                                  📅 {formatDate(note.dateAdded)}
                                </div>
                              </div>
                            ))}
                            {consultationNotes.length > 3 && (
                              <div
                                style={{
                                  fontSize: "11px",
                                  color: "#666",
                                  fontStyle: "italic",
                                }}
                              >
                                + {consultationNotes.length - 3} more consultation notes
                              </div>
                            )}
                          </div>
                        )}

                        {/* Medication Notes */}
                        {medicationNotes.length > 0 && (
                          <div style={{ marginBottom: "12px" }}>
                            <div
                              style={{
                                fontSize: "12px",
                                fontWeight: "600",
                                color: "#28a745",
                                marginBottom: "6px",
                              }}
                            >
                              💊 Medications ({medicationNotes.length})
                            </div>
                            {medicationNotes.slice(0, 3).map((medication, medIndex) => (
                              <div
                                key={medication.id}
                                style={{
                                  backgroundColor: "#e8f5e8",
                                  padding: "8px",
                                  borderRadius: "6px",
                                  marginBottom: "6px",
                                  borderLeft: "3px solid #28a745",
                                }}
                              >
                                <div
                                  style={{
                                    fontSize: "13px",
                                    fontWeight: "600",
                                    color: "#333",
                                  }}
                                >
                                  💊 {medication.medicationName || medication.title || "Medication"}
                                </div>
                                {medication.dosage && (
                                  <div
                                    style={{
                                      fontSize: "12px",
                                      color: "#666",
                                      marginTop: "3px",
                                    }}
                                  >
                                    <strong>📏 Dosage:</strong> {medication.dosage}
                                  </div>
                                )}
                                {medication.frequency && (
                                  <div
                                    style={{
                                      fontSize: "12px",
                                      color: "#666",
                                      marginTop: "3px",
                                    }}
                                  >
                                    <strong>⏰ Frequency:</strong> {medication.frequency}
                                  </div>
                                )}
                                {medication.duration && (
                                  <div
                                    style={{
                                      fontSize: "12px",
                                      color: "#666",
                                      marginTop: "3px",
                                    }}
                                  >
                                    <strong>⏱️ Duration:</strong> {medication.duration}
                                  </div>
                                )}
                                {medication.instructions && (
                                  <div
                                    style={{
                                      fontSize: "12px",
                                      color: "#666",
                                      marginTop: "3px",
                                    }}
                                  >
                                    <strong>📝 Instructions:</strong> {medication.instructions}
                                  </div>
                                )}
                                <div
                                  style={{
                                    fontSize: "11px",
                                    color: "#999",
                                    marginTop: "3px",
                                  }}
                                >
                                  📅 {formatDate(medication.dateAdded)}
                                </div>
                              </div>
                            ))}
                            {medicationNotes.length > 3 && (
                              <div
                                style={{
                                  fontSize: "11px",
                                  color: "#666",
                                  fontStyle: "italic",
                                }}
                              >
                                + {medicationNotes.length - 3} more medications
                              </div>
                            )}
                          </div>
                        )}

                        {/* Follow-up Notes */}
                        {followupNotes.length > 0 && (
                          <div style={{ marginBottom: "12px" }}>
                            <div
                              style={{
                                fontSize: "12px",
                                fontWeight: "600",
                                color: "#ffc107",
                                marginBottom: "6px",
                              }}
                            >
                              📅 Follow-up Notes ({followupNotes.length})
                            </div>
                            {followupNotes.slice(0, 3).map((followup, followIndex) => (
                              <div
                                key={followup.id}
                                style={{
                                  backgroundColor: "#fff8e1",
                                  padding: "8px",
                                  borderRadius: "6px",
                                  marginBottom: "6px",
                                  borderLeft: "3px solid #ffc107",
                                }}
                              >
                                <div
                                  style={{
                                    fontSize: "13px",
                                    fontWeight: "600",
                                    color: "#333",
                                  }}
                                >
                                  {followup.title || "Follow-up Note"}
                                </div>
                                {followup.followUpDate && (
                                  <div
                                    style={{
                                      fontSize: "12px",
                                      color: "#666",
                                      marginTop: "3px",
                                    }}
                                  >
                                    <strong>📅 Follow-up Date:</strong>{" "}
                                    {formatDate(followup.followUpDate)}
                                  </div>
                                )}
                                {followup.content && (
                                  <div
                                    style={{
                                      fontSize: "12px",
                                      color: "#666",
                                      marginTop: "3px",
                                    }}
                                  >
                                    <strong>📄 Details:</strong>{" "}
                                    {followup.content.length > 100
                                      ? `${followup.content.substring(0, 100)}...`
                                      : followup.content}
                                  </div>
                                )}
                                <div
                                  style={{
                                    fontSize: "11px",
                                    color: "#999",
                                    marginTop: "3px",
                                  }}
                                >
                                  📅 {formatDate(followup.dateAdded)}
                                </div>
                              </div>
                            ))}
                            {followupNotes.length > 3 && (
                              <div
                                style={{
                                  fontSize: "11px",
                                  color: "#666",
                                  fontStyle: "italic",
                                }}
                              >
                                + {followupNotes.length - 3} more follow-up notes
                              </div>
                            )}
                          </div>
                        )}

                        {/* General Notes */}
                        {generalNotes.length > 0 && (
                          <div style={{ marginBottom: "12px" }}>
                            <div
                              style={{
                                fontSize: "12px",
                                fontWeight: "600",
                                color: "#6c757d",
                                marginBottom: "6px",
                              }}
                            >
                              📋 General Notes ({generalNotes.length})
                            </div>
                            {generalNotes.slice(0, 3).map((general, generalIndex) => (
                              <div
                                key={general.id}
                                style={{
                                  backgroundColor: "#f8f9fa",
                                  padding: "8px",
                                  borderRadius: "6px",
                                  marginBottom: "6px",
                                  borderLeft: "3px solid #6c757d",
                                }}
                              >
                                <div
                                  style={{
                                    fontSize: "13px",
                                    fontWeight: "600",
                                    color: "#333",
                                  }}
                                >
                                  {general.title || "General Note"}
                                </div>
                                {general.content && (
                                  <div
                                    style={{
                                      fontSize: "12px",
                                      color: "#666",
                                      marginTop: "3px",
                                    }}
                                  >
                                    <strong>📄 Details:</strong>{" "}
                                    {general.content.length > 100
                                      ? `${general.content.substring(0, 100)}...`
                                      : general.content}
                                  </div>
                                )}
                                <div
                                  style={{
                                    fontSize: "11px",
                                    color: "#999",
                                    marginTop: "3px",
                                  }}
                                >
                                  📅 {formatDate(general.dateAdded)}
                                </div>
                              </div>
                            ))}
                            {generalNotes.length > 3 && (
                              <div
                                style={{
                                  fontSize: "11px",
                                  color: "#666",
                                  fontStyle: "italic",
                                }}
                              >
                                + {generalNotes.length - 3} more general notes
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}

                {/* Show more records indicator */}
                {Object.keys(
                  patientNotes.reduce((grouped, note) => {
                    const sourceId = note.id.split('_')[0];
                    if (!grouped[sourceId]) {
                      grouped[sourceId] = [];
                    }
                    grouped[sourceId].push(note);
                    return grouped;
                  }, {})
                ).length > 5 && (
                  <div
                    style={{
                      fontSize: "14px",
                      color: "#8C181B",
                      textAlign: "center",
                      fontWeight: "600",
                      backgroundColor: "#f0c2c7",
                      padding: "10px",
                      borderRadius: "8px",
                      marginTop: "15px",
                    }}
                  >
                    📚 {Object.keys(
                      patientNotes.reduce((grouped, note) => {
                        const sourceId = note.id.split('_')[0];
                        if (!grouped[sourceId]) {
                          grouped[sourceId] = [];
                        }
                        grouped[sourceId].push(note);
                        return grouped;
                      }, {})
                    ).length - 5} more doctor notes records available
                  </div>
                )}
              </div>
            ) : (
              <div style={{ textAlign: "center", padding: "20px" }}>
                <div style={{ fontSize: "48px", marginBottom: "15px" }}>📋</div>
                <div
                  style={{
                    fontSize: "16px",
                    color: "#666",
                    marginBottom: "8px",
                    ...styles.subheading,
                  }}
                >
                  No Doctor Notes History Found
                </div>
                <div
                  style={{
                    fontSize: "14px",
                    color: "#999",
                    ...styles.subheading,
                  }}
                >
                  No doctor notes history records have been created for this
                  patient yet.
                </div>
                <div
                  style={{
                    fontSize: "13px",
                    color: "#999",
                    marginTop: "5px",
                    ...styles.subheading,
                  }}
                >
                  Records will appear here once medical history is documented.
                </div>
              </div>
            )}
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
            {patient.appointments && patient.appointments.length > 1 ? (
              patient.appointments
                .sort(
                  (a, b) =>
                    new Date(b.appointmentDate) - new Date(a.appointmentDate),
                )
                .slice(1, 4) // Skip latest (current) and show next 3
                .map((appointment, index) => (
                  <div
                    key={index}
                    style={{ marginBottom: index < 2 ? "15px" : "0" }}
                  >
                    <div
                      style={{
                        fontSize: "14px",
                        fontWeight: "600",
                        color: "#333",
                        marginBottom: "3px",
                        ...styles.bold,
                      }}
                    >
                      {formatFullDate(appointment.appointmentDate)} -{" "}
                      {appointment.reason || "General Consultation"}
                    </div>
                    <div
                      style={{
                        fontSize: "12px",
                        color: "#666",
                        ...styles.subheading,
                      }}
                    >
                      Status: {appointment.status || "Completed"} | Time:{" "}
                      {appointment.timeSlot || "N/A"}
                    </div>
                  </div>
                ))
            ) : (
              <div
                style={{
                  fontSize: "14px",
                  color: "#666",
                  ...styles.subheading,
                }}
              >
                No previous visits found
              </div>
            )}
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
            
            {/* Medical Conditions Section */}
            {medicalHistory && medicalHistory.length > 0 ? (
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
                  🩺 Medical Conditions ({medicalHistory.length})
                </h6>
                {medicalHistory.map((record, index) => (
                  <div
                    key={record.id}
                    style={{
                      backgroundColor: "#f8f9fa",
                      border: "1px solid #e9ecef",
                      borderRadius: "8px",
                      padding: "12px",
                      marginBottom: "10px",
                    }}
                  >
                    <div
                      style={{
                        fontSize: "15px",
                        fontWeight: "600",
                        color: "#333",
                        marginBottom: "5px",
                        ...styles.bold,
                      }}
                    >
                      {record.condition || record.title}
                    </div>
                    {record.description && (
                      <div
                        style={{
                          fontSize: "13px",
                          color: "#666",
                          marginBottom: "5px",
                          ...styles.subheading,
                        }}
                      >
                        {record.description}
                      </div>
                    )}
                    
                    {/* File attachment for medical history */}
                    {record.fileUrl && renderFileAttachment(record.fileUrl, record.fileName, record.fileType)}
                    
                    <div
                      style={{
                        fontSize: "12px",
                        color: "#8C181B",
                        fontWeight: "500",
                        marginTop: record.fileUrl ? "8px" : "0px",
                        ...styles.subheading,
                      }}
                    >
                      📅 {formatDate(record.dateAdded)} • Status: {record.status || "Active"}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div
                style={{
                  fontSize: "14px",
                  color: "#666",
                  marginBottom: "20px",
                  textAlign: "center",
                  padding: "15px",
                  backgroundColor: "#f8f9fa",
                  borderRadius: "8px",
                  ...styles.subheading,
                }}
              >
                🩺 No medical conditions recorded
              </div>
            )}

            {/* Prescriptions Section */}
            {patientDetails.prescriptions && patientDetails.prescriptions.length > 0 ? (
              <div style={{ marginBottom: "20px" }}>
                <h6
                  style={{
                    fontSize: "14px",
                    fontWeight: "600",
                    color: "#28a745",
                    marginBottom: "8px",
                    ...styles.bold,
                  }}
                >
                  💊 Prescriptions ({patientDetails.prescriptions.length})
                </h6>
                {patientDetails.prescriptions.map((prescription, index) => (
                  <div
                    key={prescription.id}
                    style={{
                      backgroundColor: "#e8f5e8",
                      border: "1px solid #28a745",
                      borderRadius: "8px",
                      padding: "12px",
                      marginBottom: "10px",
                    }}
                  >
                    <div
                      style={{
                        fontSize: "15px",
                        fontWeight: "600",
                        color: "#333",
                        marginBottom: "5px",
                        ...styles.bold,
                      }}
                    >
                      💊 {prescription.medicationName || prescription.title}
                    </div>
                    {prescription.dosage && (
                      <div
                        style={{
                          fontSize: "13px",
                          color: "#666",
                          marginBottom: "3px",
                          ...styles.subheading,
                        }}
                      >
                        <strong>📏 Dosage:</strong> {prescription.dosage}
                      </div>
                    )}
                    {prescription.frequency && (
                      <div
                        style={{
                          fontSize: "13px",
                          color: "#666",
                          marginBottom: "3px",
                          ...styles.subheading,
                        }}
                      >
                        <strong>⏰ Frequency:</strong> {prescription.frequency}
                      </div>
                    )}
                    {prescription.duration && (
                      <div
                        style={{
                          fontSize: "13px",
                          color: "#666",
                          marginBottom: "3px",
                          ...styles.subheading,
                        }}
                      >
                        <strong>⏱️ Duration:</strong> {prescription.duration}
                      </div>
                    )}
                    {prescription.instructions && (
                      <div
                        style={{
                          fontSize: "13px",
                          color: "#666",
                          marginBottom: "5px",
                          ...styles.subheading,
                        }}
                      >
                        <strong>📄 Instructions:</strong> {prescription.instructions}
                      </div>
                    )}
                    {prescription.description && prescription.description !== prescription.instructions && (
                      <div
                        style={{
                          fontSize: "13px",
                          color: "#666",
                          marginBottom: "5px",
                          ...styles.subheading,
                        }}
                      >
                        <strong>📋 Description:</strong> {prescription.description}
                      </div>
                    )}
                    
                    {/* File attachment for prescription */}
                    {prescription.fileUrl && renderFileAttachment(prescription.fileUrl, prescription.fileName, prescription.fileType)}
                    
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginTop: "8px",
                      }}
                    >
                      <div
                        style={{
                          fontSize: "12px",
                          color: "#28a745",
                          fontWeight: "500",
                          ...styles.subheading,
                        }}
                      >
                        👨‍⚕️ {prescription.doctorName || "Doctor"} • 📅 {formatDate(prescription.prescribedDate || prescription.dateAdded)}
                      </div>
                      <div
                        style={{
                          fontSize: "11px",
                          backgroundColor: prescription.status === "active" ? "#28a745" : "#6c757d",
                          color: "white",
                          padding: "3px 8px",
                          borderRadius: "12px",
                          fontWeight: "600",
                        }}
                      >
                        {prescription.status || "Active"}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div
                style={{
                  fontSize: "14px",
                  color: "#666",
                  marginBottom: "20px",
                  textAlign: "center",
                  padding: "15px",
                  backgroundColor: "#f8f9fa",
                  borderRadius: "8px",
                  ...styles.subheading,
                }}
              >
                💊 No prescriptions recorded
              </div>
            )}

            {/* Lab Results Section */}
            {patientDetails.labResults && patientDetails.labResults.length > 0 ? (
              <div style={{ marginBottom: "10px" }}>
                <h6
                  style={{
                    fontSize: "14px",
                    fontWeight: "600",
                    color: "#007bff",
                    marginBottom: "8px",
                    ...styles.bold,
                  }}
                >
                  🧪 Lab Results ({patientDetails.labResults.length})
                </h6>
                {patientDetails.labResults.map((result, index) => (
                  <div
                    key={result.id}
                    style={{
                      backgroundColor: "#e3f2fd",
                      border: "1px solid #007bff",
                      borderRadius: "8px",
                      padding: "12px",
                      marginBottom: "10px",
                    }}
                  >
                    <div
                      style={{
                        fontSize: "15px",
                        fontWeight: "600",
                        color: "#333",
                        marginBottom: "5px",
                        ...styles.bold,
                      }}
                    >
                      🔬 {result.testName || result.title}
                    </div>
                    {result.result && (
                      <div
                        style={{
                          fontSize: "13px",
                          color: "#666",
                          marginBottom: "3px",
                          ...styles.subheading,
                        }}
                      >
                        <strong>📊 Result:</strong> {result.result}
                        {result.unit && ` ${result.unit}`}
                      </div>
                    )}
                    {result.normalRange && (
                      <div
                        style={{
                          fontSize: "13px",
                          color: "#666",
                          marginBottom: "3px",
                          ...styles.subheading,
                        }}
                      >
                        <strong>📏 Normal Range:</strong> {result.normalRange}
                      </div>
                    )}
                    {result.description && (
                      <div
                        style={{
                          fontSize: "13px",
                          color: "#666",
                          marginBottom: "5px",
                          ...styles.subheading,
                        }}
                      >
                        <strong>📄 Notes:</strong> {result.description}
                      </div>
                    )}
                    
                    {/* File attachment for lab result */}
                    {result.fileUrl && renderFileAttachment(result.fileUrl, result.fileName, result.fileType)}
                    
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginTop: "8px",
                      }}
                    >
                      <div
                        style={{
                          fontSize: "12px",
                          color: "#007bff",
                          fontWeight: "500",
                          ...styles.subheading,
                        }}
                      >
                        📅 Test Date: {formatDate(result.testDate || result.dateAdded)}
                      </div>
                      <div
                        style={{
                          fontSize: "11px",
                          backgroundColor: result.status === "active" ? "#28a745" : "#6c757d",
                          color: "white",
                          padding: "3px 8px",
                          borderRadius: "12px",
                          fontWeight: "600",
                        }}
                      >
                        {result.status || "Active"}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div
                style={{
                  fontSize: "14px",
                  color: "#666",
                  textAlign: "center",
                  padding: "15px",
                  backgroundColor: "#f8f9fa",
                  borderRadius: "8px",
                  ...styles.subheading,
                }}
              >
                🧪 No lab results recorded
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
              borderRadius: "12px",
              padding: "20px",
              maxWidth: "90vw",
              maxHeight: "90vh",
              overflow: "auto",
              position: "relative",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Close button */}
            <button
              onClick={handleCloseFileModal}
              style={{
                position: "absolute",
                top: "10px",
                right: "10px",
                background: "none",
                border: "none",
                fontSize: "24px",
                cursor: "pointer",
                color: "#666",
                padding: "5px",
                borderRadius: "50%",
                width: "40px",
                height: "40px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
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

            {/* File content */}
            <div style={{ textAlign: "center" }}>
              <h4 style={{ marginBottom: "15px", color: "#333" }}>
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
                    borderRadius: "8px",
                  }}
                  onError={(e) => {
                    e.target.style.display = "none";
                    e.target.nextSibling.style.display = "block";
                  }}
                />
              ) : (
                <div
                  style={{
                    padding: "40px",
                    backgroundColor: "#f8f9fa",
                    borderRadius: "8px",
                    border: "2px dashed #dee2e6",
                  }}
                >
                  <div style={{ fontSize: "48px", marginBottom: "15px" }}>📄</div>
                  <div style={{ fontSize: "16px", color: "#666", marginBottom: "15px" }}>
                    {viewingFile.name || "File"}
                  </div>
                  <a
                    href={getSafeExternalUrl(viewingFile.url) || "#"}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      display: "inline-block",
                      padding: "10px 20px",
                      backgroundColor: "#007bff",
                      color: "white",
                      textDecoration: "none",
                      borderRadius: "6px",
                      fontWeight: "600",
                    }}
                  >
                    📥 Download File
                  </a>
                </div>
              )}
              
              {/* Error fallback for images */}
              <div
                style={{
                  display: "none",
                  padding: "40px",
                  backgroundColor: "#f8f9fa",
                  borderRadius: "8px",
                  border: "2px dashed #dee2e6",
                }}
              >
                <div style={{ fontSize: "48px", marginBottom: "15px" }}>❌</div>
                <div style={{ fontSize: "16px", color: "#666", marginBottom: "15px" }}>
                  Unable to display image
                </div>
                <a
                  href={getSafeExternalUrl(viewingFile.url) || "#"}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: "inline-block",
                    padding: "10px 20px",
                    backgroundColor: "#007bff",
                    color: "white",
                    textDecoration: "none",
                    borderRadius: "6px",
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
};

export default HealthRecordPatientDetails;