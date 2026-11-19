"use client";
import React, { useState, useEffect } from "react";
import { jsPDF } from "jspdf";
import { loadMedcrossingLogo } from "../../lib/pdfLogo";
import {
  SIGNATURE_CLEARANCE,
  drawSignatureArea,
  getDoctorSignature,
} from "../../lib/pdfSignature";

// Medication notes are shown to doctors as prescriptions. Older notes were saved
// with the default title "Medication Note", so that default is relabelled while
// a title the doctor typed themselves is kept.
const getNoteTypeLabel = (type) => (type === "medication" ? "prescription" : type);

const getNoteTitle = (note = {}) => {
  const title = String(note.title || "").trim();
  if (note.type === "medication") {
    return !title || title.toLowerCase() === "medication note" ? "Prescription Note" : title;
  }
  if (title) return title;
  const type = String(note.type || "");
  return `${type.charAt(0).toUpperCase() + type.slice(1)} Note`;
};

const Notes = ({ styles }) => {
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [showAddNotesModal, setShowAddNotesModal] = useState(false);
  const [showViewNotesModal, setShowViewNotesModal] = useState(false);
  const [showEditNotesModal, setShowEditNotesModal] = useState(false);
  const [selectedNoteForView, setSelectedNoteForView] = useState(null);
  const [editingNote, setEditingNote] = useState(null);
  const [newNote, setNewNote] = useState({
    title: "",
    content: "",
    type: "consultation",
    date: new Date().toISOString().split("T")[0],
    // Medical specific fields
    medicationName: "",
    dosage: "",
    duration: "",
    frequency: "",
    instructions: "",
    diagnosis: "",
    symptoms: "",
    vitalSigns: "",
    labResults: "",
    followUpDate: "",
    notes: "",
  });
  const [doctorData, setDoctorData] = useState(null);

  useEffect(() => {
    loadDoctorData();
    loadPatients();
  }, []);

  const loadDoctorData = () => {
    const userData = localStorage.getItem("userData");
    if (userData) {
      setDoctorData(JSON.parse(userData));
    }
  };

  const normalizeIdentifier = (value) => String(value || "").trim();
  const isEmailIdentifier = (value) => normalizeIdentifier(value).includes("@");

  const resolvePatientUserId = (patient = {}) => {
    const candidates = [
      patient.patientUserId,
      patient.id,
      patient.patientId,
      patient.originalId,
      patient.userId,
    ];

    for (const candidate of candidates) {
      const normalized = normalizeIdentifier(candidate);
      if (
        normalized &&
        !isEmailIdentifier(normalized) &&
        !normalized.startsWith("patient_")
      ) {
        return normalized;
      }
    }

    return null;
  };

  const buildPatientIdentityKey = (patient = {}) => {
    const resolvedUserId = resolvePatientUserId(patient);
    if (resolvedUserId) {
      return `uid:${resolvedUserId}`;
    }

    const email = normalizeIdentifier(
      patient.email || patient.patientEmail || patient.originalId,
    ).toLowerCase();
    if (email && email.includes("@")) {
      return `email:${email}`;
    }

    const fallback = normalizeIdentifier(
      patient.originalId || patient.id || patient.patientId,
    );
    return fallback ? `raw:${fallback}` : "raw:unknown";
  };

  const loadPatients = async () => {
    try {
      // Get current doctor data if not available
      let currentDoctorData = doctorData;
      if (!currentDoctorData?.uid) {
        const userData = localStorage.getItem("userData");
        if (userData) {
          currentDoctorData = JSON.parse(userData);
          setDoctorData(currentDoctorData);
        }
      }

      if (!currentDoctorData?.uid) {
        setLoading(false);
        return;
      }


      const { collection, doc, getDoc, getDocs, limit, query, where } = await import(
        "firebase/firestore"
      );
      const { db } = await import("../../lib/firebase");

      // Get appointments for this doctor
      const appointmentsRef = collection(db, "appointments");
      const appointmentsQuery = query(
        appointmentsRef,
        where("doctorId", "==", currentDoctorData.uid),
      );
      const appointmentsSnap = await getDocs(appointmentsQuery);


      const patientIds = new Set();
      const patientAppointments = {};
      const patientEmails = new Set();

      appointmentsSnap.forEach((appointmentDoc) => {
        const appointmentData = appointmentDoc.data();

        // Try multiple ways to get patient identifier
        const patientId = normalizeIdentifier(
          appointmentData.patientUserId ||
            appointmentData.patientId ||
            appointmentData.userId ||
            appointmentData.patientUID,
        );

        const patientEmail = normalizeIdentifier(
          appointmentData.patientEmail || appointmentData.email,
        ).toLowerCase();

        if (patientId) {
          patientIds.add(patientId);
          if (!patientAppointments[patientId]) {
            patientAppointments[patientId] = [];
          }
          patientAppointments[patientId].push({
            id: appointmentDoc.id,
            ...appointmentData,
          });
        }

        if (patientEmail) {
          patientEmails.add(patientEmail);
          if (!patientAppointments[patientEmail]) {
            patientAppointments[patientEmail] = [];
          }
          patientAppointments[patientEmail].push({
            id: appointmentDoc.id,
            ...appointmentData,
          });
        }
      });


      const patientsWithNotes = [];
      const processedIdentifiers = new Set();
      const seenResolvedPatients = new Set();

      // Combine patient IDs and emails for processing
      const allPatientIdentifiers = [...patientIds, ...patientEmails];

      // Get patient data and their notes
      for (const rawPatientIdentifier of allPatientIdentifiers) {
        const patientIdentifier = normalizeIdentifier(rawPatientIdentifier);
        if (!patientIdentifier || processedIdentifiers.has(patientIdentifier)) {
          continue;
        }
        processedIdentifiers.add(patientIdentifier);

        try {
          const appointmentsFromIdentifier = patientAppointments[patientIdentifier] || [];

          // Resolve user by UID first, then email for legacy appointments.
          let userData = null;
          if (isEmailIdentifier(patientIdentifier)) {
            const usersRef = collection(db, "users");
            const userByEmailQuery = query(
              usersRef,
              where("email", "==", patientIdentifier.toLowerCase()),
              limit(1),
            );
            const userByEmailSnap = await getDocs(userByEmailQuery);
            if (!userByEmailSnap.empty) {
              userData = userByEmailSnap.docs[0].data();
            }
          } else {
            const userRef = doc(db, "users", patientIdentifier);
            const userSnap = await getDoc(userRef);
            if (userSnap.exists()) {
              userData = userSnap.data();
            }
          }

          const candidatePatientUserId = normalizeIdentifier(
            userData?.uid ||
              userData?.id ||
              appointmentsFromIdentifier[0]?.patientUserId ||
              appointmentsFromIdentifier[0]?.patientId ||
              appointmentsFromIdentifier[0]?.userId,
          );
          const resolvedPatientUserId =
            candidatePatientUserId &&
            !isEmailIdentifier(candidatePatientUserId) &&
            !candidatePatientUserId.startsWith("patient_")
              ? candidatePatientUserId
              : "";

          const resolvedPatientEmail = normalizeIdentifier(
            userData?.email ||
              appointmentsFromIdentifier[0]?.patientEmail ||
              appointmentsFromIdentifier[0]?.email,
          ).toLowerCase();

          const dedupeKey = resolvedPatientUserId
            ? `uid:${resolvedPatientUserId}`
            : resolvedPatientEmail
              ? `email:${resolvedPatientEmail}`
              : `raw:${patientIdentifier}`;
          if (seenResolvedPatients.has(dedupeKey)) {
            continue;
          }
          seenResolvedPatients.add(dedupeKey);

          // Get patient notes - search by multiple possible identifiers
          const notesRef = collection(db, "patientNotes");
          const notesById = new Map();

          const noteIdentifiers = new Set();
          if (patientIdentifier) noteIdentifiers.add(patientIdentifier);
          if (resolvedPatientUserId) noteIdentifiers.add(resolvedPatientUserId);

          const noteEmails = new Set();
          if (resolvedPatientEmail) noteEmails.add(resolvedPatientEmail);
          if (isEmailIdentifier(patientIdentifier)) {
            noteEmails.add(patientIdentifier.toLowerCase());
          }

          for (const identifier of noteIdentifiers) {
            const notesQuery = query(
              notesRef,
              where("patientId", "==", identifier),
              where("doctorId", "==", currentDoctorData.uid),
            );
            const notesSnap = await getDocs(notesQuery);
            notesSnap.forEach((noteDoc) => {
              notesById.set(noteDoc.id, { id: noteDoc.id, ...noteDoc.data() });
            });
          }

          if (resolvedPatientUserId) {
            const notesByUserIdQuery = query(
              notesRef,
              where("patientUserId", "==", resolvedPatientUserId),
              where("doctorId", "==", currentDoctorData.uid),
            );
            const notesByUserIdSnap = await getDocs(notesByUserIdQuery);
            notesByUserIdSnap.forEach((noteDoc) => {
              notesById.set(noteDoc.id, { id: noteDoc.id, ...noteDoc.data() });
            });
          }

          for (const email of noteEmails) {
            const emailNotesQuery = query(
              notesRef,
              where("patientEmail", "==", email),
              where("doctorId", "==", currentDoctorData.uid),
            );
            const emailNotesSnap = await getDocs(emailNotesQuery);
            emailNotesSnap.forEach((noteDoc) => {
              notesById.set(noteDoc.id, { id: noteDoc.id, ...noteDoc.data() });
            });
          }

          const patientNotes = [];
          const medications = [];
          notesById.forEach((noteData) => {
            if (noteData.type === "medication") {
              medications.push(noteData);
            } else {
              patientNotes.push(noteData);
            }
          });

          let patientName = "Unknown Patient";
          let age = "N/A";
          let gender = "N/A";
          let patientEmail = null;
          let actualPatientId = patientIdentifier;

          if (userData) {
            patientName =
              userData.fullName ||
              `${userData.firstName || ""} ${userData.lastName || ""}`.trim();
            age = userData.age || "N/A";
            gender = userData.gender || "N/A";
            patientEmail = userData.email || resolvedPatientEmail || null;
            actualPatientId = userData.uid || userData.id || patientIdentifier;
          } else {
            // Get from appointment data
            const appointments = appointmentsFromIdentifier;
            if (appointments.length > 0) {
              const latestAppointment = appointments[0];
              patientName =
                latestAppointment.patientName ||
                latestAppointment.name ||
                `${latestAppointment.firstName || ""} ${latestAppointment.lastName || ""}`.trim();
              age = latestAppointment.patientAge || latestAppointment.age || "N/A";
              gender = latestAppointment.patientGender || latestAppointment.gender || "N/A";
              patientEmail = latestAppointment.patientEmail || latestAppointment.email || resolvedPatientEmail || null;
              actualPatientId =
                latestAppointment.patientUserId ||
                latestAppointment.patientId ||
                latestAppointment.userId ||
                patientIdentifier;
            }
          }

          patientsWithNotes.push({
            id: actualPatientId,
            patientUserId: resolvedPatientUserId || null,
            patientId: actualPatientId,
            originalId: patientIdentifier,
            name: patientName,
            age: age,
            gender: gender,
            email: patientEmail,
            notes: patientNotes.length > 0 ? patientNotes : [],
            medications: medications.length > 0 ? medications : [],
            allNotes: [...patientNotes, ...medications],
            hasNotification: patientNotes.length > 0 || medications.length > 0,
            appointments: appointmentsFromIdentifier,
          });
        } catch (error) {
          console.error("Error loading patient data for:", patientIdentifier, error);
        }
      }

      setPatients(patientsWithNotes);
      setLoading(false);
    } catch (error) {
      console.error("Error loading patients:", error);
      setLoading(false);
    }
  };

  // Remove the dependency-based useEffect since we handle doctor loading inside loadPatients
  // This prevents the infinite loop and ensures proper loading

  const filteredPatients = patients.filter((patient) =>
    patient.name.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const handleAddNotes = (patient) => {
    setSelectedPatient(patient);
    setShowAddNotesModal(true);
    setNewNote({
      title: "",
      content: "",
      type: "consultation",
      date: new Date().toISOString().split("T")[0],
      medicationName: "",
      dosage: "",
      duration: "",
      frequency: "",
      instructions: "",
      diagnosis: "",
      symptoms: "",
      vitalSigns: "",
      labResults: "",
      followUpDate: "",
      notes: "",
    });
  };

  const handleViewNotes = (patient) => {
    setSelectedPatient(patient);
    setShowViewNotesModal(true);
  };

  // Builds the prescription PDF. Used both for downloading and for the copy that
  // is emailed to the patient, so they are always identical.
  const buildPrescriptionPdf = async (note, patient, { silent = false } = {}) => {
    const pdf = new jsPDF();
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const margin = 16;
    const contentWidth = pageWidth - margin * 2;
    const burgundy = [140, 24, 27];
    const dark = [30, 30, 30];
    let y = 18;

    let logoData;
    try {
      logoData = await loadMedcrossingLogo();
    } catch (error) {
      console.error("Unable to load the MedCrossing logo for the prescription PDF:", error);
      if (!silent) {
        alert("The prescription PDF could not be created because the MedCrossing logo could not be loaded.");
      }
      return null;
    }

    // The signature is generated from the same doctor name printed on the PDF.
    const signature = await getDoctorSignature(
      note.doctorName || doctorData?.displayName || "Doctor",
    );

    pdf.addImage(logoData, "PNG", pageWidth / 2 - 38, 5, 76, 21);
    pdf.setTextColor(...dark);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);
    pdf.text("www.medcrossing.com", pageWidth / 2, 29, { align: "center" });
    if (doctorData?.phone || doctorData?.phoneNumber) {
      pdf.text(
        `Tel: ${doctorData.phone || doctorData.phoneNumber}`,
        pageWidth - margin,
        29,
        { align: "right" },
      );
    }

    pdf.setDrawColor(...burgundy);
    pdf.setLineWidth(0.8);
    pdf.line(0, 34, pageWidth, 34);
    y = 47;

    pdf.setTextColor(...dark);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(12);
    pdf.text("DOCTOR & PATIENT DETAILS", margin, y);
    y += 8;

    const detailRow = (label, value) => {
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(10);
      pdf.text(`${label}:`, margin, y);
      const labelWidth = pdf.getTextWidth(`${label}: `);
      pdf.text(value || "Not specified", margin + labelWidth + 2, y);
      pdf.setDrawColor(140, 140, 140);
      pdf.setLineWidth(0.25);
      pdf.line(margin + labelWidth + 1, y + 2, pageWidth - margin, y + 2);
      y += 8;
    };

    detailRow("Doctor's Name", note.doctorName || doctorData?.displayName || "Doctor");
    detailRow("Patient's Name", patient.name || "Unknown Patient");
    detailRow("Gender", patient.gender || "Not specified");
    y += 7;

    // Keep the watermark behind the readable prescription content.
    pdf.setTextColor(238, 238, 238);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(74);
    pdf.text("Rx", pageWidth / 2, 144, { align: "center" });

    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(31);
    pdf.setTextColor(...burgundy);
    pdf.text("Rx", margin, y);
    y += 13;

    pdf.setFontSize(12);
    pdf.setTextColor(...dark);
    pdf.text("Medication Prescribed:", margin, y);
    y += 8;
    pdf.setFont("helvetica", "bold");
    pdf.text(note.medicationName || "Medication", margin, y);
    y += 8;

    const medicationValueX = margin + 48;
    [
      ["Dosage", note.dosage],
      ["Frequency", note.frequency],
      ["Duration", note.duration],
    ].forEach(([label, value]) => {
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(10);
      pdf.text(`${label}:`, margin + 10, y);
      pdf.text(value || "Not specified", medicationValueX, y);
      pdf.setDrawColor(160, 160, 160);
      pdf.setLineWidth(0.2);
      pdf.line(medicationValueX - 1, y + 2, medicationValueX + 72, y + 2);
      y += 6;
    });

    const instructionLines = pdf.splitTextToSize(
      `Instructions: ${note.instructions || "Follow the directions provided by your doctor."}`,
      contentWidth,
    );
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(10);
    pdf.text(instructionLines, margin, y + 1);
    y += instructionLines.length * 4.5 + 12;

    const noteLines = pdf.splitTextToSize(
      note.content || "This is the prescription provided for your treatment plan.",
      contentWidth - 4,
    );
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(12);
    pdf.setTextColor(...dark);
    pdf.text("Important Notes", margin, y);
    y += 8;
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(10);

    // Continue long notes on a new page rather than running into the signature.
    const footerY = pageHeight - 33;
    const contentLimit = footerY - SIGNATURE_CLEARANCE;
    noteLines.forEach((line) => {
      if (y > contentLimit) {
        pdf.addPage();
        y = 25;
        pdf.setFont("helvetica", "normal");
        pdf.setFontSize(10);
        pdf.setTextColor(...dark);
      }
      pdf.text(line, margin + 4, y);
      y += 4.5;
    });

    pdf.setDrawColor(...burgundy);
    pdf.setLineWidth(0.5);
    pdf.line(margin, footerY, pageWidth - margin, footerY);
    pdf.setTextColor(...dark);
    pdf.setFontSize(9);
    pdf.text(`Date issued: ${note.date || new Date().toISOString().split("T")[0]}`, margin, footerY + 8);
    if (!drawSignatureArea(pdf, signature, { right: pageWidth - margin, footerY })) {
      pdf.text("Doctor's Signature: __________________", pageWidth - margin, footerY + 8, {
        align: "right",
      });
    }
    pdf.text("Valid for 14 days from date of issue", pageWidth - margin, pageHeight - 14, {
      align: "right",
    });

    const patientName = (patient.name || "patient").replace(/\s+/g, "_");
    return { pdf, fileName: `Prescription_${patientName}_${note.date || "today"}.pdf` };
  };

  const downloadPrescription = async (note, patient) => {
    const built = await buildPrescriptionPdf(note, patient);
    if (built) built.pdf.save(built.fileName);
  };

  // Emails the saved prescription (with the same PDF attached) to the patient.
  // The server checks that the signed-in doctor wrote it and picks the recipient
  // itself. Never throws: the prescription is already saved and visible to the
  // patient in their dashboard.
  const emailPrescriptionToPatient = async (prescriptionId, note, patient) => {
    try {
      const { auth } = await import("../../lib/firebase");
      const token = await auth.currentUser?.getIdToken();
      if (!token) return { success: false, error: "You are signed out." };

      let pdfBase64 = "";
      let fileName = "";
      try {
        const built = await buildPrescriptionPdf(note, patient, { silent: true });
        if (built) {
          pdfBase64 = built.pdf.output("datauristring").split(",")[1] || "";
          fileName = built.fileName;
        }
      } catch (error) {
        console.error("Could not attach the prescription PDF to the email:", error);
      }

      const response = await fetch("/api/prescriptions/email", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ prescriptionId, pdfBase64, fileName }),
      });
      const result = await response.json().catch(() => ({}));
      return response.ok && result.success
        ? { success: true, sentTo: result.sentTo }
        : { success: false, code: result.code, error: result.error || "The email could not be sent." };
    } catch (error) {
      console.error("Error emailing prescription:", error);
      return { success: false, error: "The email could not be sent." };
    }
  };

  const handleEditNote = (note, patient) => {
    setSelectedPatient(patient);
    setEditingNote(note);

    // Parse the content back to individual fields if it's a structured note
    const editNote = {
      id: note.id,
      title: note.type === "medication" ? getNoteTitle(note) : note.title || "",
      content: note.content || "",
      type: note.type || "consultation",
      date: note.date || new Date().toISOString().split("T")[0],
      medicationName: note.medicationName || "",
      dosage: note.dosage || "",
      duration: note.duration || "",
      frequency: note.frequency || "",
      instructions: note.instructions || "",
      diagnosis: note.diagnosis || "",
      symptoms: note.symptoms || "",
      vitalSigns: note.vitalSigns || "",
      labResults: note.labResults || "",
      followUpDate: note.followUpDate || "",
      notes: note.notes || "",
    };

    setNewNote(editNote);
    setShowEditNotesModal(true);
  };

  const saveNote = async () => {
    try {
      if (
        !newNote.content.trim() &&
        !newNote.medicationName.trim() &&
        !newNote.diagnosis.trim()
      ) {
        alert(
          "Please enter at least some note content, medication name, or diagnosis.",
        );
        return;
      }

      // Show loading state
      const saveButton = document.querySelector('.save-note-button');
      if (saveButton) {
        saveButton.disabled = true;
        saveButton.textContent = 'Saving...';
      }

      if (!selectedPatient) return;

      const { collection, addDoc, doc, updateDoc } = await import(
        "firebase/firestore"
      );
      const { db } = await import("../../lib/firebase");

      // Build comprehensive note content based on type
      let compiledContent = newNote.content.trim();

      if (newNote.type === "medication") {
        const medicationDetails = [];
        if (newNote.medicationName)
          medicationDetails.push(`Medication: ${newNote.medicationName}`);
        if (newNote.dosage) medicationDetails.push(`Dosage: ${newNote.dosage}`);
        if (newNote.frequency)
          medicationDetails.push(`Frequency: ${newNote.frequency}`);
        if (newNote.duration)
          medicationDetails.push(`Duration: ${newNote.duration}`);
        if (newNote.instructions)
          medicationDetails.push(`Instructions: ${newNote.instructions}`);

        if (medicationDetails.length > 0) {
          compiledContent =
            medicationDetails.join(" | ") +
            (compiledContent ? ` | Notes: ${compiledContent}` : "");
        }
      } else if (newNote.type === "consultation") {
        const consultationDetails = [];
        if (newNote.diagnosis)
          consultationDetails.push(`Diagnosis: ${newNote.diagnosis}`);
        if (newNote.symptoms)
          consultationDetails.push(`Symptoms: ${newNote.symptoms}`);
        if (newNote.vitalSigns)
          consultationDetails.push(`Vital Signs: ${newNote.vitalSigns}`);
        if (newNote.labResults)
          consultationDetails.push(`Lab Results: ${newNote.labResults}`);

        if (consultationDetails.length > 0) {
          compiledContent =
            consultationDetails.join(" | ") +
            (compiledContent ? ` | Additional Notes: ${compiledContent}` : "");
        }
      } else if (newNote.type === "followup") {
        if (newNote.followUpDate) {
          compiledContent =
            `Follow-up Date: ${newNote.followUpDate}` +
            (compiledContent ? ` | Notes: ${compiledContent}` : "");
        }
      }

      const canonicalPatientUserId = resolvePatientUserId(selectedPatient);
      const canonicalPatientEmail = normalizeIdentifier(
        selectedPatient.email || selectedPatient.patientEmail,
      ).toLowerCase();
      const patientIdentifier =
        canonicalPatientUserId ||
        canonicalPatientEmail ||
        normalizeIdentifier(selectedPatient.id || selectedPatient.patientId);

      if (!patientIdentifier) {
        alert("Unable to identify patient. Please refresh and try again.");
        return;
      }


      const noteData = {
        patientUserId: canonicalPatientUserId,
        patientId: patientIdentifier,
        patientEmail: canonicalPatientEmail || null,
        patientName: selectedPatient.name || "Unknown Patient", // Store patient name for easy reference
        doctorId: doctorData.uid,
        doctorName:
          doctorData.fullName ||
          `${doctorData.firstName} ${doctorData.lastName}`,
        title:
          newNote.title.trim() || getNoteTitle(newNote),
        content: compiledContent || "No additional notes",
        type: newNote.type,
        date: newNote.date,
        // Store individual fields for future reference
        medicationName: newNote.medicationName,
        dosage: newNote.dosage,
        frequency: newNote.frequency,
        duration: newNote.duration,
        instructions: newNote.instructions,
        diagnosis: newNote.diagnosis,
        symptoms: newNote.symptoms,
        vitalSigns: newNote.vitalSigns,
        labResults: newNote.labResults,
        followUpDate: newNote.followUpDate,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      if (showEditNotesModal && editingNote?.id) {
        // Update existing note (createdAt is kept: it links the note to the
        // prescription copy shown on the patient's dashboard)
        const noteRef = doc(db, "patientNotes", editingNote.id);
        await updateDoc(noteRef, {
          ...noteData,
          createdAt: editingNote.createdAt || noteData.createdAt,
          updatedAt: new Date().toISOString(),
        });

        if (editingNote.type === "medication" && newNote.type === "medication" && editingNote.createdAt) {
          try {
            const { getDocs, query, where } = await import("firebase/firestore");
            const copies = await getDocs(
              query(
                collection(db, "doctornoteshistory"),
                where("doctorId", "==", doctorData.uid),
                where("createdAt", "==", editingNote.createdAt),
              ),
            );
            await Promise.all(
              copies.docs.map((copy) =>
                updateDoc(copy.ref, {
                  title: noteData.title || "Prescription",
                  medications: [
                    {
                      id: editingNote.createdAt,
                      medicationName: noteData.medicationName,
                      dosage: noteData.dosage,
                      frequency: noteData.frequency,
                      duration: noteData.duration,
                      instructions: noteData.instructions,
                    },
                  ],
                  treatmentPlan: noteData.content || "",
                  date: noteData.date,
                  updatedAt: new Date().toISOString(),
                }),
              ),
            );
          } catch (error) {
            console.error("Could not update the prescription on the patient dashboard:", error);
          }
        }

        setShowEditNotesModal(false);
        setEditingNote(null);
        alert("Note updated successfully!");
      } else {
        // Create new note
        await addDoc(collection(db, "patientNotes"), noteData);

        if (newNote.type === "medication") {
          const prescriptionData = {
            patientUserId: canonicalPatientUserId || null,
            patientId: patientIdentifier,
            patientEmail: canonicalPatientEmail || null,
            patientName: selectedPatient.name || "Unknown Patient",
            doctorId: doctorData.uid,
            doctorName:
              doctorData.firstName && doctorData.lastName
                ? `Dr. ${doctorData.firstName} ${doctorData.lastName}`
                : doctorData.fullName ||
                  doctorData.displayName ||
                  doctorData.name ||
                  (doctorData.email
                    ? `Dr. ${doctorData.email.split("@")[0]}`
                    : "Doctor"),
            doctorEmail: doctorData.email || "",
            doctorPhone: doctorData.phone || doctorData.phoneNumber || "",
            doctorSpecialization:
              doctorData.specialization ||
              doctorData.specialty ||
              "General Physician",
            title: noteData.title || "Prescription",
            recordType: "prescription",
            source: "doctor_notes_section",
            medications: [
              {
                id: noteData.createdAt,
                medicationName: noteData.medicationName,
                dosage: noteData.dosage,
                frequency: noteData.frequency,
                duration: noteData.duration,
                instructions: noteData.instructions,
              },
            ],
            treatmentPlan: noteData.content || "",
            createdAt: noteData.createdAt,
            dateAdded: noteData.createdAt,
            date: noteData.date,
          };

          const prescriptionRef = await addDoc(
            collection(db, "doctornoteshistory"),
            prescriptionData,
          );
          setShowAddNotesModal(false);

          const emailResult = await emailPrescriptionToPatient(
            prescriptionRef.id,
            { ...noteData, doctorName: prescriptionData.doctorName },
            selectedPatient,
          );
          if (emailResult.success) {
            alert(`Prescription saved. It is now on the patient's dashboard and was emailed to ${emailResult.sentTo}.`);
          } else {
            alert(
              `Prescription saved and sent to the patient's dashboard, but the email could not be sent: ${emailResult.error}`,
            );
          }
        } else {
          setShowAddNotesModal(false);
          alert("Note saved successfully!");
        }
      }

      // Refresh patients data
      await loadPatients();

      // Close modal and reset
      setSelectedPatient(null);

      // Reset form
      setNewNote({
        title: "",
        content: "",
        type: "consultation",
        date: new Date().toISOString().split("T")[0],
        medicationName: "",
        dosage: "",
        duration: "",
        frequency: "",
        instructions: "",
        diagnosis: "",
        symptoms: "",
        vitalSigns: "",
        labResults: "",
        followUpDate: "",
        notes: "",
      });
    } catch (error) {
      console.error("Error saving note:", error);
      alert("Error saving note. Please try again.");
    }
  };

  const handleAddToHealthRecord = async (patient) => {
    try {
      const { addDoc, collection, doc, getDocs, query, where, updateDoc } = await import(
        "firebase/firestore"
      );
      const { db } = await import("../../lib/firebase");

      const patientUserId = resolvePatientUserId(patient);
      const patientEmail = normalizeIdentifier(
        patient.email || patient.patientEmail,
      ).toLowerCase();
      const fallbackPatientIdentifier = normalizeIdentifier(
        patient.id || patient.patientId || patient.originalId,
      );
      const patientIdentifier =
        patientUserId || patientEmail || fallbackPatientIdentifier;

      if (!patientIdentifier) {
        alert("Unable to identify patient for health record.");
        return;
      }



      // Gather notes via canonical and legacy identifiers during migration window.
      const notesRef = collection(db, "patientNotes");
      const noteDocsById = new Map();

      const noteIdCandidates = new Set();
      if (patientUserId) noteIdCandidates.add(patientUserId);
      if (fallbackPatientIdentifier) noteIdCandidates.add(fallbackPatientIdentifier);

      for (const idCandidate of noteIdCandidates) {
        const notesQuery = query(
          notesRef,
          where("patientId", "==", idCandidate),
          where("doctorId", "==", doctorData.uid),
        );
        const notesSnap = await getDocs(notesQuery);
        notesSnap.forEach((noteDoc) => {
          noteDocsById.set(noteDoc.id, { id: noteDoc.id, ...noteDoc.data() });
        });
      }

      if (patientUserId) {
        const notesByUserIdQuery = query(
          notesRef,
          where("patientUserId", "==", patientUserId),
          where("doctorId", "==", doctorData.uid),
        );
        const notesByUserIdSnap = await getDocs(notesByUserIdQuery);
        notesByUserIdSnap.forEach((noteDoc) => {
          noteDocsById.set(noteDoc.id, { id: noteDoc.id, ...noteDoc.data() });
        });
      }

      if (patientEmail) {
        const emailNotesQuery = query(
          notesRef,
          where("patientEmail", "==", patientEmail),
          where("doctorId", "==", doctorData.uid),
        );
        const emailNotesSnap = await getDocs(emailNotesQuery);
        emailNotesSnap.forEach((noteDoc) => {
          noteDocsById.set(noteDoc.id, { id: noteDoc.id, ...noteDoc.data() });
        });

        const legacyEmailIdQuery = query(
          notesRef,
          where("patientId", "==", patientEmail),
          where("doctorId", "==", doctorData.uid),
        );
        const legacyEmailIdSnap = await getDocs(legacyEmailIdQuery);
        legacyEmailIdSnap.forEach((noteDoc) => {
          noteDocsById.set(noteDoc.id, { id: noteDoc.id, ...noteDoc.data() });
        });
      }

      const allNotes = Array.from(noteDocsById.values());

      if (allNotes.length === 0) {
        alert("No notes found to add to health record.");
        return;
      }

      // Helper function to safely get string values
      const safeString = (value) => value || "";

      // Separate notes by type
      const consultationNotes = allNotes.filter(
        (note) => note.type === "consultation",
      );
      const medicationNotes = allNotes.filter(
        (note) => note.type === "medication",
      );
      const followupNotes = allNotes.filter((note) => note.type === "followup");
      const generalNotes = allNotes.filter((note) => note.type === "general");

      // Create treatment plan summary
      const treatmentPlan = allNotes
        .map((note) => {
          if (note.type === "medication") {
            return `Medication Note: Medication: ${safeString(note.medicationName)} | Dosage: ${safeString(note.dosage)} | Frequency: ${safeString(note.frequency)} | Duration: ${safeString(note.duration)} | Instructions: ${safeString(note.instructions)}`;
          } else if (note.type === "consultation") {
            return `Consultation Note: ${safeString(note.content)} | Diagnosis: ${safeString(note.diagnosis)}`;
          } else if (note.type === "followup") {
            return `Follow-up Note: ${safeString(note.content)} | Follow-up Date: ${safeString(note.followUpDate)}`;
          } else {
            return `General Note: ${safeString(note.content)}`;
          }
        })
        .join(" | ");

      // Check if health record already exists for this patient and doctor
      const doctorNotesHistoryRef = collection(db, "doctornoteshistory");
      const existingQueries = [];

      if (patientUserId) {
        existingQueries.push(
          query(
            doctorNotesHistoryRef,
            where("patientUserId", "==", patientUserId),
            where("doctorId", "==", doctorData.uid),
          ),
        );
        existingQueries.push(
          query(
            doctorNotesHistoryRef,
            where("patientId", "==", patientUserId),
            where("doctorId", "==", doctorData.uid),
          ),
        );
      }

      if (patientEmail) {
        existingQueries.push(
          query(
            doctorNotesHistoryRef,
            where("patientId", "==", patientEmail),
            where("doctorId", "==", doctorData.uid),
          ),
        );
        existingQueries.push(
          query(
            doctorNotesHistoryRef,
            where("patientEmail", "==", patientEmail),
            where("doctorId", "==", doctorData.uid),
          ),
        );
      }

      if (fallbackPatientIdentifier && fallbackPatientIdentifier !== patientUserId) {
        existingQueries.push(
          query(
            doctorNotesHistoryRef,
            where("patientId", "==", fallbackPatientIdentifier),
            where("doctorId", "==", doctorData.uid),
          ),
        );
      }

      let existingDoc = null;
      for (const existingQuery of existingQueries) {
        const existingSnap = await getDocs(existingQuery);
        if (!existingSnap.empty) {
          existingDoc = existingSnap.docs[0];
          break;
        }
      }

      const nowIso = new Date().toISOString();

      const healthRecordData = {
        patientUserId: patientUserId || null,
        patientId: patientUserId || patientIdentifier,
        patientEmail: patientEmail || null,
        patientName: patient.name || "Unknown Patient",
        doctorId: doctorData.uid,
        // Prioritize firstName + lastName from doctor settings
        doctorName: doctorData.firstName && doctorData.lastName 
          ? `Dr. ${doctorData.firstName} ${doctorData.lastName}` 
          : doctorData.displayName || doctorData.name || (doctorData.email ? `Dr. ${doctorData.email.split('@')[0]}` : "Doctor"),
        doctorEmail: doctorData.email || "",
        doctorPhone: doctorData.phone || doctorData.phoneNumber || "",
        doctorSpecialization: doctorData.specialization || doctorData.specialty || "General Physician",
        title: "Doctor's Notes & Consultation Record",
        recordType: "doctor_consultation_notes",
        source: "doctor_notes_section",
        consultationNotes: consultationNotes.map((note) => ({
          title: safeString(note.title),
          content: safeString(note.content),
          diagnosis: safeString(note.diagnosis),
          symptoms: safeString(note.symptoms),
          vitalSigns: safeString(note.vitalSigns),
          labResults: safeString(note.labResults),
          createdAt: note.createdAt || new Date().toISOString(),
          date: note.date || new Date().toISOString().split("T")[0],
        })),
        medications: medicationNotes.map((med) => ({
          id: med.id,
          title: safeString(med.title),
          content: safeString(med.content),
          medicationName: safeString(med.medicationName),
          dosage: safeString(med.dosage),
          frequency: safeString(med.frequency),
          duration: safeString(med.duration),
          instructions: safeString(med.instructions),
          createdAt: med.createdAt || new Date().toISOString(),
          updatedAt: med.updatedAt || new Date().toISOString(),
          date: med.date || new Date().toISOString().split("T")[0],
        })),
        followupNotes: followupNotes.map((note) => ({
          title: safeString(note.title),
          content: safeString(note.content),
          followUpDate: safeString(note.followUpDate),
          createdAt: note.createdAt || new Date().toISOString(),
          date: note.date || new Date().toISOString().split("T")[0],
        })),
        generalNotes: generalNotes.map((note) => ({
          title: safeString(note.title),
          content: safeString(note.content),
          createdAt: note.createdAt || new Date().toISOString(),
          date: note.date || new Date().toISOString().split("T")[0],
        })),
        treatmentPlan: treatmentPlan,
        notesCount: allNotes.length,
        diagnosis: consultationNotes.length > 0 
          ? consultationNotes[0].diagnosis || "No diagnosis recorded"
          : "No diagnosis recorded",
        updatedAt: nowIso,
      };

      if (existingDoc) {
        // Update existing record
        await updateDoc(doc(db, "doctornoteshistory", existingDoc.id), {
          ...healthRecordData,
          updatedAt: nowIso,
        });
        alert("Health record updated successfully!");
      } else {
        // Create new record
        healthRecordData.createdAt = nowIso;
        healthRecordData.dateAdded = nowIso;

        await addDoc(doctorNotesHistoryRef, healthRecordData);
        alert("Notes successfully added to health record!");
      }
    } catch (error) {
      console.error("Error adding to health record:", error);
      alert("Error adding notes to health record. Please try again.");
    }
  };

  if (loading) {
    return (
      <div style={{ textAlign: "center", padding: "50px" }}>
        <div style={{ fontSize: "18px", color: "#666" }}>
          Loading patients...
        </div>
      </div>
    );
  }

  return (
    <>
      {/* Notes Header */}
      <div style={{ marginBottom: "30px" }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: "20px",
          }}
        >
          <h2
            style={{
              fontSize: "24px",
              fontWeight: "600",
              color: "#333",
              margin: 0,
              ...styles.bold,
            }}
          >
            Patient Notes
          </h2>

          {/* Header Controls */}
          <div style={{ display: "flex", alignItems: "center", gap: "15px" }}>
            {/* Search Bar */}
            <div className="input-group" style={{ maxWidth: "250px" }}>
              <input
                type="text"
                className="form-control border"
                placeholder="Search Patient Name"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{
                  backgroundColor: "#ffffff",
                  boxShadow: "none",
                  border: "1px solid #ddd",
                  borderRadius: "8px",
                  fontSize: "14px",
                  padding: "8px 12px",
                }}
              />
            </div>

            {/* Filter Button */}
            <button
              style={{
                backgroundColor: "#ffffff",
                border: "1px solid #ddd",
                borderRadius: "8px",
                padding: "8px 15px",
                fontSize: "14px",
                color: "#666",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: "5px",
              }}
            >
              Filter
              <span style={{ fontSize: "12px" }}>⚙️</span>
            </button>
          </div>
        </div>
      </div>

      {/* Patients Grid */}
      <div
        style={{
          backgroundColor: "#ffffff",
          borderRadius: "12px",
          padding: "30px",
          boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
        }}
      >
        {filteredPatients.length === 0 ? (
          <div style={{ textAlign: "center", padding: "50px", color: "#666" }}>
            {searchQuery
              ? "No patients found matching your search."
              : "No patients with appointments found."}
          </div>
        ) : (
          <div className="row g-4">
            {filteredPatients.map((patient, index) => (
              <div
                key={`${buildPatientIdentityKey(patient)}-${index}`}
                className="col-xl-4 col-lg-6 col-md-6 col-sm-12"
              >
                <div
                  style={{
                    backgroundColor: "#f8f9fa",
                    borderRadius: "12px",
                    padding: "20px",
                    border: "1px solid #e9ecef",
                    transition: "transform 0.2s ease, box-shadow 0.2s ease",
                    cursor: "pointer",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.transform = "translateY(-2px)";
                    e.currentTarget.style.boxShadow =
                      "0 4px 15px rgba(0,0,0,0.1)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = "translateY(0)";
                    e.currentTarget.style.boxShadow = "none";
                  }}
                >
                  {/* Patient Header with Notification */}
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "15px",
                      marginBottom: "15px",
                    }}
                  >
                    <div style={{ flex: 1 }}>
                      <h5
                        style={{
                          fontSize: "16px",
                          fontWeight: "600",
                          color: "#333",
                          marginBottom: "3px",
                          ...styles.bold,
                        }}
                      >
                        {patient.name}
                      </h5>
                      <p
                        style={{
                          fontSize: "12px",
                          color: "#666",
                          margin: 0,
                          ...styles.subheading,
                        }}
                      >
                        Age: {patient.age}
                      </p>
                      <p
                        style={{
                          fontSize: "12px",
                          color: "#666",
                          margin: 0,
                          ...styles.subheading,
                        }}
                      >
                        {patient.gender}
                      </p>
                    </div>
                    {patient.hasNotification && (
                      <div
                        style={{
                          width: "12px",
                          height: "12px",
                          backgroundColor: "#28a745",
                          borderRadius: "50%",
                          border: "2px solid white",
                        }}
                      />
                    )}
                  </div>

                  {/* Notes and Medications Row */}
                  <div
                    style={{
                      display: "flex",
                      gap: "20px",
                      marginBottom: "15px",
                    }}
                  >
                    {/* Notes Column */}
                    <div style={{ flex: 1 }}>
                      <h6
                        style={{
                          fontSize: "12px",
                          fontWeight: "600",
                          color: "#333",
                          marginBottom: "8px",
                          ...styles.bold,
                        }}
                      >
                        Notes:
                      </h6>
                      <ul style={{ margin: 0, paddingLeft: "15px" }}>
                        {patient.notes.length > 0 ? (
                          patient.notes.slice(0, 2).map((note, noteIndex) => (
                            <li
                              key={noteIndex}
                              style={{
                                fontSize: "11px",
                                color: "#666",
                                marginBottom: "2px",
                                ...styles.subheading,
                              }}
                            >
                              {(note.title || note.content)?.length > 30
                                ? `${(note.title || note.content).substring(0, 30)}...`
                                : note.title || note.content}
                            </li>
                          ))
                        ) : (
                          <li
                            style={{
                              fontSize: "11px",
                              color: "#999",
                              ...styles.subheading,
                            }}
                          >
                            No notes available
                          </li>
                        )}
                      </ul>
                    </div>

                    {/* Medications Column */}
                    <div style={{ flex: 1 }}>
                      <h6
                        style={{
                          fontSize: "12px",
                          fontWeight: "600",
                          color: "#333",
                          marginBottom: "8px",
                          ...styles.bold,
                        }}
                      >
                        MEDICATIONS:
                      </h6>
                      <ul style={{ margin: 0, paddingLeft: "15px" }}>
                        {patient.medications.length > 0 ? (
                          patient.medications
                            .slice(0, 2)
                            .map((medication, medIndex) => (
                              <li
                                key={medIndex}
                                style={{
                                  fontSize: "11px",
                                  color: "#666",
                                  marginBottom: "2px",
                                  ...styles.subheading,
                                }}
                              >
                                {(
                                  medication.medicationName ||
                                  medication.content
                                )?.length > 25
                                  ? `${(medication.medicationName || medication.content).substring(0, 25)}...`
                                  : medication.medicationName ||
                                    medication.content}
                              </li>
                            ))
                        ) : (
                          <li
                            style={{
                              fontSize: "11px",
                              color: "#999",
                              ...styles.subheading,
                            }}
                          >
                            No medications recorded
                          </li>
                        )}
                      </ul>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div
                    style={{
                      display: "flex",
                      gap: "8px",
                      justifyContent: "center",
                      flexWrap: "wrap",
                    }}
                  >
                    <button
                      onClick={() => handleAddNotes(patient)}
                      style={{
                        backgroundColor: "#8C181B",
                        color: "white",
                        border: "none",
                        borderRadius: "20px",
                        padding: "6px 12px",
                        fontSize: "11px",
                        fontWeight: "500",
                        cursor: "pointer",
                        transition: "all 0.2s ease",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "4px",
                        ...styles.subheading,
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.backgroundColor = "#6d1214";
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.backgroundColor = "#8C181B";
                      }}
                    >
                      Add Notes
                      <span style={{ fontSize: "9px" }}>📝</span>
                    </button>

                    <button
                      onClick={() => handleViewNotes(patient)}
                      style={{
                        backgroundColor: "#17a2b8",
                        color: "white",
                        border: "none",
                        borderRadius: "20px",
                        padding: "6px 12px",
                        fontSize: "11px",
                        fontWeight: "500",
                        cursor: "pointer",
                        transition: "all 0.2s ease",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "4px",
                        ...styles.subheading,
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.backgroundColor = "#138496";
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.backgroundColor = "#17a2b8";
                      }}
                    >
                      View Notes
                      <span style={{ fontSize: "9px" }}>👁️</span>
                    </button>

                    <button
                      onClick={() => handleAddToHealthRecord(patient)}
                      style={{
                        backgroundColor: "#f0c2c7",
                        color: "#8C181B",
                        border: "none",
                        borderRadius: "20px",
                        padding: "6px 12px",
                        fontSize: "11px",
                        fontWeight: "500",
                        cursor: "pointer",
                        transition: "all 0.2s ease",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "4px",
                        ...styles.subheading,
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.backgroundColor = "#e8b5ba";
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.backgroundColor = "#f0c2c7";
                      }}
                    >
                      Add to Health Record
                      <span style={{ fontSize: "9px" }}>➕</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Pagination */}
        {filteredPatients.length > 0 && (
          <div
            style={{
              display: "flex",
              justifyContent: "center",
              marginTop: "30px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <button
                style={{
                  width: "35px",
                  height: "35px",
                  borderRadius: "50%",
                  border: "1px solid #ddd",
                  backgroundColor: "#ffffff",
                  color: "#666",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "14px",
                }}
              >
                ‹
              </button>
              <button
                style={{
                  width: "35px",
                  height: "35px",
                  borderRadius: "50%",
                  border: "none",
                  backgroundColor: "#8C181B",
                  color: "white",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "14px",
                  fontWeight: "600",
                }}
              >
                1
              </button>
              <button
                style={{
                  width: "35px",
                  height: "35px",
                  borderRadius: "50%",
                  border: "1px solid #ddd",
                  backgroundColor: "#ffffff",
                  color: "#666",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "14px",
                }}
              >
                ›
              </button>
            </div>
          </div>
        )}
      </div>

      {/* View Notes Modal */}
      {showViewNotesModal && selectedPatient && (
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
            zIndex: 1000,
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setShowViewNotesModal(false);
            }
          }}
        >
          <div
            style={{
              backgroundColor: "white",
              borderRadius: "12px",
              padding: "30px",
              maxWidth: "700px",
              width: "90%",
              maxHeight: "80vh",
              overflowY: "auto",
            }}
          >
            <h3
              style={{
                fontSize: "20px",
                fontWeight: "600",
                color: "#333",
                marginBottom: "20px",
                ...styles.bold,
              }}
            >
              Notes for {selectedPatient.name}
            </h3>

            {selectedPatient.allNotes && selectedPatient.allNotes.length > 0 ? (
              <div style={{ marginBottom: "20px" }}>
                {selectedPatient.allNotes.map((note, index) => (
                  <div
                    key={note.id || index}
                    style={{
                      backgroundColor: "#f8f9fa",
                      borderRadius: "8px",
                      padding: "15px",
                      marginBottom: "15px",
                      border: "1px solid #e9ecef",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginBottom: "10px",
                      }}
                    >
                      <div>
                        <h5
                          style={{
                            margin: 0,
                            fontSize: "14px",
                            fontWeight: "600",
                            color: "#333",
                          }}
                        >
                          {getNoteTitle(note)}
                        </h5>
                        <span
                          style={{
                            fontSize: "12px",
                            color: "#666",
                            textTransform: "uppercase",
                          }}
                        >
                          {getNoteTypeLabel(note.type)} • {note.date}
                        </span>
                      </div>
                      <button
                        onClick={() => handleEditNote(note, selectedPatient)}
                        style={{
                          backgroundColor: "#28a745",
                          color: "white",
                          border: "none",
                          borderRadius: "6px",
                          padding: "4px 8px",
                          fontSize: "12px",
                          cursor: "pointer",
                        }}
                      >
                        Edit
                      </button>
                    </div>

                    {note.type === "medication" && (
                      <div style={{ marginBottom: "10px" }}>
                        {note.medicationName && (
                          <p style={{ margin: "5px 0", fontSize: "13px" }}>
                            <strong>Medication:</strong> {note.medicationName}
                          </p>
                        )}
                        {note.dosage && (
                          <p style={{ margin: "5px 0", fontSize: "13px" }}>
                            <strong>Dosage:</strong> {note.dosage}
                          </p>
                        )}
                        {note.frequency && (
                          <p style={{ margin: "5px 0", fontSize: "13px" }}>
                            <strong>Frequency:</strong> {note.frequency}
                          </p>
                        )}
                        {note.duration && (
                          <p style={{ margin: "5px 0", fontSize: "13px" }}>
                            <strong>Duration:</strong> {note.duration}
                          </p>
                        )}
                        {note.instructions && (
                          <p style={{ margin: "5px 0", fontSize: "13px" }}>
                            <strong>Instructions:</strong> {note.instructions}
                          </p>
                        )}
                        <button
                          onClick={() => downloadPrescription(note, selectedPatient)}
                          style={{
                            marginTop: "10px",
                            padding: "7px 12px",
                            backgroundColor: "#8C181B",
                            color: "#fff",
                            border: "none",
                            borderRadius: "6px",
                            fontSize: "12px",
                            cursor: "pointer",
                          }}
                        >
                          Download Prescription PDF
                        </button>
                      </div>
                    )}

                    {note.type === "consultation" && (
                      <div style={{ marginBottom: "10px" }}>
                        {note.diagnosis && (
                          <p style={{ margin: "5px 0", fontSize: "13px" }}>
                            <strong>Diagnosis:</strong> {note.diagnosis}
                          </p>
                        )}
                        {note.symptoms && (
                          <p style={{ margin: "5px 0", fontSize: "13px" }}>
                            <strong>Symptoms:</strong> {note.symptoms}
                          </p>
                        )}
                        {note.vitalSigns && (
                          <p style={{ margin: "5px 0", fontSize: "13px" }}>
                            <strong>Vital Signs:</strong> {note.vitalSigns}
                          </p>
                        )}
                        {note.labResults && (
                          <p style={{ margin: "5px 0", fontSize: "13px" }}>
                            <strong>Lab Results:</strong> {note.labResults}
                          </p>
                        )}
                      </div>
                    )}

                    {note.type === "followup" && note.followUpDate && (
                      <p style={{ margin: "5px 0", fontSize: "13px" }}>
                        <strong>Follow-up Date:</strong> {note.followUpDate}
                      </p>
                    )}

                    {note.content && (
                      <div>
                        <strong style={{ fontSize: "13px" }}>Notes:</strong>
                        <p
                          style={{
                            margin: "5px 0",
                            fontSize: "13px",
                            lineHeight: "1.4",
                          }}
                        >
                          {note.content}
                        </p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div
                style={{ textAlign: "center", padding: "20px", color: "#666" }}
              >
                No notes found for this patient.
              </div>
            )}

            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <button
                onClick={() => setShowViewNotesModal(false)}
                style={{
                  padding: "10px 20px",
                  border: "1px solid #ddd",
                  borderRadius: "8px",
                  backgroundColor: "white",
                  color: "#666",
                  fontSize: "14px",
                  cursor: "pointer",
                }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Notes Modal */}
      {showEditNotesModal && selectedPatient && editingNote && (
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
            zIndex: 1000,
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setShowEditNotesModal(false);
            }
          }}
        >
          <div
            style={{
              backgroundColor: "white",
              borderRadius: "12px",
              padding: "30px",
              maxWidth: "500px",
              width: "90%",
              maxHeight: "80vh",
              overflowY: "auto",
            }}
          >
            <h3
              style={{
                fontSize: "20px",
                fontWeight: "600",
                color: "#333",
                marginBottom: "20px",
                ...styles.bold,
              }}
            >
              Edit Note for {selectedPatient.name}
            </h3>

            <div style={{ marginBottom: "20px" }}>
              <label
                style={{
                  display: "block",
                  fontSize: "14px",
                  fontWeight: "600",
                  color: "#333",
                  marginBottom: "8px",
                }}
              >
                Note Type
              </label>
              <select
                value={newNote.type}
                onChange={(e) =>
                  setNewNote({ ...newNote, type: e.target.value })
                }
                style={{
                  width: "100%",
                  padding: "10px",
                  border: "1px solid #ddd",
                  borderRadius: "8px",
                  fontSize: "14px",
                }}
              >
                <option value="consultation">Consultation Note</option>
                <option value="medication">Prescription</option>
                <option value="followup">Follow-up Note</option>
                <option value="general">General Note</option>
              </select>
            </div>

            {/* Dynamic Fields Based on Note Type */}
            {newNote.type === "medication" && (
              <>
                <div style={{ marginBottom: "15px" }}>
                  <label
                    style={{
                      display: "block",
                      fontSize: "14px",
                      fontWeight: "600",
                      color: "#333",
                      marginBottom: "8px",
                    }}
                  >
                    Medication Name (Optional)
                  </label>
                  <input
                    type="text"
                    value={newNote.medicationName}
                    onChange={(e) =>
                      setNewNote({ ...newNote, medicationName: e.target.value })
                    }
                    placeholder="e.g., Paracetamol, Amoxicillin"
                    style={{
                      width: "100%",
                      padding: "10px",
                      border: "1px solid #ddd",
                      borderRadius: "8px",
                      fontSize: "14px",
                    }}
                  />
                </div>
                <div
                  style={{ display: "flex", gap: "15px", marginBottom: "15px" }}
                >
                  <div style={{ flex: 1 }}>
                    <label
                      style={{
                        display: "block",
                        fontSize: "14px",
                        fontWeight: "600",
                        color: "#333",
                        marginBottom: "8px",
                      }}
                    >
                      Dosage (Optional)
                    </label>
                    <input
                      type="text"
                      value={newNote.dosage}
                      onChange={(e) =>
                        setNewNote({ ...newNote, dosage: e.target.value })
                      }
                      placeholder="e.g., 500mg, 2 tablets"
                      style={{
                        width: "100%",
                        padding: "10px",
                        border: "1px solid #ddd",
                        borderRadius: "8px",
                        fontSize: "14px",
                      }}
                    />
                  </div>
                  <div style={{ flex: 1 }}>
                    <label
                      style={{
                        display: "block",
                        fontSize: "14px",
                        fontWeight: "600",
                        color: "#333",
                        marginBottom: "8px",
                      }}
                    >
                      Frequency (Optional)
                    </label>
                    <select
                      value={newNote.frequency}
                      onChange={(e) =>
                        setNewNote({ ...newNote, frequency: e.target.value })
                      }
                      style={{
                        width: "100%",
                        padding: "10px",
                        border: "1px solid #ddd",
                        borderRadius: "8px",
                        fontSize: "14px",
                      }}
                    >
                      <option value="">Select frequency</option>
                      <option value="Once daily">Once daily</option>
                      <option value="Twice daily">Twice daily</option>
                      <option value="Three times daily">
                        Three times daily
                      </option>
                      <option value="Four times daily">Four times daily</option>
                      <option value="As needed">As needed</option>
                      <option value="Before meals">Before meals</option>
                      <option value="After meals">After meals</option>
                    </select>
                  </div>
                </div>
                <div style={{ marginBottom: "15px" }}>
                  <label
                    style={{
                      display: "block",
                      fontSize: "14px",
                      fontWeight: "600",
                      color: "#333",
                      marginBottom: "8px",
                    }}
                  >
                    Duration (Optional)
                  </label>
                  <input
                    type="text"
                    value={newNote.duration}
                    onChange={(e) =>
                      setNewNote({ ...newNote, duration: e.target.value })
                    }
                    placeholder="e.g., 7 days, 2 weeks, 1 month"
                    style={{
                      width: "100%",
                      padding: "10px",
                      border: "1px solid #ddd",
                      borderRadius: "8px",
                      fontSize: "14px",
                    }}
                  />
                </div>
                <div style={{ marginBottom: "15px" }}>
                  <label
                    style={{
                      display: "block",
                      fontSize: "14px",
                      fontWeight: "600",
                      color: "#333",
                      marginBottom: "8px",
                    }}
                  >
                    Special Instructions (Optional)
                  </label>
                  <textarea
                    value={newNote.instructions}
                    onChange={(e) =>
                      setNewNote({ ...newNote, instructions: e.target.value })
                    }
                    placeholder="e.g., Take with food, Avoid alcohol"
                    rows={2}
                    style={{
                      width: "100%",
                      padding: "10px",
                      border: "1px solid #ddd",
                      borderRadius: "8px",
                      fontSize: "14px",
                      resize: "vertical",
                    }}
                  />
                </div>
              </>
            )}

            {newNote.type === "consultation" && (
              <>
                <div style={{ marginBottom: "15px" }}>
                  <label
                    style={{
                      display: "block",
                      fontSize: "14px",
                      fontWeight: "600",
                      color: "#333",
                      marginBottom: "8px",
                    }}
                  >
                    Diagnosis (Optional)
                  </label>
                  <input
                    type="text"
                    value={newNote.diagnosis}
                    onChange={(e) =>
                      setNewNote({ ...newNote, diagnosis: e.target.value })
                    }
                    placeholder="Primary diagnosis or condition"
                    style={{
                      width: "100%",
                      padding: "10px",
                      border: "1px solid #ddd",
                      borderRadius: "8px",
                      fontSize: "14px",
                    }}
                  />
                </div>
                <div style={{ marginBottom: "15px" }}>
                  <label
                    style={{
                      display: "block",
                      fontSize: "14px",
                      fontWeight: "600",
                      color: "#333",
                      marginBottom: "8px",
                    }}
                  >
                    Symptoms (Optional)
                  </label>
                  <textarea
                    value={newNote.symptoms}
                    onChange={(e) =>
                      setNewNote({ ...newNote, symptoms: e.target.value })
                    }
                    placeholder="Patient reported symptoms"
                    rows={2}
                    style={{
                      width: "100%",
                      padding: "10px",
                      border: "1px solid #ddd",
                      borderRadius: "8px",
                      fontSize: "14px",
                      resize: "vertical",
                    }}
                  />
                </div>
                <div style={{ marginBottom: "15px" }}>
                  <label
                    style={{
                      display: "block",
                      fontSize: "14px",
                      fontWeight: "600",
                      color: "#333",
                      marginBottom: "8px",
                    }}
                  >
                    Vital Signs (Optional)
                  </label>
                  <input
                    type="text"
                    value={newNote.vitalSigns}
                    onChange={(e) =>
                      setNewNote({ ...newNote, vitalSigns: e.target.value })
                    }
                    placeholder="e.g., BP: 120/80, HR: 72, Temp: 98.6°F"
                    style={{
                      width: "100%",
                      padding: "10px",
                      border: "1px solid #ddd",
                      borderRadius: "8px",
                      fontSize: "14px",
                    }}
                  />
                </div>
              </>
            )}

            {newNote.type === "followup" && (
              <div style={{ marginBottom: "15px" }}>
                <label
                  style={{
                    display: "block",
                    fontSize: "14px",
                    fontWeight: "600",
                    color: "#333",
                    marginBottom: "8px",
                  }}
                >
                  Follow-up Date (Optional)
                </label>
                <input
                  type="date"
                  value={newNote.followUpDate}
                  onChange={(e) =>
                    setNewNote({ ...newNote, followUpDate: e.target.value })
                  }
                  style={{
                    width: "100%",
                    padding: "10px",
                    border: "1px solid #ddd",
                    borderRadius: "8px",
                    fontSize: "14px",
                  }}
                />
              </div>
            )}

            {(newNote.type === "consultation" ||
              newNote.type === "general") && (
              <div style={{ marginBottom: "15px" }}>
                <label
                  style={{
                    display: "block",
                    fontSize: "14px",
                    fontWeight: "600",
                    color: "#333",
                    marginBottom: "8px",
                  }}
                >
                  Lab Results (Optional)
                </label>
                <textarea
                  value={newNote.labResults}
                  onChange={(e) =>
                    setNewNote({ ...newNote, labResults: e.target.value })
                  }
                  placeholder="Lab test results or findings"
                  rows={2}
                  style={{
                    width: "100%",
                    padding: "10px",
                    border: "1px solid #ddd",
                    borderRadius: "8px",
                    fontSize: "14px",
                    resize: "vertical",
                  }}
                />
              </div>
            )}

            <div style={{ marginBottom: "20px" }}>
              <label
                style={{
                  display: "block",
                  fontSize: "14px",
                  fontWeight: "600",
                  color: "#333",
                  marginBottom: "8px",
                }}
              >
                Title (Optional)
              </label>
              <input
                type="text"
                value={newNote.title}
                onChange={(e) =>
                  setNewNote({ ...newNote, title: e.target.value })
                }
                placeholder="Enter note title..."
                style={{
                  width: "100%",
                  padding: "10px",
                  border: "1px solid #ddd",
                  borderRadius: "8px",
                  fontSize: "14px",
                }}
              />
            </div>

            <div style={{ marginBottom: "20px" }}>
              <label
                style={{
                  display: "block",
                  fontSize: "14px",
                  fontWeight: "600",
                  color: "#333",
                  marginBottom: "8px",
                }}
              >
                Note Content *
              </label>
              <textarea
                value={newNote.content}
                onChange={(e) =>
                  setNewNote({ ...newNote, content: e.target.value })
                }
                placeholder="Enter your consultation notes here..."
                rows={6}
                style={{
                  width: "100%",
                  padding: "10px",
                  border: "1px solid #ddd",
                  borderRadius: "8px",
                  fontSize: "14px",
                  resize: "vertical",
                  minHeight: "120px",
                }}
              />
            </div>

            <div style={{ marginBottom: "30px" }}>
              <label
                style={{
                  display: "block",
                  fontSize: "14px",
                  fontWeight: "600",
                  color: "#333",
                  marginBottom: "8px",
                }}
              >
                Date
              </label>
              <input
                type="date"
                value={newNote.date}
                onChange={(e) =>
                  setNewNote({ ...newNote, date: e.target.value })
                }
                style={{
                  width: "100%",
                  padding: "10px",
                  border: "1px solid #ddd",
                  borderRadius: "8px",
                  fontSize: "14px",
                }}
              />
            </div>

            <div
              style={{
                display: "flex",
                gap: "15px",
                justifyContent: "flex-end",
              }}
            >
              <button
                onClick={() => {
                  setShowEditNotesModal(false);
                  setEditingNote(null);
                }}
                style={{
                  padding: "10px 20px",
                  border: "1px solid #ddd",
                  borderRadius: "8px",
                  backgroundColor: "white",
                  color: "#666",
                  fontSize: "14px",
                  cursor: "pointer",
                }}
              >
                Cancel
              </button>
              <button
                onClick={saveNote}
                disabled={
                  !newNote.content.trim() &&
                  !newNote.medicationName.trim() &&
                  !newNote.diagnosis.trim()
                }
                style={{
                  padding: "10px 20px",
                  border: "none",
                  borderRadius: "8px",
                  backgroundColor:
                    newNote.content.trim() ||
                    newNote.medicationName.trim() ||
                    newNote.diagnosis.trim()
                      ? "#8C181B"
                      : "#ccc",
                  color: "white",
                  fontSize: "14px",
                  cursor:
                    newNote.content.trim() ||
                    newNote.medicationName.trim() ||
                    newNote.diagnosis.trim()
                      ? "pointer"
                      : "not-allowed",
                }}
              >
                Update Note
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Notes Modal */}
      {showAddNotesModal && selectedPatient && (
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
            zIndex: 1000,
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setShowAddNotesModal(false);
            }
          }}
        >
          <div
            style={{
              backgroundColor: "white",
              borderRadius: "12px",
              padding: "30px",
              maxWidth: "500px",
              width: "90%",
              maxHeight: "80vh",
              overflowY: "auto",
            }}
          >
            <h3
              style={{
                fontSize: "20px",
                fontWeight: "600",
                color: "#333",
                marginBottom: "20px",
                ...styles.bold,
              }}
            >
              Add Notes for {selectedPatient.name}
            </h3>

            <div style={{ marginBottom: "20px" }}>
              <label
                style={{
                  display: "block",
                  fontSize: "14px",
                  fontWeight: "600",
                  color: "#333",
                  marginBottom: "8px",
                }}
              >
                Note Type
              </label>
              <select
                value={newNote.type}
                onChange={(e) =>
                  setNewNote({ ...newNote, type: e.target.value })
                }
                style={{
                  width: "100%",
                  padding: "10px",
                  border: "1px solid #ddd",
                  borderRadius: "8px",
                  fontSize: "14px",
                }}
              >
                <option value="consultation">Consultation Note</option>
                <option value="medication">Prescription</option>
                <option value="followup">Follow-up Note</option>
                <option value="general">General Note</option>
              </select>
            </div>

            {/* Dynamic Fields Based on Note Type */}
            {newNote.type === "medication" && (
              <>
                <div style={{ marginBottom: "15px" }}>
                  <label
                    style={{
                      display: "block",
                      fontSize: "14px",
                      fontWeight: "600",
                      color: "#333",
                      marginBottom: "8px",
                    }}
                  >
                    Medication Name (Optional)
                  </label>
                  <input
                    type="text"
                    value={newNote.medicationName}
                    onChange={(e) =>
                      setNewNote({ ...newNote, medicationName: e.target.value })
                    }
                    placeholder="e.g., Paracetamol, Amoxicillin"
                    style={{
                      width: "100%",
                      padding: "10px",
                      border: "1px solid #ddd",
                      borderRadius: "8px",
                      fontSize: "14px",
                    }}
                  />
                </div>
                <div
                  style={{ display: "flex", gap: "15px", marginBottom: "15px" }}
                >
                  <div style={{ flex: 1 }}>
                    <label
                      style={{
                        display: "block",
                        fontSize: "14px",
                        fontWeight: "600",
                        color: "#333",
                        marginBottom: "8px",
                      }}
                    >
                      Dosage (Optional)
                    </label>
                    <input
                      type="text"
                      value={newNote.dosage}
                      onChange={(e) =>
                        setNewNote({ ...newNote, dosage: e.target.value })
                      }
                      placeholder="e.g., 500mg, 2 tablets"
                      style={{
                        width: "100%",
                        padding: "10px",
                        border: "1px solid #ddd",
                        borderRadius: "8px",
                        fontSize: "14px",
                      }}
                    />
                  </div>
                  <div style={{ flex: 1 }}>
                    <label
                      style={{
                        display: "block",
                        fontSize: "14px",
                        fontWeight: "600",
                        color: "#333",
                        marginBottom: "8px",
                      }}
                    >
                      Frequency (Optional)
                    </label>
                    <select
                      value={newNote.frequency}
                      onChange={(e) =>
                        setNewNote({ ...newNote, frequency: e.target.value })
                      }
                      style={{
                        width: "100%",
                        padding: "10px",
                        border: "1px solid #ddd",
                        borderRadius: "8px",
                        fontSize: "14px",
                      }}
                    >
                      <option value="">Select frequency</option>
                      <option value="Once daily">Once daily</option>
                      <option value="Twice daily">Twice daily</option>
                      <option value="Three times daily">
                        Three times daily
                      </option>
                      <option value="Four times daily">Four times daily</option>
                      <option value="As needed">As needed</option>
                      <option value="Before meals">Before meals</option>
                      <option value="After meals">After meals</option>
                    </select>
                  </div>
                </div>
                <div style={{ marginBottom: "15px" }}>
                  <label
                    style={{
                      display: "block",
                      fontSize: "14px",
                      fontWeight: "600",
                      color: "#333",
                      marginBottom: "8px",
                    }}
                  >
                    Duration (Optional)
                  </label>
                  <input
                    type="text"
                    value={newNote.duration}
                    onChange={(e) =>
                      setNewNote({ ...newNote, duration: e.target.value })
                    }
                    placeholder="e.g., 7 days, 2 weeks, 1 month"
                    style={{
                      width: "100%",
                      padding: "10px",
                      border: "1px solid #ddd",
                      borderRadius: "8px",
                      fontSize: "14px",
                    }}
                  />
                </div>
                <div style={{ marginBottom: "15px" }}>
                  <label
                    style={{
                      display: "block",
                      fontSize: "14px",
                      fontWeight: "600",
                      color: "#333",
                      marginBottom: "8px",
                    }}
                  >
                    Special Instructions (Optional)
                  </label>
                  <textarea
                    value={newNote.instructions}
                    onChange={(e) =>
                      setNewNote({ ...newNote, instructions: e.target.value })
                    }
                    placeholder="e.g., Take with food, Avoid alcohol"
                    rows={2}
                    style={{
                      width: "100%",
                      padding: "10px",
                      border: "1px solid #ddd",
                      borderRadius: "8px",
                      fontSize: "14px",
                      resize: "vertical",
                    }}
                  />
                </div>
              </>
            )}

            {newNote.type === "consultation" && (
              <>
                <div style={{ marginBottom: "15px" }}>
                  <label
                    style={{
                      display: "block",
                      fontSize: "14px",
                      fontWeight: "600",
                      color: "#333",
                      marginBottom: "8px",
                    }}
                  >
                    Diagnosis (Optional)
                  </label>
                  <input
                    type="text"
                    value={newNote.diagnosis}
                    onChange={(e) =>
                      setNewNote({ ...newNote, diagnosis: e.target.value })
                    }
                    placeholder="Primary diagnosis or condition"
                    style={{
                      width: "100%",
                      padding: "10px",
                      border: "1px solid #ddd",
                      borderRadius: "8px",
                      fontSize: "14px",
                    }}
                  />
                </div>
                <div style={{ marginBottom: "15px" }}>
                  <label
                    style={{
                      display: "block",
                      fontSize: "14px",
                      fontWeight: "600",
                      color: "#333",
                      marginBottom: "8px",
                    }}
                  >
                    Symptoms (Optional)
                  </label>
                  <textarea
                    value={newNote.symptoms}
                    onChange={(e) =>
                      setNewNote({ ...newNote, symptoms: e.target.value })
                    }
                    placeholder="Patient reported symptoms"
                    rows={2}
                    style={{
                      width: "100%",
                      padding: "10px",
                      border: "1px solid #ddd",
                      borderRadius: "8px",
                      fontSize: "14px",
                      resize: "vertical",
                    }}
                  />
                </div>
                <div style={{ marginBottom: "15px" }}>
                  <label
                    style={{
                      display: "block",
                      fontSize: "14px",
                      fontWeight: "600",
                      color: "#333",
                      marginBottom: "8px",
                    }}
                  >
                    Vital Signs (Optional)
                  </label>
                  <input
                    type="text"
                    value={newNote.vitalSigns}
                    onChange={(e) =>
                      setNewNote({ ...newNote, vitalSigns: e.target.value })
                    }
                    placeholder="e.g., BP: 120/80, HR: 72, Temp: 98.6°F"
                    style={{
                      width: "100%",
                      padding: "10px",
                      border: "1px solid #ddd",
                      borderRadius: "8px",
                      fontSize: "14px",
                    }}
                  />
                </div>
              </>
            )}

            {newNote.type === "followup" && (
              <div style={{ marginBottom: "15px" }}>
                <label
                  style={{
                    display: "block",
                    fontSize: "14px",
                    fontWeight: "600",
                    color: "#333",
                    marginBottom: "8px",
                  }}
                >
                  Follow-up Date (Optional)
                </label>
                <input
                  type="date"
                  value={newNote.followUpDate}
                  onChange={(e) =>
                    setNewNote({ ...newNote, followUpDate: e.target.value })
                  }
                  style={{
                    width: "100%",
                    padding: "10px",
                    border: "1px solid #ddd",
                    borderRadius: "8px",
                    fontSize: "14px",
                  }}
                />
              </div>
            )}

            {(newNote.type === "consultation" ||
              newNote.type === "general") && (
              <div style={{ marginBottom: "15px" }}>
                <label
                  style={{
                    display: "block",
                    fontSize: "14px",
                    fontWeight: "600",
                    color: "#333",
                    marginBottom: "8px",
                  }}
                >
                  Lab Results (Optional)
                </label>
                <textarea
                  value={newNote.labResults}
                  onChange={(e) =>
                    setNewNote({ ...newNote, labResults: e.target.value })
                  }
                  placeholder="Lab test results or findings"
                  rows={2}
                  style={{
                    width: "100%",
                    padding: "10px",
                    border: "1px solid #ddd",
                    borderRadius: "8px",
                    fontSize: "14px",
                    resize: "vertical",
                  }}
                />
              </div>
            )}

            <div style={{ marginBottom: "20px" }}>
              <label
                style={{
                  display: "block",
                  fontSize: "14px",
                  fontWeight: "600",
                  color: "#333",
                  marginBottom: "8px",
                }}
              >
                Title (Optional)
              </label>
              <input
                type="text"
                value={newNote.title}
                onChange={(e) =>
                  setNewNote({ ...newNote, title: e.target.value })
                }
                placeholder="Enter note title..."
                style={{
                  width: "100%",
                  padding: "10px",
                  border: "1px solid #ddd",
                  borderRadius: "8px",
                  fontSize: "14px",
                }}
              />
            </div>

            <div style={{ marginBottom: "20px" }}>
              <label
                style={{
                  display: "block",
                  fontSize: "14px",
                  fontWeight: "600",
                  color: "#333",
                  marginBottom: "8px",
                }}
              >
                Note Content *
              </label>
              <textarea
                value={newNote.content}
                onChange={(e) =>
                  setNewNote({ ...newNote, content: e.target.value })
                }
                placeholder="Enter your consultation notes here..."
                rows={6}
                style={{
                  width: "100%",
                  padding: "10px",
                  border: "1px solid #ddd",
                  borderRadius: "8px",
                  fontSize: "14px",
                  resize: "vertical",
                  minHeight: "120px",
                }}
              />
            </div>

            <div style={{ marginBottom: "30px" }}>
              <label
                style={{
                  display: "block",
                  fontSize: "14px",
                  fontWeight: "600",
                  color: "#333",
                  marginBottom: "8px",
                }}
              >
                Date
              </label>
              <input
                type="date"
                value={newNote.date}
                onChange={(e) =>
                  setNewNote({ ...newNote, date: e.target.value })
                }
                style={{
                  width: "100%",
                  padding: "10px",
                  border: "1px solid #ddd",
                  borderRadius: "8px",
                  fontSize: "14px",
                }}
              />
            </div>

            <div
              style={{
                display: "flex",
                gap: "15px",
                justifyContent: "flex-end",
              }}
            >
              <button
                onClick={() => setShowAddNotesModal(false)}
                style={{
                  padding: "10px 20px",
                  border: "1px solid #ddd",
                  borderRadius: "8px",
                  backgroundColor: "white",
                  color: "#666",
                  fontSize: "14px",
                  cursor: "pointer",
                }}
              >
                Cancel
              </button>
              <button
                onClick={saveNote}
                disabled={
                  !newNote.content.trim() &&
                  !newNote.medicationName.trim() &&
                  !newNote.diagnosis.trim()
                }
                style={{
                  padding: "10px 20px",
                  border: "none",
                  borderRadius: "8px",
                  backgroundColor:
                    newNote.content.trim() ||
                    newNote.medicationName.trim() ||
                    newNote.diagnosis.trim()
                      ? "#8C181B"
                      : "#ccc",
                  color: "white",
                  fontSize: "14px",
                  cursor:
                    newNote.content.trim() ||
                    newNote.medicationName.trim() ||
                    newNote.diagnosis.trim()
                      ? "pointer"
                      : "not-allowed",
                }}
              >
                Save Note
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default Notes;