"use client";
import React, { useState, useEffect } from "react";
import Image from "next/image";
import { getAppointmentsByDoctor } from "../../lib/appointments";
import { resolvePatientSnapshot } from "../../lib/patientSnapshot";

const Patients = ({ styles }) => {
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [mounted, setMounted] = useState(false);
  const [totalPatients, setTotalPatients] = useState(0);

  const splitPatientName = (fullName = "") => {
    const safeName = String(fullName).trim();
    if (!safeName) {
      return { firstName: "Patient", lastName: "Name" };
    }

    const [first, ...rest] = safeName.split(/\s+/);
    return {
      firstName: first || "Patient",
      lastName: rest.join(" ") || "Name",
    };
  };

  const normalizeGender = (value) => {
    if (!value) {
      return "N/A";
    }

    const lower = String(value).trim().toLowerCase();
    if (!lower) {
      return "N/A";
    }

    return lower.charAt(0).toUpperCase() + lower.slice(1);
  };

  const isPlaceholderName = (value) => {
    const lower = String(value || "").trim().toLowerCase();
    return !lower || lower === "patient" || lower === "user";
  };

  const parseNameFromEmail = (email) => {
    const localPart = String(email || "").split("@")[0] || "";
    const cleaned = localPart.replace(/[._-]+/g, " ").trim();
    const nameParts = splitPatientName(cleaned);

    return {
      firstName: isPlaceholderName(nameParts.firstName) ? "Patient" : nameParts.firstName,
      lastName: isPlaceholderName(nameParts.lastName) ? "User" : nameParts.lastName,
    };
  };

  const hasValue = (value) => {
    if (value === null || value === undefined) {
      return false;
    }

    const cleaned = String(value).trim();
    return cleaned !== "" && cleaned.toLowerCase() !== "n/a";
  };

  const pickAppointmentSortDate = (appointment) => {
    const candidate =
      appointment?.appointmentDateTimeUTC ||
      appointment?.start ||
      appointment?.createdAt ||
      appointment?.appointmentDate;

    const date = new Date(candidate);
    return Number.isNaN(date.getTime()) ? 0 : date.getTime();
  };

  const mergeAppointmentsForPatient = (current, incoming) => {
    if (!current) {
      return { ...incoming };
    }

    const merged = { ...current };

    Object.entries(incoming).forEach(([field, value]) => {
      if (!hasValue(merged[field]) && hasValue(value)) {
        merged[field] = value;
      }
    });

    const mergedName = String(merged.patientName || "").trim();
    const incomingName = String(incoming.patientName || "").trim();
    if (isPlaceholderName(mergedName) && hasValue(incomingName) && !isPlaceholderName(incomingName)) {
      merged.patientName = incomingName;
    }

    return merged;
  };

  const getPatientRenderKey = (patient, index) => {
    const stableBase =
      patient.key ||
      patient.id ||
      (patient.email && patient.email !== "N/A" ? patient.email : null) ||
      `${patient.firstName || "patient"}-${patient.lastName || "unknown"}`;

    // Keep key unique even when upstream data contains repeated identifiers.
    return `${stableBase}-${index}`;
  };

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const fetchDoctorPatients = async () => {
      try {
        if (typeof window === 'undefined') {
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

        // Fetch appointments for this doctor to get patients
        const appointmentsResult = await getAppointmentsByDoctor(doctorId);

        if (appointmentsResult.success) {
          // Group appointments by patient and merge sparse records to enrich demographics.
          const patientBuckets = new Map();
          
          // First pass: collect unique patients by stable id, then by email.
          appointmentsResult.appointments.forEach((appointment) => {
            const normalizedEmail = String(
              appointment.patientEmail || appointment.email || "",
            )
              .trim()
              .toLowerCase();

            const validPatientId =
              appointment.patientId &&
              !String(appointment.patientId).includes("@") &&
              !String(appointment.patientId).startsWith("patient_")
                ? String(appointment.patientId)
                : null;

            const patientKey =
              appointment.patientUserId ||
              normalizedEmail ||
              validPatientId;

            if (!patientKey) {
              return;
            }

            const existingBucket = patientBuckets.get(patientKey);
            if (!existingBucket) {
              patientBuckets.set(patientKey, {
                latest: appointment,
                merged: { ...appointment },
              });
              return;
            }

            const existingDate = pickAppointmentSortDate(existingBucket.latest);
            const incomingDate = pickAppointmentSortDate(appointment);
            const latestAppointment = incomingDate > existingDate ? appointment : existingBucket.latest;

            patientBuckets.set(patientKey, {
              latest: latestAppointment,
              merged: mergeAppointmentsForPatient(existingBucket.merged, appointment),
            });
          });

          // Second pass: resolve normalized patient snapshot for each unique patient
          const formattedPatients = await Promise.all(
            Array.from(patientBuckets.entries()).map(async ([patientKey, bucket]) => {
              const appointment = {
                ...bucket.merged,
                ...bucket.latest,
              };

              // Format appointment date
              const appointmentDate = new Date(appointment.appointmentDate || appointment.createdAt);
              const formattedDate = appointmentDate.toLocaleDateString('en-US', {
                day: 'numeric',
                month: 'short',
                year: 'numeric'
              });
              const formattedTime = appointment.appointmentTime || "12:00pm";
              const patientEmail = appointment.patientEmail || appointment.email || "";

              let snapshot = null;
              try {
                snapshot = await resolvePatientSnapshot({ appointmentData: appointment });
              } catch (error) {
                console.error("Error resolving patient snapshot:", error);
              }

              const appointmentNameParts = splitPatientName(appointment.patientName);
              const snapshotNameParts = splitPatientName(snapshot?.patientName || snapshot?.firstName);
              const emailNameParts = parseNameFromEmail(patientEmail || snapshot?.patientEmail || snapshot?.email);

              let firstName =
                appointment.patientFirstName ||
                appointment.firstName ||
                appointmentNameParts.firstName ||
                snapshotNameParts.firstName ||
                snapshot?.patientFirstName ||
                snapshot?.firstName ||
                emailNameParts.firstName ||
                "Patient";

              let lastName =
                appointment.patientLastName ||
                appointment.lastName ||
                appointmentNameParts.lastName ||
                snapshotNameParts.lastName ||
                snapshot?.patientLastName ||
                snapshot?.lastName ||
                emailNameParts.lastName ||
                "Name";

              if (isPlaceholderName(firstName) && !isPlaceholderName(emailNameParts.firstName)) {
                firstName = emailNameParts.firstName;
              }

              if (isPlaceholderName(lastName) && !isPlaceholderName(emailNameParts.lastName)) {
                lastName = emailNameParts.lastName;
              }

              return {
                id: appointment.id,
                key: patientKey,
                firstName,
                lastName,
                email: patientEmail || snapshot?.patientEmail || snapshot?.email || "N/A",
                gender: normalizeGender(
                  appointment.patientGender ||
                    appointment.gender ||
                    snapshot?.patientGender ||
                    snapshot?.gender,
                ),
                age:
                  appointment.patientAge ||
                  appointment.age ||
                  snapshot?.patientAge ||
                  snapshot?.age ||
                  "N/A",
                phone:
                  appointment.patientPhone ||
                  appointment.phoneNumber ||
                  appointment.phone ||
                  snapshot?.patientPhone ||
                  snapshot?.phoneNumber ||
                  "N/A",
                location:
                  appointment.patientAddress ||
                  appointment.patientLocation ||
                  appointment.address ||
                  appointment.location ||
                  snapshot?.patientAddress ||
                  snapshot?.patientLocation ||
                  snapshot?.address ||
                  appointment.country ||
                  "N/A",
                disease: appointment.reason || appointment.symptoms || appointment.disease || "General Consultation",
                appointmentDate: `${formattedDate} : ${formattedTime}`,
                status: appointment.status || "pending",
                lastAppointment: appointmentDate,
                profileImage: snapshot?.profileImage || null
              };
            })
          );

          setPatients(formattedPatients);
          setTotalPatients(formattedPatients.length);
        } else {
          console.error("Failed to fetch doctor patients:", appointmentsResult.error);
          setPatients([]);
          setTotalPatients(0);
        }
      } catch (error) {
        console.error("Error in fetchDoctorPatients:", error);
        setPatients([]);
        setTotalPatients(0);
      }

      setLoading(false);
    };

    if (mounted) {
      fetchDoctorPatients();
    }
  }, [mounted]);

  if (!mounted || loading) {
    return (
      <>
        <div style={{ marginBottom: "20px" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: "15px",
            }}
          >
            <div
              style={{
                fontSize: "18px",
                fontWeight: "600",
                color: "#333",
                ...styles.bold,
              }}
            >
              Loading Patients...
            </div>
          </div>
        </div>
      </>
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
          .patients-mobile-wrapper {
            padding: 0 !important;
          }
          
          body {
            overflow-x: hidden;
          }
          
          .patients-table {
            display: none !important;
          }
          
          .mobile-patients-view {
            display: block !important;
          }
          
          .mobile-patient-card {
            margin-bottom: 15px;
            padding: 16px;
            background: white;
            border-radius: 12px;
            box-shadow: 0 2px 8px rgba(0,0,0,0.08);
            transition: all 0.3s ease;
            border-left: 4px solid #8C181B;
          }
          
          .mobile-patient-card:hover {
            box-shadow: 0 4px 12px rgba(0,0,0,0.12);
            transform: translateY(-2px);
          }
          
          .mobile-patient-header {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            margin-bottom: 12px;
            padding-bottom: 10px;
            border-bottom: 2px solid #f0f0f0;
          }
          
          .mobile-patient-name {
            font-size: 17px;
            font-weight: 600;
            color: #333;
          }
          
          .mobile-patient-info-row {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 12px;
            margin-bottom: 10px;
          }
          
          .mobile-info-item {
            display: flex;
            flex-direction: column;
            gap: 4px;
          }
          
          .mobile-info-label {
            font-size: 11px;
            color: #666;
            text-transform: uppercase;
            font-weight: 600;
            letter-spacing: 0.5px;
          }
          
          .mobile-info-value {
            font-size: 13px;
            color: #333;
            font-weight: 500;
          }
          
          .mobile-disease-badge {
            background: linear-gradient(135deg, #8C181B 0%, #a52025 100%);
            color: white;
            padding: 8px 12px;
            border-radius: 8px;
            font-size: 12px;
            text-align: center;
            font-weight: 500;
            margin-top: 8px;
          }
          
          .mobile-appointment-badge {
            background: #e8f5e9;
            color: #2e7d32;
            padding: 6px 10px;
            border-radius: 6px;
            font-size: 11px;
            font-weight: 600;
            display: inline-block;
          }
        }
        
        @media (min-width: 993px) {
          .mobile-patients-view {
            display: none !important;
          }
          
          .mobile-patients-info-banner {
            display: none !important;
          }
        }
        
        .mobile-patients-view {
          display: none;
        }
        
        .mobile-patients-info-banner {
          display: none;
        }
        
        @media (max-width: 768px) {
          .patients-header {
            flex-direction: column !important;
            gap: 12px !important;
            align-items: flex-start !important;
          }
          
          .patients-header-actions {
            width: 100%;
            display: flex;
            justify-content: space-between;
            align-items: center;
          }
          
          .patients-header-title {
            font-size: 16px !important;
          }
          
          .filter-button {
            padding: 8px 12px !important;
            font-size: 13px !important;
          }
          
          .mobile-patient-card {
            padding: 14px !important;
          }
          
          .mobile-patient-name {
            font-size: 16px !important;
          }
          
          .mobile-patients-info-banner {
            display: block !important;
            background: linear-gradient(135deg, #8C181B 0%, #a52025 100%);
            color: white;
            padding: 10px 15px;
            border-radius: 8px;
            margin-bottom: 15px;
            font-size: 12px;
            text-align: center;
            box-shadow: 0 2px 6px rgba(140, 24, 27, 0.2);
          }
          
          .doctor-appointments-table-mobile {
            padding: 15px !important;
          }
        }
        
        @media (max-width: 576px) {
          .patients-header-title {
            font-size: 15px !important;
          }
          
          .filter-button {
            font-size: 12px !important;
            padding: 7px 10px !important;
          }
          
          .mobile-patient-card {
            padding: 12px !important;
          }
          
          .mobile-patient-name {
            font-size: 15px !important;
          }
          
          .mobile-patient-info-row {
            grid-template-columns: 1fr !important;
            gap: 10px !important;
          }
          
          .mobile-info-label {
            font-size: 10px !important;
          }
          
          .mobile-info-value {
            font-size: 12px !important;
          }
          
          .mobile-patients-info-banner {
            font-size: 11px !important;
            padding: 8px 12px !important;
          }
        }
        
        /* Smooth animations */
        .mobile-patient-card {
          animation: fadeInUp 0.3s ease-in;
        }
        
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
        }
      `}</style>
      {/* Patients Header Info */}
      <div className="patients-mobile-wrapper" style={{ marginBottom: "20px" }}>
        <div
          className="patients-header"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: "15px",
          }}
        >
          <div
            className="patients-header-title"
            style={{
              fontSize: "18px",
              fontWeight: "600",
              color: "#333",
              ...styles.bold,
            }}
          >
            Total Patients: <span style={{ color: "#8C181B" }}>{totalPatients}</span>
          </div>
          <div className="patients-header-actions" style={{ display: "flex", alignItems: "center", gap: "15px" }}>
            <button
              className="filter-button"
              style={{
                padding: "8px 15px",
                backgroundColor: "#f5f5f5",
                border: "1px solid #ddd",
                borderRadius: "6px",
                fontSize: "14px",
                display: "flex",
                alignItems: "center",
                gap: "5px",
                cursor: "pointer",
                ...styles.subheading,
              }}
            >
              Filter
              <Image
                src="/images/searchicon.svg"
                alt="Filter"
                width={14}
                height={14}
              />
            </button>
            <div
              style={{
                fontSize: "16px",
                color: "#666",
                ...styles.subheading,
              }}
            >
              Today
            </div>
          </div>
        </div>
        
        {/* Mobile Info Banner */}
        {patients.length > 0 && (
          <div className="mobile-patients-info-banner">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
              <span style={{ fontSize: '16px' }}>👥</span>
              <span>Scroll through patient cards</span>
            </div>
          </div>
        )}
      </div>

      {/* Patients Table */}
      <div style={styles.appointmentsTable} className="doctor-appointments-table-mobile">
        <div style={{ overflowX: "auto" }}>
          {patients.length === 0 ? (
            <div style={{ 
              padding: "40px 20px", 
              textAlign: "center",
              color: "#666",
              fontSize: "16px"
            }}>
              <p style={{ marginBottom: "10px" }}>No patients found for this doctor</p>
              <p style={{ fontSize: "14px", color: "#999" }}>
                Patients will appear here once appointments are scheduled
              </p>
            </div>
          ) : (
            <table
              className="table table-borderless patients-table"
              style={{ marginBottom: 0 }}
            >
              <thead>
                <tr style={{ borderBottom: "2px solid #f0f0f0" }}>
                  <th
                    style={{
                      fontSize: "14px",
                      fontWeight: "600",
                      color: "#333",
                      padding: "12px 8px",
                      ...styles.bold,
                    }}
                  >
                    F Name
                  </th>
                  <th
                    style={{
                      fontSize: "14px",
                      fontWeight: "600",
                      color: "#333",
                      padding: "12px 8px",
                      ...styles.bold,
                    }}
                  >
                    L Name
                  </th>
                  <th
                    style={{
                      fontSize: "14px",
                      fontWeight: "600",
                      color: "#333",
                      padding: "12px 8px",
                      ...styles.bold,
                    }}
                  >
                    Gender
                  </th>
                  <th
                    style={{
                      fontSize: "14px",
                      fontWeight: "600",
                      color: "#333",
                      padding: "12px 8px",
                      ...styles.bold,
                    }}
                  >
                    Age
                  </th>
                  <th
                    style={{
                      fontSize: "14px",
                      fontWeight: "600",
                      color: "#333",
                      padding: "12px 8px",
                      ...styles.bold,
                    }}
                  >
                    Phone
                  </th>
                  <th
                    style={{
                      fontSize: "14px",
                      fontWeight: "600",
                      color: "#333",
                      padding: "12px 8px",
                      ...styles.bold,
                    }}
                  >
                    Location
                  </th>
                  <th
                    style={{
                      fontSize: "14px",
                      fontWeight: "600",
                      color: "#333",
                      padding: "12px 8px",
                      ...styles.bold,
                    }}
                  >
                    Disease
                  </th>
                  <th
                    style={{
                      fontSize: "14px",
                      fontWeight: "600",
                      color: "#333",
                      padding: "12px 8px",
                      ...styles.bold,
                    }}
                  >
                    Appointment Date
                  </th>
                </tr>
              </thead>
              <tbody>
                {patients.map((patient, index) => (
                  <tr
                    key={getPatientRenderKey(patient, index)}
                    style={{
                      borderBottom: "1px solid #f8f8f8",
                    }}
                  >
                    <td
                      style={{
                        fontSize: "14px",
                        color: "#333",
                        padding: "15px 8px",
                        ...styles.subheading,
                      }}
                    >
                      {patient.firstName}
                    </td>
                    <td
                      style={{
                        fontSize: "14px",
                        color: "#333",
                        padding: "15px 8px",
                        ...styles.subheading,
                      }}
                    >
                      {patient.lastName}
                    </td>
                    <td
                      style={{
                        fontSize: "14px",
                        color: "#333",
                        padding: "15px 8px",
                        ...styles.subheading,
                      }}
                    >
                      {patient.gender}
                    </td>
                    <td
                      style={{
                        fontSize: "14px",
                        color: "#333",
                        padding: "15px 8px",
                        ...styles.subheading,
                      }}
                    >
                      {patient.age} {patient.age !== "N/A" ? "Years" : ""}
                    </td>
                    <td
                      style={{
                        fontSize: "14px",
                        color: "#333",
                        padding: "15px 8px",
                        ...styles.subheading,
                      }}
                    >
                      {patient.phone}
                    </td>
                    <td
                      style={{
                        fontSize: "14px",
                        color: "#333",
                        padding: "15px 8px",
                        ...styles.subheading,
                      }}
                    >
                      {patient.location}
                    </td>
                    <td
                      style={{
                        fontSize: "14px",
                        color: "#333",
                        padding: "15px 8px",
                        ...styles.subheading,
                      }}
                    >
                      {patient.disease}
                    </td>
                    <td
                      style={{
                        fontSize: "14px",
                        color: "#333",
                        padding: "15px 8px",
                        ...styles.subheading,
                      }}
                    >
                      {patient.appointmentDate}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          
          {/* Mobile Card View - Only visible on mobile/tablet */}
          {patients.length > 0 && (
            <div className="mobile-patients-view" style={{ display: 'none' }}>
              {patients.map((patient, index) => (
                <div key={getPatientRenderKey(patient, index)} className="mobile-patient-card">
                  <div className="mobile-patient-header">
                    <div>
                      <div className="mobile-patient-name">
                        {patient.firstName} {patient.lastName}
                      </div>
                      <div className="mobile-appointment-badge" style={{ marginTop: '6px' }}>
                        📅 {patient.appointmentDate}
                      </div>
                    </div>
                    <div style={{
                      width: '50px',
                      height: '50px',
                      borderRadius: '50%',
                      backgroundColor: '#8C181B',
                      color: 'white',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '20px',
                      fontWeight: '600'
                    }}>
                      {patient.firstName.charAt(0)}{patient.lastName.charAt(0)}
                    </div>
                  </div>

                  <div className="mobile-patient-info-row">
                    <div className="mobile-info-item">
                      <div className="mobile-info-label">Gender</div>
                      <div className="mobile-info-value">
                        {patient.gender === 'Male' ? '👨' : patient.gender === 'Female' ? '👩' : '⚧'} {patient.gender}
                      </div>
                    </div>
                    <div className="mobile-info-item">
                      <div className="mobile-info-label">Age</div>
                      <div className="mobile-info-value">
                        {patient.age} {patient.age !== "N/A" ? "Years" : ""}
                      </div>
                    </div>
                  </div>

                  <div className="mobile-patient-info-row">
                    <div className="mobile-info-item">
                      <div className="mobile-info-label">Phone</div>
                      <div className="mobile-info-value">
                        📞 {patient.phone}
                      </div>
                    </div>
                    <div className="mobile-info-item">
                      <div className="mobile-info-label">Location</div>
                      <div className="mobile-info-value">
                        📍 {patient.location}
                      </div>
                    </div>
                  </div>

                  <div className="mobile-disease-badge">
                    🏥 {patient.disease}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
};

export default Patients;