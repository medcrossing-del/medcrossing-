import React, { useState, useEffect } from "react";
import Image from "next/image";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faUpload,
  faFileUpload,
  faStethoscope,
  faCalendarCheck,
  faChevronDown,
  faFile,
  faImage,
  faPills,
  faVial,
  faDownload,
  faEye,
  faFilePdf,
  faFileWord,
  faFileText,
} from "@fortawesome/free-solid-svg-icons";
import { getAppointmentsByPatient } from "../../lib/appointments";
import { updateExpiredAppointments } from "../../lib/expiredAppointments";
import moment from "moment-timezone";

const PatientMedicalRecord = ({ styles }) => {
  const [patientData, setPatientData] = useState(null);
  const [medicalHistory, setMedicalHistory] = useState([]);
  const [labResults, setLabResults] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showUploadDropdown, setShowUploadDropdown] = useState(false);
  const [uploadType, setUploadType] = useState(null);
  const [uploadData, setUploadData] = useState({
    title: "",
    description: "",
    date: "",
    file: null,
  });
  const [uploading, setUploading] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  // Responsive breakpoint detection
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth <= 768);
    };
    
    checkMobile();
    window.addEventListener('resize', checkMobile);
    
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // File display utility functions
  const getFileIcon = (fileType) => {
    if (!fileType) return faFile;
    
    if (fileType.startsWith('image/')) return faImage;
    if (fileType === 'application/pdf') return faFilePdf;
    if (fileType.includes('word') || fileType.includes('document')) return faFileWord;
    if (fileType === 'text/plain') return faFileText;
    return faFile;
  };

  const getFileTypeLabel = (fileType) => {
    if (!fileType) return 'File';
    
    if (fileType.startsWith('image/')) return 'Image';
    if (fileType === 'application/pdf') return 'PDF';
    if (fileType.includes('word') || fileType.includes('document')) return 'Document';
    if (fileType === 'text/plain') return 'Text';
    return 'File';
  };

  const handleFileDownload = (fileUrl, fileName) => {
    if (!fileUrl) return;
    
    const link = document.createElement('a');
    link.href = fileUrl;
    link.download = fileName || 'download';
    link.target = '_blank';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleFilePreview = (fileUrl, fileType) => {
    if (!fileUrl) return;
    
    if (fileType && fileType.startsWith('image/')) {
      // For images, open in a modal or new tab
      window.open(fileUrl, '_blank');
    } else {
      // For other files, open directly
      window.open(fileUrl, '_blank');
    }
  };

  const FileDisplayComponent = ({ record, compact = false }) => {
    if (!record.fileUrl) return null;

    const fileIcon = getFileIcon(record.fileType);
    const fileLabel = getFileTypeLabel(record.fileType);

    if (compact) {
      return (
        <div style={{ 
          display: 'flex', 
          alignItems: 'center', 
          gap: isMobile ? '6px' : '8px', 
          marginTop: '8px',
          flexWrap: 'wrap'
        }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
            backgroundColor: '#f8f9fa',
            padding: isMobile ? '3px 6px' : '4px 8px',
            borderRadius: '4px',
            fontSize: isMobile ? '11px' : '12px',
            color: '#666'
          }}>
            <FontAwesomeIcon icon={fileIcon} style={{ fontSize: isMobile ? '11px' : '12px' }} />
            <span>{fileLabel}</span>
          </div>
          <div style={{ display: 'flex', gap: '4px' }}>
            <button
              onClick={() => handleFilePreview(record.fileUrl, record.fileType)}
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                color: '#8C181B',
                fontSize: isMobile ? '11px' : '12px',
                padding: '2px 4px'
              }}
              title="Preview"
            >
              <FontAwesomeIcon icon={faEye} />
            </button>
            <button
              onClick={() => handleFileDownload(record.fileUrl, record.fileName)}
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                color: '#8C181B',
                fontSize: isMobile ? '11px' : '12px',
                padding: '2px 4px'
              }}
              title="Download"
            >
              <FontAwesomeIcon icon={faDownload} />
            </button>
          </div>
        </div>
      );
    }

    return (
      <div style={{
        backgroundColor: '#f8f9fa',
        border: '1px solid #e9ecef',
        borderRadius: '8px',
        padding: isMobile ? '10px' : '12px',
        marginTop: '10px'
      }}>
        <div style={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: isMobile ? 'flex-start' : 'center',
          flexDirection: isMobile ? 'column' : 'row',
          gap: isMobile ? '10px' : '0'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FontAwesomeIcon 
              icon={fileIcon} 
              style={{ color: '#8C181B', fontSize: isMobile ? '14px' : '16px' }} 
            />
            <div>
              <div style={{ fontSize: isMobile ? '13px' : '14px', fontWeight: '500', color: '#333' }}>
                {record.fileName || 'Attached File'}
              </div>
              <div style={{ fontSize: isMobile ? '11px' : '12px', color: '#666' }}>
                {fileLabel} • {record.fileSize ? `${(record.fileSize / 1024).toFixed(1)} KB` : ''}
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px', width: isMobile ? '100%' : 'auto' }}>
            <button
              onClick={() => handleFilePreview(record.fileUrl, record.fileType)}
              style={{
                backgroundColor: '#fff',
                border: '1px solid #8C181B',
                color: '#8C181B',
                padding: isMobile ? '8px 12px' : '6px 12px',
                borderRadius: '4px',
                fontSize: isMobile ? '13px' : '12px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                flex: isMobile ? 1 : 'none'
              }}
            >
              <FontAwesomeIcon icon={faEye} />
              Preview
            </button>
            <button
              onClick={() => handleFileDownload(record.fileUrl, record.fileName)}
              style={{
                backgroundColor: '#8C181B',
                border: 'none',
                color: 'white',
                padding: isMobile ? '8px 12px' : '6px 12px',
                borderRadius: '4px',
                fontSize: isMobile ? '13px' : '12px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                flex: isMobile ? 1 : 'none'
              }}
            >
              <FontAwesomeIcon icon={faDownload} />
              Download
            </button>
          </div>
        </div>
      </div>
    );
  };

  useEffect(() => {
    loadPatientData();
  }, []);

  const loadPatientData = async () => {
    try {
      const userData = JSON.parse(localStorage.getItem("userData"));
      if (!userData) {
        setLoading(false);
        return;
      }

      const { collection, doc, getDoc, getDocs, query, where, orderBy } =
        await import("firebase/firestore");
      const { db } = await import("../../lib/firebase");
      
      // Load patient basic info from users collection
      const userRef = doc(db, "users", userData.uid);
      const userSnap = await getDoc(userRef);

      if (userSnap.exists()) {
        const userInfo = userSnap.data();
        setPatientData({
          ...userInfo,
          firstName: userInfo.firstName || userData.firstName || "N/A",
          lastName: userInfo.lastName || userData.lastName || "N/A",
          email: userInfo.email || userData.email || "N/A",
          phoneNumber: userInfo.phoneNumber || userInfo.phone || "N/A",
          age: userInfo.age || "N/A",
          gender: userInfo.gender || "N/A",
          profileImage: userInfo.profileImage || "/images/profileavatar.svg",
        });
      } else {
        // Fallback to localStorage data
        setPatientData({
          firstName: userData.firstName || "N/A",
          lastName: userData.lastName || "N/A",
          email: userData.email || "N/A",
          phoneNumber: userData.phoneNumber || userData.phone || "N/A",
          age: userData.age || "N/A",
          gender: userData.gender || "N/A",
          profileImage: userData.profileImage || "/images/profileavatar.svg",
        });
      }

      // Load medical history
      try {
        const medicalHistoryRef = collection(db, "medicalHistory");
        const medicalHistoryQuery = query(
          medicalHistoryRef,
          where("patientId", "==", userData.uid),
        );
        const medicalHistorySnap = await getDocs(medicalHistoryQuery);
        const medicalHistoryData = [];
        medicalHistorySnap.forEach((doc) => {
          medicalHistoryData.push({ id: doc.id, ...doc.data() });
        });
        // Sort by dateAdded descending
        medicalHistoryData.sort((a, b) => {
          const dateA = a.dateAdded?.toDate
            ? a.dateAdded.toDate()
            : new Date(a.dateAdded || 0);
          const dateB = b.dateAdded?.toDate
            ? b.dateAdded.toDate()
            : new Date(b.dateAdded || 0);
          return dateB - dateA;
        });
        setMedicalHistory(medicalHistoryData);
      } catch (error) {
        console.error("Error loading medical history:", error);
        setMedicalHistory([]);
      }

      // Load lab results
      try {
        const labResultsRef = collection(db, "labResults");
        const labResultsQuery = query(
          labResultsRef,
          where("patientId", "==", userData.uid),
        );
        const labResultsSnap = await getDocs(labResultsQuery);
        const labResultsData = [];
        labResultsSnap.forEach((doc) => {
          labResultsData.push({ id: doc.id, ...doc.data() });
        });
        // Sort by testDate descending
        labResultsData.sort((a, b) => {
          const dateA = a.testDate?.toDate
            ? a.testDate.toDate()
            : new Date(a.testDate || 0);
          const dateB = b.testDate?.toDate
            ? b.testDate.toDate()
            : new Date(b.testDate || 0);
          return dateB - dateA;
        });
        setLabResults(labResultsData);
      } catch (error) {
        console.error("Error loading lab results:", error);
        setLabResults([]);
      }

      // Load prescriptions
      try {
        const prescriptionsRef = collection(db, "prescriptions");
        const prescriptionsQuery = query(
          prescriptionsRef,
          where("patientId", "==", userData.uid),
        );
        const prescriptionsSnap = await getDocs(prescriptionsQuery);
        const prescriptionsData = [];
        prescriptionsSnap.forEach((doc) => {
          prescriptionsData.push({ id: doc.id, ...doc.data() });
        });
        // Sort by prescribedDate descending
        prescriptionsData.sort((a, b) => {
          const dateA = a.prescribedDate?.toDate
            ? a.prescribedDate.toDate()
            : new Date(a.prescribedDate || 0);
          const dateB = b.prescribedDate?.toDate
            ? b.prescribedDate.toDate()
            : new Date(b.prescribedDate || 0);
          return dateB - dateA;
        });
        setPrescriptions(prescriptionsData);
      } catch (error) {
        console.error("Error loading prescriptions:", error);
        setPrescriptions([]);
      }

      // Load appointments and update expired ones
      try {
        // First update expired appointments
        await updateExpiredAppointments(userData.email);

        // Then load all appointments
        const appointmentResult = await getAppointmentsByPatient(
          userData.email,
        );
        if (appointmentResult.success) {
          setAppointments(appointmentResult.appointments);
        } else {
          setAppointments([]);
        }
      } catch (error) {
        console.error("Error loading appointments:", error);
        setAppointments([]);
      }
    } catch (error) {
      console.error("Error loading patient data:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleUploadClick = (type) => {
    setUploadType(type);
    setShowUploadDropdown(false);
    setUploadData({
      title: "",
      description: "",
      date: new Date().toISOString().split("T")[0],
      file: null,
    });
  };

  const handleFileUpload = async (e) => {
    e.preventDefault();

    if (!uploadData.title || !uploadData.date) {
      alert("Please fill in all required fields");
      return;
    }

    setUploading(true);

    try {
      const userData = JSON.parse(localStorage.getItem("userData"));
      const { collection, addDoc, Timestamp } = await import(
        "firebase/firestore"
      );
      const { db } = await import("../../lib/firebase");
      const { uploadFileToStorage } = await import("../../lib/auth");

      let fileUploadResult = null;
      
      // Upload file to Firebase Storage if provided
      if (uploadData.file) {
        const folderPath = `medical-records/${userData.uid}/${uploadType}`;
        const fileName = `${uploadType}_${uploadData.title.replace(/[^a-zA-Z0-9]/g, '_')}`;
        
        fileUploadResult = await uploadFileToStorage(uploadData.file, folderPath, fileName);
        
        if (!fileUploadResult.success) {
          alert(`File upload failed: ${fileUploadResult.error}`);
          return;
        }
      }

      const uploadRecord = {
        patientId: userData.uid,
        patientEmail: userData.email,
        title: uploadData.title,
        description: uploadData.description,
        uploadDate: Timestamp.fromDate(new Date()),
        dateOfRecord: Timestamp.fromDate(new Date(uploadData.date)),
        type: uploadType,
        fileName: uploadData.file ? uploadData.file.name : null,
        fileSize: uploadData.file ? uploadData.file.size : null,
        fileUrl: fileUploadResult ? fileUploadResult.url : null,
        fileType: uploadData.file ? uploadData.file.type : null,
        status: "active",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      let collectionName = "";
      switch (uploadType) {
        case "medical-history":
          collectionName = "medicalHistory";
          uploadRecord.condition = uploadData.title;
          uploadRecord.dateAdded = uploadRecord.uploadDate;
          break;
        case "lab-results":
          collectionName = "labResults";
          uploadRecord.testName = uploadData.title;
          uploadRecord.testDate = uploadRecord.dateOfRecord;
          uploadRecord.result = uploadData.description || "Pending";
          break;
        case "prescriptions":
          collectionName = "prescriptions";
          uploadRecord.medication = uploadData.title;
          uploadRecord.dosage = uploadData.description;
          uploadRecord.prescribedDate = uploadRecord.dateOfRecord;
          uploadRecord.doctorName = "Self-Uploaded";
          break;
      }

      await addDoc(collection(db, collectionName), uploadRecord);

      alert("Record uploaded successfully!");
      setUploadType(null);
      setUploadData({
        title: "",
        description: "",
        date: "",
        file: null,
      });

      // Reload data
      loadPatientData();
    } catch (error) {
      console.error("Error uploading record:", error);
      alert("Error uploading record. Please try again.");
    } finally {
      setUploading(false);
    }
  };

  const formatDate = (timestamp) => {
    if (!timestamp) return "N/A";
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const getUpcomingAppointments = () => {
    const now = new Date();
    return appointments
      .filter((apt) => {
        if (
          apt.status === "cancelled" ||
          apt.status === "expired" ||
          apt.status === "completed"
        )
          return false;

        try {
          // Properly parse appointment date and time
          let aptDateTime;
          if (apt.appointmentDate && apt.appointmentTime) {
            // Convert time to 24-hour format if needed
            let timeStr = apt.appointmentTime;
            if (timeStr.includes("PM") || timeStr.includes("AM")) {
              const [time, period] = timeStr.split(" ");
              let [hours, minutes] = time.split(":");
              hours = parseInt(hours);
              minutes = parseInt(minutes || 0);

              if (period === "PM" && hours !== 12) {
                hours += 12;
              } else if (period === "AM" && hours === 12) {
                hours = 0;
              }

              timeStr = `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}`;
            }

            aptDateTime = new Date(`${apt.appointmentDate}T${timeStr}`);
          } else {
            aptDateTime = new Date(apt.appointmentDate || apt.createdAt);
          }

          return aptDateTime > now;
        } catch (error) {
          console.error("Error parsing appointment date/time:", error);
          return false;
        }
      })
      .slice(0, 3);
  };

  // Filter to get past/expired appointments (completed consultations)
  const getPastAppointments = () => {
    return appointments
      .filter(apt => {
        // Check if appointment is completed or expired
        if (apt.status === "completed" || apt.status === "expired") {
          return true;
        }

        // Use UTC-based expiry check for consistency with other components
        try {
          if (apt.appointmentDate && apt.appointmentTime) {
            // Import the expiredMeetings utility for consistent timezone handling
            const { isMeetingExpired } = require('../../lib/expiredMeetings');

            const isExpired = isMeetingExpired(
              apt.appointmentDate, 
              apt.appointmentTime, 
              apt.duration || "15 Min"
            );

            return isExpired;
          }

          return false;
        } catch (error) {
          console.error("Error checking appointment expiry:", error);
          return apt.status === "completed" || apt.status === "expired";
        }
      })
      .slice(0, 3);
  };

  if (loading) {
    return (
      <div style={{ padding: "20px", textAlign: "center" }}>
        <h3>Loading medical records...</h3>
      </div>
    );
  }

  return (
    <div
      style={{
        padding: isMobile ? "12px" : "20px",
        backgroundColor: "white",
        minHeight: "100vh",
        border: "1px solid rgba(210, 207, 207, 1)",
        borderRadius: isMobile ? "8px" : "12px",
      }}
    >
      {/* Header with title and upload button */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: isMobile ? "flex-start" : "center",
          marginBottom: isMobile ? "15px" : "20px",
          position: "relative",
          flexDirection: isMobile ? "column" : "row",
          gap: isMobile ? "12px" : "0"
        }}
      >
        <h3
          style={{
            fontSize: isMobile ? "20px" : "25px",
            fontWeight: "500",
            color: "#333",
            margin: 0,
            ...styles.bold,
          }}
        >
          Personal Information
        </h3>
        <div style={{ position: "relative", width: isMobile ? "100%" : "auto" }}>
          <button
            onClick={() => setShowUploadDropdown(!showUploadDropdown)}
            style={{
              background: "rgba(243, 232, 232, 1)",
              border: "none",
              width: isMobile ? "100%" : "130px",
              color: "rgba(140, 24, 27, 1)",
              fontSize: isMobile ? "15px" : "16px",
              padding: isMobile ? "10px 14px" : "8px 12px",
              borderRadius: "4px",
              fontWeight: "500",
              cursor: "pointer",
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              gap: "5px",
              ...styles.subheading,
            }}
          >
            <Image
              src="/images/uploadicon.svg"
              alt="Upload"
              width={isMobile ? 18 : 20}
              height={isMobile ? 18 : 20}
            />
            Upload
            <FontAwesomeIcon
              icon={faChevronDown}
              style={{ fontSize: isMobile ? "11px" : "12px" }}
            />
          </button>

          {showUploadDropdown && (
            <div
              style={{
                position: "absolute",
                top: "100%",
                right: 0,
                left: isMobile ? 0 : "auto",
                backgroundColor: "white",
                border: "1px solid #ddd",
                borderRadius: "8px",
                boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
                zIndex: 1000,
                minWidth: isMobile ? "100%" : "200px",
                marginTop: "5px",
              }}
            >
              <button
                onClick={() => handleUploadClick("medical-history")}
                style={{
                  width: "100%",
                  padding: isMobile ? "14px 16px" : "12px 16px",
                  border: "none",
                  backgroundColor: "transparent",
                  textAlign: "left",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  fontSize: isMobile ? "15px" : "14px",
                  borderBottom: "1px solid #f0f0f0",
                }}
              >
                <FontAwesomeIcon
                  icon={faStethoscope}
                  style={{ color: "#8C181B", fontSize: isMobile ? "18px" : "16px" }}
                />
                Upload Medical History
              </button>
              <button
                onClick={() => handleUploadClick("lab-results")}
                style={{
                  width: "100%",
                  padding: isMobile ? "14px 16px" : "12px 16px",
                  border: "none",
                  backgroundColor: "transparent",
                  textAlign: "left",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  fontSize: isMobile ? "15px" : "14px",
                  borderBottom: "1px solid #f0f0f0",
                }}
              >
                <FontAwesomeIcon
                  icon={faVial}
                  style={{ color: "#8C181B", fontSize: isMobile ? "18px" : "16px" }}
                />
                Upload Lab Results
              </button>
              <button
                onClick={() => handleUploadClick("prescriptions")}
                style={{
                  width: "100%",
                  padding: isMobile ? "14px 16px" : "12px 16px",
                  border: "none",
                  backgroundColor: "transparent",
                  textAlign: "left",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  fontSize: isMobile ? "15px" : "14px",
                }}
              >
                <FontAwesomeIcon
                  icon={faPills}
                  style={{ color: "#8C181B", fontSize: isMobile ? "18px" : "16px" }}
                />
                Upload Prescriptions
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Upload Form Modal */}
      {uploadType && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: "rgba(0,0,0,0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 2000,
            padding: isMobile ? "10px" : "0",
          }}
        >
          <div
            style={{
              backgroundColor: "white",
              padding: isMobile ? "20px" : "30px",
              borderRadius: isMobile ? "10px" : "12px",
              width: isMobile ? "100%" : "90%",
              maxWidth: "500px",
              maxHeight: isMobile ? "90vh" : "80vh",
              overflow: "auto",
            }}
          >
            <h4 style={{ 
              marginBottom: "20px", 
              color: "#333", 
              fontSize: isMobile ? "18px" : "20px",
              ...styles.bold 
            }}>
              {uploadType === "medical-history" && "Upload Medical History"}
              {uploadType === "lab-results" && "Upload Lab Results"}
              {uploadType === "prescriptions" && "Upload Prescriptions"}
            </h4>

            <form onSubmit={handleFileUpload}>
              <div style={{ marginBottom: "15px" }}>
                <label
                  style={{
                    display: "block",
                    marginBottom: "5px",
                    fontWeight: "500",
                    fontSize: isMobile ? "14px" : "15px",
                  }}
                >
                  {uploadType === "medical-history" && "Condition/Disease"}
                  {uploadType === "lab-results" && "Test Name"}
                  {uploadType === "prescriptions" && "Medication Name"}*
                </label>
                <input
                  type="text"
                  value={uploadData.title}
                  onChange={(e) =>
                    setUploadData({ ...uploadData, title: e.target.value })
                  }
                  style={{
                    width: "100%",
                    padding: isMobile ? "12px" : "10px",
                    border: "1px solid #ddd",
                    borderRadius: "6px",
                    fontSize: isMobile ? "15px" : "14px",
                  }}
                  placeholder="Enter title..."
                  required
                />
              </div>

              <div style={{ marginBottom: "15px" }}>
                <label
                  style={{
                    display: "block",
                    marginBottom: "5px",
                    fontWeight: "500",
                    fontSize: isMobile ? "14px" : "15px",
                  }}
                >
                  {uploadType === "medical-history" && "Description"}
                  {uploadType === "lab-results" && "Result/Notes"}
                  {uploadType === "prescriptions" && "Dosage/Instructions"}
                </label>
                <textarea
                  value={uploadData.description}
                  onChange={(e) =>
                    setUploadData({
                      ...uploadData,
                      description: e.target.value,
                    })
                  }
                  style={{
                    width: "100%",
                    padding: isMobile ? "12px" : "10px",
                    border: "1px solid #ddd",
                    borderRadius: "6px",
                    fontSize: isMobile ? "15px" : "14px",
                    minHeight: isMobile ? "100px" : "80px",
                    resize: "vertical",
                  }}
                  placeholder="Enter description..."
                />
              </div>

              <div style={{ marginBottom: "15px" }}>
                <label
                  style={{
                    display: "block",
                    marginBottom: "5px",
                    fontWeight: "500",
                    fontSize: isMobile ? "14px" : "15px",
                  }}
                >
                  Date *
                </label>
                <input
                  type="date"
                  value={uploadData.date}
                  onChange={(e) =>
                    setUploadData({ ...uploadData, date: e.target.value })
                  }
                  style={{
                    width: "100%",
                    padding: isMobile ? "12px" : "10px",
                    border: "1px solid #ddd",
                    borderRadius: "6px",
                    fontSize: isMobile ? "15px" : "14px",
                  }}
                  required
                />
              </div>

              <div style={{ marginBottom: "20px" }}>
                <label
                  style={{
                    display: "block",
                    marginBottom: "5px",
                    fontWeight: "500",
                    fontSize: isMobile ? "14px" : "15px",
                  }}
                >
                  Attach File (Optional)
                </label>
                <input
                  type="file"
                  onChange={(e) =>
                    setUploadData({ ...uploadData, file: e.target.files[0] })
                  }
                  style={{
                    width: "100%",
                    padding: isMobile ? "12px" : "10px",
                    border: "1px solid #ddd",
                    borderRadius: "6px",
                    fontSize: isMobile ? "15px" : "14px",
                  }}
                  accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                />
              </div>

              <div
                style={{
                  display: "flex",
                  gap: "10px",
                  justifyContent: "flex-end",
                  flexDirection: isMobile ? "column" : "row",
                }}
              >
                <button
                  type="button"
                  onClick={() => setUploadType(null)}
                  disabled={uploading}
                  style={{
                    padding: isMobile ? "12px 20px" : "10px 20px",
                    border: "1px solid #ddd",
                    backgroundColor: "white",
                    borderRadius: "6px",
                    cursor: uploading ? "not-allowed" : "pointer",
                    fontSize: isMobile ? "15px" : "14px",
                    opacity: uploading ? 0.5 : 1,
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploading}
                  style={{
                    padding: isMobile ? "12px 20px" : "10px 20px",
                    border: "none",
                    backgroundColor: uploading ? "#ccc" : "rgba(140, 24, 27, 1)",
                    color: "white",
                    borderRadius: "6px",
                    cursor: uploading ? "not-allowed" : "pointer",
                    fontSize: isMobile ? "15px" : "14px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "5px",
                  }}
                >
                  {uploading ? "Uploading..." : "Upload"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Main Content - Two Column Layout */}
      <div
        style={{
          display: "flex",
          gap: isMobile ? "15px" : "20px",
          flexDirection: isMobile ? "column" : "row",
        }}
      >
        {/* Left Column - Personal Information and Medical History */}
        <div
          style={{
            flex: "1",
            display: "flex",
            flexDirection: "column",
          }}
        >
          {/* Personal Information */}
          <div
            style={{
              backgroundColor: "#ffffff",
              borderRadius: isMobile ? "10px" : "12px",
              padding: isMobile ? "18px" : "25px",
              boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
              border: "1px solid rgba(210, 207, 207, 1)",
              marginBottom: isMobile ? "15px" : "20px",
            }}
          >
            <div style={{ 
              display: "flex", 
              alignItems: "center", 
              gap: isMobile ? "12px" : "15px",
              flexDirection: isMobile ? "column" : "row",
              textAlign: isMobile ? "center" : "left",
            }}>
              <div
                style={{
                  width: isMobile ? "70px" : "80px",
                  height: isMobile ? "70px" : "80px",
                  borderRadius: "12px",
                  overflow: "hidden",
                  flexShrink: 0,
                }}
              >
                <Image
                  src={patientData?.profileImage || "/images/profileavatar.svg"}
                  alt={patientData?.firstName || "User"}
                  width={isMobile ? 70 : 80}
                  height={isMobile ? 70 : 80}
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                  }}
                />
              </div>
              <div style={{ width: isMobile ? "100%" : "auto" }}>
                <h4
                  style={{
                    fontSize: isMobile ? "16px" : "18px",
                    fontWeight: "600",
                    color: "#333",
                    margin: "0 0 5px 0",
                    ...styles.bold,
                  }}
                >
                  {patientData
                    ? `${patientData.firstName} ${patientData.lastName}`
                    : "Loading..."}
                </h4>
                <p
                  style={{
                    fontSize: isMobile ? "13px" : "14px",
                    color: "#666",
                    margin: "0 0 3px 0",
                    ...styles.subheading,
                  }}
                >
                  Age: {patientData?.age || "N/A"}
                </p>
                <p
                  style={{
                    fontSize: isMobile ? "13px" : "14px",
                    color: "#666",
                    margin: 0,
                    ...styles.subheading,
                  }}
                >
                  {patientData?.gender || "N/A"}
                </p>
              </div>
            </div>

            <div style={{ marginTop: isMobile ? "15px" : "20px" }}>
              <p
                style={{
                  fontSize: isMobile ? "13px" : "14px",
                  color: "#333",
                  margin: "0 0 5px 0",
                  ...styles.subheading,
                }}
              >
                <strong>Contact:</strong> {patientData?.phoneNumber || "N/A"}
              </p>
              <p
                style={{
                  fontSize: isMobile ? "13px" : "14px",
                  color: "#333",
                  margin: 0,
                  ...styles.subheading,
                  wordBreak: "break-word",
                }}
              >
                <strong>Email:</strong> {patientData?.email || "N/A"}
              </p>
            </div>
          </div>

          {/* Medical History */}
          <div
            style={{
              backgroundColor: "#ffffff",
              borderRadius: isMobile ? "10px" : "12px",
              padding: isMobile ? "18px" : "25px",
              boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
              border: "1px solid rgba(210, 207, 207, 1)",
              marginBottom: isMobile ? "15px" : "20px",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: isMobile ? "15px" : "20px",
              }}
            >
              <h3
                style={{
                  fontSize: isMobile ? "16px" : "18px",
                  fontWeight: "600",
                  color: "#333",
                  margin: 0,
                  ...styles.bold,
                }}
              >
                Medical History
              </h3>
              <Image
                src="/images/medicalhistoryicon.svg"
                alt="Medical History"
                width={isMobile ? 18 : 20}
                height={isMobile ? 18 : 20}
              />
            </div>

            {medicalHistory.length > 0 ? (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: isMobile ? "12px" : "15px",
                }}
              >
                {medicalHistory.slice(0, 3).map((history) => (
                  <div key={history.id} style={{ marginBottom: isMobile ? "12px" : "15px" }}>
                    <h5
                      style={{
                        fontSize: isMobile ? "15px" : "16px",
                        fontWeight: "600",
                        color: "#333",
                        margin: "0 0 5px 0",
                        ...styles.bold,
                      }}
                    >
                      {history.condition || history.title}
                    </h5>
                    <p
                      style={{
                        fontSize: isMobile ? "13px" : "14px",
                        color: "#666",
                        margin: "0 0 5px 0",
                        ...styles.subheading,
                      }}
                    >
                      {history.description}
                    </p>
                    <p
                      style={{
                        fontSize: isMobile ? "11px" : "12px",
                        color: "#999",
                        margin: 0,
                        ...styles.subheading,
                      }}
                    >
                      Added on {formatDate(history.dateAdded)}
                    </p>
                    <FileDisplayComponent record={history} compact={true} />
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ 
                color: "#666", 
                fontStyle: "italic",
                fontSize: isMobile ? "13px" : "14px",
              }}>
                No medical history recorded yet.
              </p>
            )}
          </div>

          {/* Prescriptions */}
          <div
            style={{
              backgroundColor: "#ffffff",
              borderRadius: isMobile ? "10px" : "12px",
              padding: isMobile ? "18px" : "25px",
              boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
              border: "1px solid rgba(210, 207, 207, 1)",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: isMobile ? "15px" : "20px",
              }}
            >
              <h3
                style={{
                  fontSize: isMobile ? "16px" : "18px",
                  fontWeight: "600",
                  color: "#333",
                  margin: 0,
                  ...styles.bold,
                }}
              >
                Prescriptions
              </h3>
              <Image
                src="/images/prescriptionicon.svg"
                alt="Prescriptions"
                width={isMobile ? 18 : 20}
                height={isMobile ? 18 : 20}
              />
            </div>

            {prescriptions.length > 0 ? (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: isMobile ? "8px" : "10px",
                }}
              >
                {prescriptions.slice(0, 3).map((prescription) => (
                  <div
                    key={prescription.id}
                    style={{
                      padding: isMobile ? "10px" : "12px",
                      backgroundColor: "#f8f9fa",
                      borderRadius: "8px",
                      marginBottom: isMobile ? "8px" : "10px",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: isMobile ? "8px" : "10px",
                      }}
                    >
                      <div
                        style={{
                          width: isMobile ? "6px" : "8px",
                          height: isMobile ? "6px" : "8px",
                          borderRadius: "50%",
                          backgroundColor: "#8C181B",
                          flexShrink: 0,
                        }}
                      ></div>
                      <div style={{ flex: 1 }}>
                        <p
                          style={{
                            fontSize: isMobile ? "13px" : "14px",
                            fontWeight: "600",
                            color: "#333",
                            margin: "0 0 3px 0",
                            ...styles.subheading,
                          }}
                        >
                          {prescription.medication || prescription.title}
                        </p>
                        <p
                          style={{
                            fontSize: isMobile ? "11px" : "12px",
                            color: "#666",
                            margin: 0,
                            ...styles.subheading,
                          }}
                        >
                          {prescription.dosage || prescription.description}
                        </p>
                      </div>
                      <p
                        style={{
                          fontSize: isMobile ? "10px" : "11px",
                          color: "#999",
                          margin: 0,
                          flexShrink: 0,
                        }}
                      >
                        {formatDate(prescription.prescribedDate)}
                      </p>
                    </div>
                    <FileDisplayComponent record={prescription} compact={true} />
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ 
                color: "#666", 
                fontStyle: "italic",
                fontSize: isMobile ? "13px" : "14px",
              }}>
                No prescriptions recorded yet.
              </p>
            )}
          </div>
        </div>

        {/* Right Column - Lab Results and Appointments */}
        <div
          style={{
            flex: "1",
            display: "flex",
            flexDirection: "column",
            gap: isMobile ? "15px" : "20px",
          }}
        >
          {/* Lab Results */}
          <div
            style={{
              backgroundColor: "#ffffff",
              borderRadius: isMobile ? "10px" : "12px",
              padding: isMobile ? "18px" : "25px",
              boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
              border: "1px solid rgba(210, 207, 207, 1)",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: isMobile ? "15px" : "20px",
              }}
            >
              <h3
                style={{
                  fontSize: isMobile ? "16px" : "18px",
                  fontWeight: "600",
                  color: "#333",
                  margin: 0,
                  ...styles.bold,
                }}
              >
                Lab Results
              </h3>
              <Image
                src="/images/labresulticon.svg"
                alt="Lab Results"
                width={isMobile ? 18 : 20}
                height={isMobile ? 18 : 20}
              />
            </div>

            {labResults.length > 0 ? (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: isMobile ? "12px" : "15px",
                }}
              >
                {labResults.slice(0, 3).map((result) => (
                  <div
                    key={result.id}
                    style={{
                      padding: isMobile ? "12px" : "15px",
                      backgroundColor: "#f8f9fa",
                      borderRadius: "8px",
                      marginBottom: isMobile ? "8px" : "10px",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        marginBottom: "8px",
                        flexWrap: isMobile ? "wrap" : "nowrap",
                        gap: isMobile ? "10px" : "0",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: isMobile ? "10px" : "15px",
                        }}
                      >
                        <div
                          style={{
                            width: isMobile ? "35px" : "40px",
                            height: isMobile ? "35px" : "40px",
                            borderRadius: "8px",
                            backgroundColor: "#fff",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            flexShrink: 0,
                          }}
                        >
                          <FontAwesomeIcon
                            icon={faVial}
                            style={{ color: "#8C181B", fontSize: isMobile ? "16px" : "18px" }}
                          />
                        </div>
                        <div>
                          <h5
                            style={{
                              fontSize: isMobile ? "13px" : "14px",
                              fontWeight: "600",
                              color: "#333",
                              margin: "0 0 3px 0",
                              ...styles.bold,
                            }}
                          >
                            {result.testName || result.title}
                          </h5>
                          <p
                            style={{
                              fontSize: isMobile ? "11px" : "12px",
                              color: "#666",
                              margin: 0,
                              ...styles.subheading,
                            }}
                          >
                            {result.result || "Result pending"}
                          </p>
                        </div>
                      </div>
                      <div>
                        <p
                          style={{
                            fontSize: isMobile ? "11px" : "12px",
                            color: "#666",
                            margin: 0,
                            ...styles.subheading,
                          }}
                        >
                          {formatDate(result.testDate)}
                        </p>
                      </div>
                    </div>
                    <FileDisplayComponent record={result} compact={true} />
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ 
                color: "#666", 
                fontStyle: "italic",
                fontSize: isMobile ? "13px" : "14px",
              }}>
                No lab results recorded yet.
              </p>
            )}
          </div>

          {/* Appointments */}
          <div
            style={{
              backgroundColor: "#ffffff",
              borderRadius: isMobile ? "10px" : "12px",
              padding: isMobile ? "18px" : "25px",
              boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
              border: "1px solid rgba(210, 207, 207, 1)",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: isMobile ? "15px" : "20px",
              }}
            >
              <h3
                style={{
                  fontSize: isMobile ? "16px" : "18px",
                  fontWeight: "600",
                  color: "#333",
                  margin: 0,
                  ...styles.bold,
                }}
              >
                Appointments
              </h3>
              <Image
                src="/images/historyappointmenticon.svg"
                alt="Appointments"
                width={isMobile ? 18 : 20}
                height={isMobile ? 18 : 20}
              />
            </div>

            {/* Upcoming */}
            <div style={{ marginBottom: isMobile ? "20px" : "25px" }}>
              <h4
                style={{
                  fontSize: isMobile ? "15px" : "16px",
                  fontWeight: "600",
                  color: "#333",
                  margin: `0 0 ${isMobile ? '12px' : '15px'} 0`,
                  ...styles.bold,
                }}
              >
                Upcoming:
              </h4>
              {getUpcomingAppointments().length > 0 ? (
                getUpcomingAppointments().map((appointment) => (
                  <div
                    key={appointment.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      padding: isMobile ? "10px" : "12px",
                      backgroundColor: "#f8f9fa",
                      borderRadius: "8px",
                      marginBottom: isMobile ? "8px" : "10px",
                      gap: isMobile ? "10px" : "0",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: isMobile ? "8px" : "10px",
                        flex: 1,
                      }}
                    >
                      <div
                        style={{
                          width: isMobile ? "6px" : "8px",
                          height: isMobile ? "6px" : "8px",
                          borderRadius: "50%",
                          backgroundColor:
                            appointment.status === "confirmed"
                              ? "#28a745"
                              : "#8C181B",
                          flexShrink: 0,
                        }}
                      ></div>
                      <div style={{ flex: 1 }}>
                        <p
                          style={{
                            fontSize: isMobile ? "13px" : "14px",
                            fontWeight: "600",
                            color: "#333",
                            margin: "0 0 3px 0",
                            ...styles.bold,
                          }}
                        >
                          {formatDate(appointment.appointmentDate)}
                        </p>
                        <p
                          style={{
                            fontSize: isMobile ? "11px" : "12px",
                            color: "#666",
                            margin: 0,
                            ...styles.subheading,
                          }}
                        >
                          {appointment.appointmentTime || "Time TBD"}
                        </p>
                      </div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <p
                        style={{
                          fontSize: isMobile ? "11px" : "12px",
                          color: "#666",
                          margin: 0,
                          ...styles.subheading,
                        }}
                      >
                        {appointment.doctorName || "Dr. TBD"}
                      </p>
                      <p
                        style={{
                          fontSize: isMobile ? "9px" : "10px",
                          color:
                            appointment.status === "confirmed"
                              ? "#28a745"
                              : "#8C181B",
                          margin: 0,
                          textTransform: "capitalize",
                          fontWeight: "500",
                        }}
                      >
                        {appointment.status}
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <p
                  style={{
                    color: "#666",
                    fontStyle: "italic",
                    fontSize: isMobile ? "13px" : "14px",
                  }}
                >
                  No upcoming appointments
                </p>
              )}
            </div>

            {/* Past */}
            <div>
              <h4
                style={{
                  fontSize: isMobile ? "15px" : "16px",
                  fontWeight: "600",
                  color: "#333",
                  margin: `0 0 ${isMobile ? '12px' : '15px'} 0`,
                  ...styles.bold,
                }}
              >
                Past:
              </h4>
              {getPastAppointments().length > 0 ? (
                getPastAppointments().map((appointment) => (
                  <div
                    key={appointment.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      padding: isMobile ? "10px" : "12px",
                      backgroundColor: "#f8f9fa",
                      borderRadius: "8px",
                      marginBottom: isMobile ? "6px" : "8px",
                      opacity: appointment.status === "expired" ? 0.7 : 1,
                      gap: isMobile ? "10px" : "0",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: isMobile ? "8px" : "10px",
                        flex: 1,
                      }}
                    >
                      <div
                        style={{
                          width: isMobile ? "6px" : "8px",
                          height: isMobile ? "6px" : "8px",
                          borderRadius: "50%",
                          backgroundColor:
                            appointment.status === "expired"
                              ? "#dc3545"
                              : appointment.status === "completed"
                                ? "#28a745"
                                : "#6c757d",
                          flexShrink: 0,
                        }}
                      ></div>
                      <div style={{ flex: 1 }}>
                        <p
                          style={{
                            fontSize: isMobile ? "13px" : "14px",
                            fontWeight: "600",
                            color: "#333",
                            margin: "0 0 3px 0",
                            ...styles.bold,
                          }}
                        >
                          {formatDate(appointment.appointmentDate)}
                        </p>
                        <p
                          style={{
                            fontSize: isMobile ? "11px" : "12px",
                            color: "#666",
                            margin: 0,
                            ...styles.subheading,
                          }}
                        >
                          {appointment.appointmentTime || "Time TBD"}
                        </p>
                      </div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <p
                        style={{
                          fontSize: isMobile ? "11px" : "12px",
                          color: "#666",
                          margin: 0,
                          ...styles.subheading,
                        }}
                      >
                        {appointment.doctorName || "Dr. TBD"}
                      </p>
                      <p
                        style={{
                          fontSize: isMobile ? "9px" : "10px",
                          color:
                            appointment.status === "expired"
                              ? "#dc3545"
                              : appointment.status === "completed"
                                ? "#28a745"
                                : "#6c757d",
                          margin: 0,
                          textTransform: "capitalize",
                          fontWeight: "500",
                        }}
                      >
                        {appointment.status}
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <p
                  style={{
                    color: "#666",
                    fontStyle: "italic",
                    fontSize: isMobile ? "13px" : "14px",
                  }}
                >
                  No past appointments
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PatientMedicalRecord;