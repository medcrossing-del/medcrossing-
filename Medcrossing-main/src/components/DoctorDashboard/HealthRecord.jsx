"use client";
import React, { useState, useEffect } from "react";
import Image from "next/image";
import EMRPatientDetails from "./HealthRecordPatientDetails";

const HealthRecord = ({ styles }) => {
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    fetchDoctorPatients();
  }, []);

  const fetchDoctorPatients = async () => {
    try {
      if (typeof window === "undefined") {
        setLoading(false);
        return;
      }

      // Get doctor data from localStorage
      const doctorData = localStorage.getItem("userData");
      if (!doctorData) {
        setLoading(false);
        return;
      }

      const doctor = JSON.parse(doctorData);
      const doctorId = doctor.uid || doctor.id;


      // Import Firebase functions
      const { collection, query, where, getDocs, doc, getDoc } = await import(
        "firebase/firestore"
      );
      const { db } = await import("../../lib/firebase");

      // Fetch appointments for this doctor to get patients
      const appointmentsRef = collection(db, "appointments");
      const appointmentsQuery = query(
        appointmentsRef,
        where("doctorId", "==", doctorId),
      );
      const appointmentsSnap = await getDocs(appointmentsQuery);


      const patientIds = new Set();
      const patientAppointments = {};

      appointmentsSnap.forEach((appointmentDoc) => {
        const appointmentData = appointmentDoc.data();

        // Try multiple fields for patient ID
        const patientId =
          appointmentData.patientId ||
          appointmentData.userId ||
          appointmentData.patientUID;

        if (patientId) {
          patientIds.add(patientId);
          if (!patientAppointments[patientId]) {
            patientAppointments[patientId] = [];
          }
          patientAppointments[patientId].push({
            id: appointmentDoc.id,
            ...appointmentData,
          });
        } else {
        }
      });


      // If no patients found from appointments, try to get from consultation requests
      if (patientIds.size === 0) {

        const consultationRequestsRef = collection(db, "consultation-requests");
        const consultationQuery = query(
          consultationRequestsRef,
          where("doctorId", "==", doctorId),
        );
        const consultationSnap = await getDocs(consultationQuery);

        consultationSnap.forEach((consultationDoc) => {
          const consultationData = consultationDoc.data();
          const patientId =
            consultationData.patientId || consultationData.userId;

          if (patientId) {
            patientIds.add(patientId);
            if (!patientAppointments[patientId]) {
              patientAppointments[patientId] = [];
            }
            patientAppointments[patientId].push({
              id: consultationDoc.id,
              ...consultationData,
              appointmentDate:
                consultationData.requestDate || consultationData.createdAt,
              reason: consultationData.reason || "Consultation Request",
            });
          }
        });
      }

      // Fetch patient details and their medical records
      const patientsWithRecords = [];

      for (const patientId of patientIds) {
        try {

          // Get patient basic info
          const patientRef = doc(db, "users", patientId);
          const patientSnap = await getDoc(patientRef);

          if (patientSnap.exists()) {
            const patientData = patientSnap.data();

            // Get patient's medical history
            const medicalHistoryRef = collection(db, "medicalHistory");
            const medicalHistoryQuery = query(
              medicalHistoryRef,
              where("patientId", "==", patientId),
            );
            const medicalHistorySnap = await getDocs(medicalHistoryQuery);

            const medicalHistory = [];
            medicalHistorySnap.forEach((doc) => {
              medicalHistory.push({ id: doc.id, ...doc.data() });
            });

            // Get patient's lab results
            const labResultsRef = collection(db, "labResults");
            const labResultsQuery = query(
              labResultsRef,
              where("patientId", "==", patientId),
            );
            const labResultsSnap = await getDocs(labResultsQuery);

            const labResults = [];
            labResultsSnap.forEach((doc) => {
              labResults.push({ id: doc.id, ...doc.data() });
            });

            // Get patient's prescriptions
            const prescriptionsRef = collection(db, "prescriptions");
            const prescriptionsQuery = query(
              prescriptionsRef,
              where("patientId", "==", patientId),
            );
            const prescriptionsSnap = await getDocs(prescriptionsQuery);

            const prescriptions = [];
            prescriptionsSnap.forEach((doc) => {
              prescriptions.push({ id: doc.id, ...doc.data() });
            });

            // Get latest appointment date
            const appointments = patientAppointments[patientId] || [];
            const latestAppointment = appointments.sort((a, b) => {
              const dateA = new Date(
                a.appointmentDate || a.requestDate || a.createdAt,
              );
              const dateB = new Date(
                b.appointmentDate || b.requestDate || b.createdAt,
              );
              return dateB - dateA;
            })[0];

            // Determine patient's conditions from medical history
            const conditions = [
              ...new Set(
                medicalHistory
                  .map((record) => record.condition || record.diagnosis)
                  .filter(Boolean),
              ),
            ];
            const allergies = [
              ...new Set(
                medicalHistory
                  .map((record) => record.allergies)
                  .filter(Boolean)
                  .flat(),
              ),
            ];

            // Extract name from different possible fields
            const patientName =
              patientData.fullName ||
              `${patientData.firstName || ""} ${patientData.lastName || ""}`.trim() ||
              patientData.name ||
              patientData.displayName ||
              "Unknown Patient";

            patientsWithRecords.push({
              id: patientId,
              name: patientName,
              age:
                patientData.age ||
                (patientData.dateOfBirth
                  ? calculateAge(patientData.dateOfBirth)
                  : "N/A"),
              gender: patientData.gender || "N/A",
              lastVisit: latestAppointment
                ? formatDate(
                    latestAppointment.appointmentDate ||
                      latestAppointment.requestDate ||
                      latestAppointment.createdAt,
                  )
                : "N/A",
              patientId: patientId,
              bloodType:
                patientData.bloodType ||
                medicalHistory.find((r) => r.bloodType)?.bloodType ||
                "A+",
              allergies: allergies.length > 0 ? allergies : ["None known"],
              conditions:
                conditions.length > 0 ? conditions : ["No conditions recorded"],
              email: patientData.email || "N/A",
              phone: patientData.phone || patientData.phoneNumber || "N/A",
              medicalHistory: medicalHistory,
              labResults: labResults,
              prescriptions: prescriptions,
              appointments: appointments,
              buttonStyle:
                patientsWithRecords.length === 0
                  ? {
                      backgroundColor: "#8C181B",
                      color: "white",
                    }
                  : {
                      backgroundColor: "#f0c2c7",
                      color: "#8C181B",
                    },
            });
          } else {

            // Create a basic patient record from appointment data if user document doesn't exist
            const appointments = patientAppointments[patientId] || [];
            const latestAppointment = appointments[0];

            if (latestAppointment) {
              const patientName =
                latestAppointment.patientName ||
                `${latestAppointment.firstName || ""} ${latestAppointment.lastName || ""}`.trim() ||
                "Unknown Patient";

              patientsWithRecords.push({
                id: patientId,
                name: patientName,
                age: latestAppointment.patientAge || "N/A",
                gender: latestAppointment.patientGender || "N/A",
                lastVisit: formatDate(
                  latestAppointment.appointmentDate ||
                    latestAppointment.requestDate ||
                    latestAppointment.createdAt,
                ),
                patientId: patientId,
                bloodType: "N/A",
                allergies: ["None known"],
                conditions: ["No conditions recorded"],
                email: latestAppointment.patientEmail || "N/A",
                phone: latestAppointment.patientPhone || "N/A",
                medicalHistory: [],
                labResults: [],
                prescriptions: [],
                appointments: appointments,
                buttonStyle:
                  patientsWithRecords.length === 0
                    ? {
                        backgroundColor: "#8C181B",
                        color: "white",
                      }
                    : {
                        backgroundColor: "#f0c2c7",
                        color: "#8C181B",
                      },
              });
            }
          }
        } catch (error) {
          console.error(`Error fetching data for patient ${patientId}:`, error);
        }
      }

      setPatients(patientsWithRecords);
      setLoading(false);
    } catch (error) {
      console.error("Error fetching doctor patients:", error);
      setPatients([]);
      setLoading(false);
    }
  };

  const calculateAge = (dateOfBirth) => {
    if (!dateOfBirth) return "N/A";

    let birthDate;
    if (dateOfBirth.toDate) {
      birthDate = dateOfBirth.toDate();
    } else {
      birthDate = new Date(dateOfBirth);
    }

    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();

    if (
      monthDiff < 0 ||
      (monthDiff === 0 && today.getDate() < birthDate.getDate())
    ) {
      age--;
    }

    return `${age} Years Old`;
  };

  const formatDate = (date) => {
    if (!date) return "N/A";

    let formattedDate;
    if (date.toDate) {
      formattedDate = date.toDate();
    } else {
      formattedDate = new Date(date);
    }

    return formattedDate.toLocaleDateString("en-US", {
      month: "2-digit",
      day: "2-digit",
      year: "2-digit",
    });
  };

  const handleVisitHealthRecord = (patient) => {
    setSelectedPatient(patient);
  };

  const handleBack = () => {
    setSelectedPatient(null);
  };

  const filteredPatients = patients.filter(
    (patient) =>
      patient.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      patient.patientId.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  // If a patient is selected, show the patient details
  if (selectedPatient) {
    return (
      <EMRPatientDetails
        patient={selectedPatient}
        styles={styles}
        onBack={handleBack}
      />
    );
  }

  if (loading) {
    return (
      <div style={{ 
        display: "flex", 
        justifyContent: "center", 
        alignItems: "center", 
        minHeight: "400px",
        flexDirection: "column",
        gap: "20px"
      }}>
        <div style={{
          width: "50px",
          height: "50px",
          border: "3px solid #f3f3f3",
          borderTop: "3px solid #8C181B",
          borderRadius: "50%",
          animation: "spin 1s linear infinite"
        }}></div>
        <h2
          style={{
            fontSize: "24px",
            fontWeight: "600",
            color: "#333",
            margin: 0,
            ...styles.bold,
          }}
        >
          Loading Health Records...
        </h2>
        <p style={{ color: "#666", fontSize: "14px" }}>
          Please wait while we fetch patient information
        </p>
      </div>
    );
  }

  return (
    <>
      <style jsx>{`
        /* Desktop styles remain unchanged */
        
        /* Global smooth scrolling */
        html {
          scroll-behavior: smooth;
        }
        
        /* Tablet and Mobile Responsive Styles */
        @media (max-width: 992px) {
          .health-record-mobile-wrapper {
            padding: 0 !important;
          }
          
          body {
            overflow-x: hidden;
          }
          
          .health-record-header {
            flex-direction: column !important;
            gap: 15px !important;
            align-items: flex-start !important;
          }
          
          .health-record-search {
            max-width: 100% !important;
            width: 100% !important;
          }
          
          .health-record-card {
            margin-bottom: 15px;
            padding: 18px !important;
            background: white;
            border-radius: 12px;
            box-shadow: 0 2px 8px rgba(0,0,0,0.08);
            transition: all 0.3s ease;
            border-left: 4px solid #8C181B;
            animation: fadeInUp 0.3s ease-in;
          }
          
          .health-record-card:hover {
            box-shadow: 0 4px 12px rgba(0,0,0,0.12);
            transform: translateY(-2px);
          }
          
          .health-record-patient-info {
            display: flex;
            gap: 12px;
            margin-bottom: 12px;
          }
          
          .health-record-avatar {
            width: 55px !important;
            height: 55px !important;
          }
          
          .health-record-patient-name {
            font-size: 15px !important;
          }
          
          .health-record-button {
            width: 100%;
            padding: 12px 20px !important;
            font-size: 14px !important;
          }
        }
        
        @media (max-width: 768px) {
          .health-record-header {
            margin-bottom: 20px !important;
          }
          
          .health-record-title {
            font-size: 20px !important;
          }
          
          .health-record-card {
            padding: 16px !important;
          }
          
          .health-record-avatar {
            width: 50px !important;
            height: 50px !important;
          }
          
          .health-record-patient-name {
            font-size: 14px !important;
          }
          
          .health-record-info-label {
            font-size: 11px !important;
          }
          
          .health-record-info-value {
            font-size: 10px !important;
          }
        }
        
        @media (max-width: 576px) {
          .health-record-title {
            font-size: 18px !important;
          }
          
          .health-record-card {
            padding: 14px !important;
          }
          
          .health-record-avatar {
            width: 45px !important;
            height: 45px !important;
          }
          
          .health-record-patient-name {
            font-size: 13px !important;
          }
          
          .health-record-button {
            padding: 10px 16px !important;
            font-size: 13px !important;
          }
        }
        
        /* Smooth animations */
        @keyframes fadeInUp {
          from {
            opacity: 0;
            transform: translateY(15px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        
        /* Better mobile touch targets */
        @media (max-width: 768px) {
          button {
            cursor: pointer;
            -webkit-tap-highlight-color: transparent;
          }
          
          input {
            -webkit-tap-highlight-color: transparent;
          }
        }
      `}</style>
      {/* Health Record Header */}
      <div className="health-record-header" style={{ marginBottom: "30px" }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: "20px",
          }}
        >
          <h2
            className="health-record-title"
            style={{
              fontSize: "24px",
              fontWeight: "600",
              color: "#333",
              margin: 0,
              ...styles.bold,
            }}
          >
            Health Records
          </h2>

          {/* Search Bar */}
          <div className="input-group health-record-search" style={{ maxWidth: "300px" }}>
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
              placeholder="Search Patient Health Record"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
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

      {/* Patients Health Records Grid */}
      <div style={styles.appointmentsTable}>
        {filteredPatients.length === 0 ? (
          <div
            style={{
              padding: "40px 20px",
              textAlign: "center",
              color: "#666",
              fontSize: "16px",
            }}
          >
            <p style={{ marginBottom: "10px" }}>
              {patients.length === 0
                ? "No patient health records found"
                : "No patients match your search"}
            </p>
            <p style={{ fontSize: "14px", color: "#999" }}>
              {patients.length === 0
                ? "Patient health records will appear here once appointments are scheduled"
                : "Try searching with a different name or patient ID"}
            </p>
          </div>
        ) : (
          <div className="row g-4">
            {filteredPatients.map((patient, index) => (
              <div key={patient.id} className="col-lg-4 col-md-6">
                <div
                  className="health-record-card"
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
                    className="health-record-patient-info"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "15px",
                      marginBottom: "15px",
                    }}
                  >
                    <div
                      className="health-record-avatar"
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
                        className="health-record-patient-name"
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
                        className="health-record-info-value"
                        style={{
                          fontSize: "12px",
                          color: "#666",
                          margin: "0 0 2px 0",
                          ...styles.subheading,
                        }}
                      >
                        ID: {patient.patientId.slice(-8)}
                      </p>
                      <p
                        className="health-record-info-value"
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
                        className="health-record-info-label"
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
                        className="health-record-info-value"
                        style={{
                          fontSize: "11px",
                          color: "#666",
                          margin: 0,
                          ...styles.subheading,
                        }}
                      >
                        {Array.isArray(patient.allergies)
                          ? patient.allergies.join(", ")
                          : patient.allergies}
                      </p>
                    </div>

                    <div style={{ marginBottom: "10px" }}>
                      <p
                        className="health-record-info-label"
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
                        className="health-record-info-value"
                        style={{
                          fontSize: "11px",
                          color: "#666",
                          margin: 0,
                          ...styles.subheading,
                        }}
                      >
                        {Array.isArray(patient.conditions)
                          ? patient.conditions.join(", ")
                          : patient.conditions}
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

                  {/* Visit Health Record Button */}
                  <button
                    className="health-record-button"
                    onClick={() => handleVisitHealthRecord(patient)}
                    style={{
                      backgroundColor: index === 0 ? "#8C181B" : "#f0c2c7",
                      color: index === 0 ? "white" : "#8C181B",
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
                      if (index === 0) {
                        e.currentTarget.style.backgroundColor = "#7a1719";
                      } else {
                        e.currentTarget.style.backgroundColor = "#e8b5ba";
                      }
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor =
                        index === 0 ? "#8C181B" : "#f0c2c7";
                    }}
                  >
                    View Health Record
                    <span style={{ fontSize: "12px" }}>📋</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
};

export default HealthRecord;
