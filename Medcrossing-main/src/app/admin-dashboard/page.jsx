"use client";
import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faSignOutAlt,
  faUserMd,
  faUsers,
  faCalendarAlt,
  faChartBar,
  faEdit,
  faTrash,
  faTimes,
  faSave,
  faStethoscope,
  faCrown,
  faEnvelope,
  faPhone,
  faIdCard,
  faEye,
  faToggleOn,
  faToggleOff,
  faArrowLeft,
  faLeaf,
  faGlobe,
  faUser,
  faClipboardCheck,
  faCheck,
  faBan,
  faSearch,
  faCheckCircle,
  faClock,
  faInfoCircle,
} from "@fortawesome/free-solid-svg-icons";
import "../../sass/pages/_admin-dashboard.scss";
import { signUpUser } from "../../lib/auth";
import SuccessMessage from "../../components/SuccessMessage/SuccessMessage";
import AdminConsultations from "../../components/AdminDashboard/AdminConsultations";
import { useSuccessMessage } from "../../hooks/useSuccessMessage";
import useInactivityLogout from "../../hooks/useInactivityLogout";
import SessionTimeoutModal from "../../components/SessionTimeoutModal/SessionTimeoutModal";
import { collection, getDocs, addDoc, query, where } from "firebase/firestore";
import { db } from "../../lib/firebase";
import { getSafeExternalUrl } from "../../lib/safeUrl";
import {
  getAllDoctors,
  getAllVipDoctors,
  registerDoctor,
  registerVipDoctor,
  cleanupVipDoctorsFromDoctorsCollection,
  updateDoctorDetails,
} from "../../lib/firestore"; // Import the new function

export default function AdminDashboard() {
  const [activeSection, setActiveSection] = useState("dashboard");
  // Doctor Applications review state
  const [reviewingDoctorId, setReviewingDoctorId] = useState(null); // id currently approving/rejecting (spinner)
  const [rejectModalDoctor, setRejectModalDoctor] = useState(null); // doctor object mid-rejection
  const [rejectReasonInput, setRejectReasonInput] = useState("");
  const [questionsModalDoctor, setQuestionsModalDoctor] = useState(null);
  const [questionsInput, setQuestionsInput] = useState("");
  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    age: "",
    gender: "",
    username: "",
    email: "",
    phoneNumber: "",
    countryCode: "+1",
    password: "",
    doctorType: "",
    specialization: "",
    medicalCondition: "",
    licenseNumber: "",
    healthcareProviderId: "",
    experience: "", // Kept for normal doctor registration
    hospitalAffiliation: "", // Kept for normal doctor registration
    consultationFee: "", // Kept for normal doctor registration
    bio: "", // Kept for normal doctor registration
  });
  const [vipFormData, setVipFormData] = useState({
    firstName: "",
    lastName: "",
    age: "",
    gender: "",
    username: "",
    email: "",
    phoneNumber: "",
    countryCode: "+1",
    password: "",
    doctorType: "",
    specialization: "",
    medicalCondition: "",
    licenseNumber: "",
    healthcareProviderId: "",
    // Removed Experience, Consultation Fee, Hospital Affiliation, Bio for VIP
  });
  const [loading, setLoading] = useState(false);
  const [vipLoading, setVipLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [vipErrors, setVipErrors] = useState({});
  const [registeredDoctors, setRegisteredDoctors] = useState([]);
  const [patientCount, setPatientCount] = useState(0);
  const [patients, setPatients] = useState([]);
  const [patientsLoading, setPatientsLoading] = useState(false);
  const [patientsError, setPatientsError] = useState("");
  const [emailConfigured, setEmailConfigured] = useState(true);
  const [patientSearch, setPatientSearch] = useState("");
  const [emailPatient, setEmailPatient] = useState(null);
  const [editingPatient, setEditingPatient] = useState(null);
  const [patientEditData, setPatientEditData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phoneNumber: "",
  });
  const [patientEditError, setPatientEditError] = useState("");
  const [patientEditSaving, setPatientEditSaving] = useState(false);
  const [patientToDelete, setPatientToDelete] = useState(null);
  const [patientDeleteError, setPatientDeleteError] = useState("");
  const [patientDeleteSaving, setPatientDeleteSaving] = useState(false);
  const [emailSubject, setEmailSubject] = useState("");
  const [emailMessage, setEmailMessage] = useState("");
  const [emailSending, setEmailSending] = useState(false);
  const [emailFormError, setEmailFormError] = useState("");
  const [pendingApplications, setPendingApplications] = useState([]);
  const [vipDoctors, setVipDoctors] = useState([]);
  const [updateLoading, setUpdateLoading] = useState(null); // Change to track specific doctor ID
  const [cleanupLoading, setCleanupLoading] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
  const [adminData, setAdminData] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showVipForm, setShowVipForm] = useState(false); // State to control VIP form visibility
  const [doctorFilter, setDoctorFilter] = useState("all"); // State to control doctor filtering
  const [selectedDoctorProfile, setSelectedDoctorProfile] = useState(null); // State for viewing doctor profile
  const [editingDoctor, setEditingDoctor] = useState(null); // State for editing doctor
  const [editFormData, setEditFormData] = useState({}); // State for edit form data
  const [editLoading, setEditLoading] = useState(false); // State for edit loading
  const [deleteLoading, setDeleteLoading] = useState(null); // State for delete loading
  const [showDeleteModal, setShowDeleteModal] = useState(false); // State for delete confirmation modal
  const [doctorToDelete, setDoctorToDelete] = useState(null); // State for doctor to delete
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const router = useRouter();

  // Add useSuccessMessage hook
  const { successMessage, showSuccessMessage, hideSuccessMessage } = useSuccessMessage();

  // Helper function to get specialization display name
  const getSpecializationDisplay = (specialization) => {
    const specializationMap = {
      "general-physician": "General Physician",
      "child-specialist": "Child Specialist",
      gynecologist: "Gynecologist",
      cardiologist: "Cardiologist",
      "ent-specialist": "ENT Specialist",
      dermatologist: "Dermatologist",
      urologist: "Urologist",
      psychiatrist: "Psychiatrist",
      dietitian: "Dietitian",
      psychotherapist: "Psychotherapist",
      hakeemi: "Hakeemi",
      ayurvedic: "Ayurvedic",
      homeopathy: "Homeopathy",
      other: "Other Specialist",
    };
    return (
      specializationMap[specialization] || specialization || "General Medicine"
    );
  };

  // Helper function to get doctor type display name
  const getDoctorTypeDisplay = (doctorType) => {
    const typeMap = {
      medical: "Medical Doctor",
      wellness: "Wellness Provider",
      homeopathy: "Homeopathy",
      eastern: "Eastern Medicine",
    };
    return typeMap[doctorType] || doctorType || "Medical Doctor";
  };
  
  const getDoctorDisplayName = (firstName, lastName) => {
    const normalizedFirstName = (firstName || "")
      .replace(/^dr\.?\s+/i, "")
      .trim();
    const normalizedLastName = (lastName || "").trim();
    return `${normalizedFirstName}${normalizedLastName ? ` ${normalizedLastName}` : ""}`.trim();
  };

  useEffect(() => {
    // Check if admin is authenticated
    const userData = localStorage.getItem("userData");
    const isAdmin = localStorage.getItem("isAdmin");

    if (!userData || !isAdmin) {
      router.push("/admin-login");
      return;
    }

    try {
      const user = JSON.parse(userData);
      if (user.userType !== "admin") {
        router.push("/admin-login");
        return;
      }
      setIsAuthenticated(true);
      setAdminData(user);
      loadRegisteredDoctors();
      loadVipDoctors(); // Load VIP doctors as well
      loadPatientCount();
    } catch (error) {
      console.error("Error parsing user data:", error);
      router.push("/admin-login");
    }

    // Add body class for navbar/footer hiding
    if (typeof document !== "undefined") {
      document.body.classList.add("patient-dashboard-active");
    }

    // Cleanup function
    return () => {
      if (typeof document !== "undefined") {
        document.body.classList.remove("patient-dashboard-active");
      }
    };
  }, [router]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!event.target.closest(".profile-dropdown-container")) {
        setShowProfileDropdown(false);
      }
      // Close sidebar when clicking outside on mobile
      if (
        !event.target.closest(".mobile-sidebar") &&
        !event.target.closest(".hamburger-menu")
      ) {
        setSidebarOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const loadRegisteredDoctors = async () => {
    try {
      // Fetch doctors from Firestore
      const doctorsRef = collection(db, "doctors");
      const querySnapshot = await getDocs(doctorsRef);

      const doctors = [];
      querySnapshot.forEach((doc) => {
        const doctorData = doc.data();
        doctors.push({
          ...doctorData,
          id: doc.id,
          isActive: doctorData.isActive !== false, // Default to true if not set
        });
      });

      setPendingApplications(
        doctors.filter((doctor) =>
          ["pending", "more_info_requested"].includes(doctor.applicationStatus),
        ),
      );
      setRegisteredDoctors(
        doctors.filter(
          (doctor) =>
            !["pending", "more_info_requested", "rejected"].includes(
              doctor.applicationStatus,
            ),
        ),
      );
    } catch (error) {
      console.error("Error loading doctors from Firestore:", error);
      // Fallback to localStorage (consider removing this if Firestore is the primary source)
      const doctors = JSON.parse(
        localStorage.getItem("registeredDoctors") || "[]",
      );
      setPendingApplications(
        doctors.filter((doctor) =>
          ["pending", "more_info_requested"].includes(doctor.applicationStatus),
        ),
      );
      setRegisteredDoctors(
        doctors.filter(
          (doctor) =>
            !["pending", "more_info_requested", "rejected"].includes(
              doctor.applicationStatus,
            ),
        ),
      );
    }
  };

  const loadPatientCount = async () => {
    try {
      const patientsQuery = query(
        collection(db, "users"),
        where("userType", "==", "patient"),
      );
      const patientsSnapshot = await getDocs(patientsQuery);
      setPatientCount(patientsSnapshot.size);
    } catch (error) {
      console.error("Error loading patient count from Firestore:", error);
      setPatientCount(0);
    }
  };

  const loadPatients = async () => {
    setPatientsLoading(true);
    setPatientsError("");
    try {
      const response = await fetch("/api/admin/patient-registrations");
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || "Unable to load patient registrations.");
      }
      setPatients(result.patients || []);
      setEmailConfigured(result.emailConfigured !== false);
    } catch (error) {
      console.error("Error loading patient registrations:", error);
      setPatientsError(error.message || "Unable to load patient registrations.");
    } finally {
      setPatientsLoading(false);
    }
  };

  const openPatientEditModal = (patient) => {
    const nameParts = String(patient.name || "")
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    setEditingPatient(patient);
    setPatientEditData({
      firstName: patient.firstName || nameParts[0] || "",
      lastName: patient.lastName || nameParts.slice(1).join(" "),
      email: patient.email || "",
      phoneNumber: patient.phoneNumber || "",
    });
    setPatientEditError("");
  };

  const savePatientEdits = async (event) => {
    event.preventDefault();
    if (!editingPatient) return;

    setPatientEditError("");
    setPatientEditSaving(true);
    try {
      const response = await fetch("/api/admin/patient-registrations", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientId: editingPatient.id,
          ...patientEditData,
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || "Unable to update patient registration.");
      }

      setPatients((currentPatients) =>
        currentPatients
          .map((patient) =>
            patient.id === result.patient.id ? result.patient : patient,
          )
          .sort((a, b) => a.name.localeCompare(b.name)),
      );
      setEditingPatient(null);
      showSuccessMessage("Patient registration updated successfully.");
    } catch (error) {
      console.error("Error updating patient registration:", error);
      setPatientEditError(error.message || "Unable to update patient registration.");
    } finally {
      setPatientEditSaving(false);
    }
  };

  const confirmDeletePatient = async () => {
    if (!patientToDelete) return;

    setPatientDeleteError("");
    setPatientDeleteSaving(true);
    try {
      const response = await fetch("/api/admin/patient-registrations", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ patientId: patientToDelete.id }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || "Unable to delete patient registration.");
      }

      setPatients((currentPatients) =>
        currentPatients.filter((patient) => patient.id !== patientToDelete.id),
      );
      setPatientCount((currentCount) => Math.max(0, currentCount - 1));
      setPatientToDelete(null);
      showSuccessMessage("Patient account and profile deleted. Related records were retained.");
    } catch (error) {
      console.error("Error deleting patient registration:", error);
      setPatientDeleteError(error.message || "Unable to delete patient registration.");
    } finally {
      setPatientDeleteSaving(false);
    }
  };

  const openPatientEmailModal = (patient) => {
    setEmailPatient(patient);
    setEmailSubject("");
    setEmailMessage("");
    setEmailFormError("");
  };

  const sendPatientEmail = async () => {
    if (!emailPatient || !emailSubject.trim() || !emailMessage.trim()) {
      setEmailFormError("Subject and message are required.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailPatient.email)) {
      setEmailFormError("The selected patient's email address is invalid.");
      return;
    }
    setEmailFormError("");
    setEmailSending(true);
    try {
      const response = await fetch("/api/admin/patient-registrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientId: emailPatient.id,
          subject: emailSubject,
          message: emailMessage,
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        const requestError = new Error(result.error || "Unable to send email.");
        requestError.code = result.code;
        throw requestError;
      }
      showSuccessMessage(`Email sent to ${emailPatient.email}.`);
      setEmailPatient(null);
    } catch (error) {
      console.error("Error sending patient email:", error);
      setEmailFormError(error.message || "Unable to send email. Please try again.");
      if (error.code === "SMTP_NOT_CONFIGURED") {
        setEmailConfigured(false);
      }
    } finally {
      setEmailSending(false);
    }
  };

  const filteredPatients = patients.filter((patient) => {
    const search = patientSearch.trim().toLowerCase();
    return (
      !search ||
      patient.name.toLowerCase().includes(search) ||
      patient.email.toLowerCase().includes(search)
    );
  });
  const verifiedPatientCount = patients.filter(
    (patient) => patient.emailVerified === true,
  ).length;
  const recentlyRegisteredCount = patients.filter((patient) => {
    if (!patient.createdAt) return false;
    const createdAt = new Date(patient.createdAt);
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    return !Number.isNaN(createdAt.getTime()) && createdAt >= thirtyDaysAgo;
  }).length;
  const getPatientInitials = (name) =>
    (name || "NA")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase();

  const submitApplicationDecision = async (doctor, decision, reason = "") => {
    setReviewingDoctorId(doctor.id);
    try {
      const response = await fetch("/api/admin/review-doctor-application", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          doctorId: doctor.id,
          decision,
          reason,
          isVip: false,
          admin: {
            email: adminData?.email || "",
            name: adminData ? `${adminData.firstName || ""} ${adminData.lastName || ""}`.trim() : "",
          },
        }),
      });

      const result = await response.json();

      if (result.success) {
        showSuccessMessage(
          decision === "approved"
            ? `Dr. ${doctor.firstName} ${doctor.lastName} has been approved.` +
                (result.emailSent
                  ? ` Welcome email sent to ${doctor.email}.`
                  : ` Warning: application approved, but the welcome email could not be sent${result.emailError ? ` (${result.emailError})` : " — check SendGrid configuration."}`)
            : decision === "more_info_requested"
            ? `Questions/comments sent to Dr. ${doctor.firstName} ${doctor.lastName}.` +
                (result.emailSent ? "" : ` Warning: status saved, but the email could not be sent${result.emailError ? ` (${result.emailError})` : " — check SendGrid configuration."}`)
            : `Application from Dr. ${doctor.firstName} ${doctor.lastName} has been rejected.` +
                (result.emailSent ? "" : ` Warning: notification email could not be sent${result.emailError ? ` (${result.emailError})` : " — check SendGrid configuration."}`),
        );
        await loadRegisteredDoctors();
        setRejectModalDoctor(null);
        setRejectReasonInput("");
        setQuestionsModalDoctor(null);
        setQuestionsInput("");
      } else {
        setErrors({ submit: result.error || "Failed to update application status." });
      }
    } catch (error) {
      console.error("Error reviewing doctor application:", error);
      setErrors({ submit: "An error occurred while updating the application. Please try again." });
    } finally {
      setReviewingDoctorId(null);
    }
  };

  const handleApproveApplication = (doctor) => {
    submitApplicationDecision(doctor, "approved");
  };

  const openRejectModal = (doctor) => {
    setRejectModalDoctor(doctor);
    setRejectReasonInput("");
  };

  const confirmRejectApplication = () => {
    if (!rejectModalDoctor) return;
    submitApplicationDecision(rejectModalDoctor, "rejected", rejectReasonInput.trim());
  };

  const openQuestionsModal = (doctor) => {
    setQuestionsModalDoctor(doctor);
    setQuestionsInput("");
  };

  const sendApplicationQuestions = () => {
    if (!questionsModalDoctor || !questionsInput.trim()) return;
    submitApplicationDecision(questionsModalDoctor, "more_info_requested", questionsInput.trim());
  };

  const toggleDoctorStatus = async (doctorId, currentStatus) => {
    setUpdateLoading(doctorId); // Use the new state variable

    try {
      const { doc, updateDoc } = await import("firebase/firestore");
      const doctorRef = doc(db, "doctors", doctorId);
      const newStatus = !currentStatus;

      await updateDoc(doctorRef, {
        isActive: newStatus,
        updatedAt: new Date().toISOString(),
      });

      // Update local state
      setRegisteredDoctors((prevDoctors) =>
        prevDoctors.map((doctor) =>
          doctor.id === doctorId ? { ...doctor, isActive: newStatus } : doctor,
        ),
      );

      showSuccessMessage(
        `Doctor ${newStatus ? "enabled" : "disabled"} successfully!`,
      );
    } catch (error) {
      console.error("Error updating doctor status:", error);
      alert("Failed to update doctor status. Please try again.");
    } finally {
      setUpdateLoading(null); // Use the new state variable
    }
  };

  // Add toggle function for VIP doctors
  const toggleVipDoctorStatus = async (doctorId, currentStatus) => {
    setUpdateLoading(doctorId);

    try {
      const { doc, updateDoc } = await import("firebase/firestore");
      const vipDoctorRef = doc(db, "vipDoctors", doctorId);
      const newStatus = !currentStatus;

      await updateDoc(vipDoctorRef, {
        isActive: newStatus,
        updatedAt: new Date().toISOString(),
      });

      // Update local state
      setVipDoctors((prevDoctors) =>
        prevDoctors.map((doctor) =>
          doctor.id === doctorId ? { ...doctor, isActive: newStatus } : doctor,
        ),
      );

      showSuccessMessage(
        `VIP Doctor ${newStatus ? "enabled" : "disabled"} successfully!`,
      );
    } catch (error) {
      console.error("Error updating VIP doctor status:", error);
      alert("Failed to update VIP doctor status. Please try again.");
    } finally {
      setUpdateLoading(null);
    }
  };

  // Start editing a doctor
  const startEditingDoctor = (doctor) => {
    setEditingDoctor(doctor);
    setEditFormData({
      firstName: doctor.firstName || "",
      lastName: doctor.lastName || "",
      age: doctor.age || "",
      gender: doctor.gender || "",
      username: doctor.username || "",
      email: doctor.email || "",
      phoneNumber: doctor.phoneNumber || "",
      doctorType: doctor.doctorType || "",
      specialization: doctor.specialization || "",
      medicalCondition: doctor.medicalCondition || "",
      licenseNumber: doctor.licenseNumber || "",
      healthcareProviderId: doctor.healthcareProviderId || "",
      experience: doctor.experience || "",
      hospitalAffiliation: doctor.hospitalAffiliation || "",
      consultationFee: doctor.consultationFee || "",
      bio: doctor.bio || "",
    });
    setActiveSection("edit-doctor");
  };

  // Handle edit form input change
  const handleEditInputChange = (e) => {
    const { name, value } = e.target;
    setEditFormData((prev) => ({
      ...prev,
      [name]: value,
    }));

    // Reset specialization when doctor type changes
    if (name === "doctorType") {
      setEditFormData((prev) => ({
        ...prev,
        specialization: "",
      }));
    }
  };

  // Save edited doctor
  const handleSaveEdit = async (e) => {
    e.preventDefault();
    setEditLoading(true);

    try {
      const isVip = editingDoctor.doctorCategory === "VIP" || editingDoctor.isVip;
      
      // Call the API to update the doctor
      const response = await fetch("/api/admin/update-doctor", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          doctorId: editingDoctor.id,
          isVip: isVip,
          updateData: editFormData,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText || "Delete request failed");
      }

      const result = await response.json();

      if (result.success) {
        showSuccessMessage("Doctor updated successfully!");

        // Update local state
        if (isVip) {
          setVipDoctors((prev) =>
            prev.map((d) =>
              d.id === editingDoctor.id ? { ...d, ...editFormData } : d
            )
          );
        } else {
          setRegisteredDoctors((prev) =>
            prev.map((d) =>
              d.id === editingDoctor.id ? { ...d, ...editFormData } : d
            )
          );
        }

        // Go back to doctors list
        setEditingDoctor(null);
        setEditFormData({});
        setActiveSection("doctors");
      } else {
        alert(result.error || "Failed to update doctor. Please try again.");
      }
    } catch (error) {
      console.error("Error updating doctor:", error);
      alert("An error occurred while updating the doctor. Please try again.");
    } finally {
      setEditLoading(false);
    }
  };

  // Cancel editing
  const cancelEditing = () => {
    setEditingDoctor(null);
    setEditFormData({});
    setActiveSection("doctors");
  };

  // Confirm delete doctor
  const confirmDeleteDoctor = (doctor) => {
    setDoctorToDelete(doctor);
    setShowDeleteModal(true);
  };

  // Delete doctor
  const handleDeleteDoctor = async () => {
    if (!doctorToDelete) return;

    setDeleteLoading(doctorToDelete.id);
    setShowDeleteModal(false);

    try {
      const isVip = doctorToDelete.doctorCategory === "VIP" || doctorToDelete.isVip;

      // Call the API to delete the doctor using POST method
      const response = await fetch("/api/admin/delete-doctor", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          doctorId: doctorToDelete.id,
          isVip: isVip,
        }),
      });

      const result = await response.json();

      if (result.success) {
        showSuccessMessage("Doctor deleted successfully from database and authentication!");

        // Update local state
        if (isVip) {
          setVipDoctors((prev) => prev.filter((d) => d.id !== doctorToDelete.id));
        } else {
          setRegisteredDoctors((prev) =>
            prev.filter((d) => d.id !== doctorToDelete.id)
          );
        }

        // If viewing the deleted doctor's profile, go back to list
        if (selectedDoctorProfile?.id === doctorToDelete.id) {
          setSelectedDoctorProfile(null);
          setActiveSection("doctors");
        }
      } else {
        alert(result.error || "Failed to delete doctor. Please try again.");
      }
    } catch (error) {
      console.error("Error deleting doctor:", error);
      alert("An error occurred while deleting the doctor. Please try again.");
    } finally {
      setDeleteLoading(null);
      setDoctorToDelete(null);
    }
  };

  // Get specialization options for edit form
  const getEditSpecializationOptions = () => {
    return doctorSpecializations[editFormData.doctorType] || [];
  };

  // Doctor specializations based on doctor type
  const doctorSpecializations = {
    medical: [
      {
        value: "general-physician",
        label: "General Physician (For any general medical conditions)",
      },
      { value: "child-specialist", label: "Child Specialist" },
      {
        value: "gynecologist",
        label: "Gynecologist (Women reproductive health)",
      },
      { value: "cardiologist", label: "Cardiologist (Heart related issues)" },
      { value: "ent-specialist", label: "ENT Specialist (Ear and Nose)" },
      {
        value: "dermatologist",
        label: "Dermatologist (Skin, hair, and nail doctor)",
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
        value: "dietitian",
        label: "Dietitian (Expert on food and nutrition health)",
      },
      {
        value: "psychotherapist",
        label: "Psychotherapist (Mental and emotional health)",
      },
      {
        value: "beautician",
        label: "Beautician (Beauty and skincare specialist)",
      },
      {
        value: "massage-therapist",
        label: "Massage Therapist (Physical wellness)",
      },
      {
        value: "fitness-trainer",
        label: "Fitness Trainer (Physical fitness and exercise)",
      },
    ],
    eastern: [
      { value: "hakeemi", label: "Hakeemi (Traditional Islamic medicine)" },
      { value: "ayurvedic", label: "Ayurvedic (Traditional Indian medicine)" },
      { value: "acupuncturist", label: "Acupuncturist (Traditional Chinese medicine)" },
    ],
    homeopathy: [{ value: "homeopathy", label: "Homeopathy" }],
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));

    // Clear specific error when user starts typing
    if (errors[name]) {
      setErrors((prev) => ({
        ...prev,
        [name]: "",
      }));
    }

    // Reset specialization when doctor type changes
    if (name === "doctorType") {
      setFormData((prev) => ({
        ...prev,
        specialization: "",
      }));
    }
  };

  // Handler for VIP form input changes
  const handleVipInputChange = (e) => {
    const { name, value } = e.target;
    setVipFormData((prev) => ({
      ...prev,
      [name]: value,
    }));

    // Clear specific error when user starts typing
    if (vipErrors[name]) {
      setVipErrors((prev) => ({
        ...prev,
        [name]: "",
      }));
    }

    // Reset specialization when doctor type changes
    if (name === "doctorType") {
      setVipFormData((prev) => ({
        ...prev,
        specialization: "",
      }));
    }
  };


  const validateForm = () => {
    const newErrors = {};

    // Basic validation
    if (!formData.firstName.trim())
      newErrors.firstName = "First name is required";
    if (!formData.lastName.trim()) newErrors.lastName = "Last name is required";
    if (!formData.age || formData.age < 1 || formData.age > 120)
      newErrors.age = "Valid age (1-120) is required";
    if (!formData.gender) newErrors.gender = "Gender is required";
    if (!formData.username.trim()) newErrors.username = "Username is required";
    if (!formData.email.trim()) newErrors.email = "Email is required";
    if (!formData.phoneNumber.trim())
      newErrors.phoneNumber = "Phone number is required";
    if (!formData.password) newErrors.password = "Password is required";
    if (!formData.doctorType) newErrors.doctorType = "Doctor type is required";
    if (!formData.specialization)
      newErrors.specialization = "Specialization is required";
    if (!formData.licenseNumber.trim())
      newErrors.licenseNumber = "License number is required";
    if (!formData.healthcareProviderId.trim())
      newErrors.healthcareProviderId = "Healthcare Provider ID is required";

    // Enhanced email validation
    const emailRegex =
      /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
    if (formData.email && !emailRegex.test(formData.email)) {
      newErrors.email =
        "Please enter a valid email address format (e.g., user@example.com)";
    }

    // Enhanced password validation
    if (formData.password) {
      if (formData.password.length < 10) {
        newErrors.password = "Password must be at least 10 characters long";
      } else {
        const hasUppercase = /[A-Z]/.test(formData.password);
        const hasLowercase = /[a-z]/.test(formData.password);
        const hasNumber = /\d/.test(formData.password);

        if (!hasUppercase) {
          newErrors.password =
            "Password must contain at least one uppercase letter";
        } else if (!hasLowercase) {
          newErrors.password =
            "Password must contain at least one lowercase letter";
        } else if (!hasNumber) {
          newErrors.password = "Password must contain at least one number";
        }
      }
    }

    // Phone number validation
    const cleanPhone = formData.phoneNumber.replace(/\D/g, "");
    if (formData.phoneNumber && cleanPhone.length < 10) {
      newErrors.phoneNumber = "Phone number must be at least 10 digits";
    } else if (formData.phoneNumber && cleanPhone.length > 15) {
      newErrors.phoneNumber = "Phone number cannot exceed 15 digits";
    }

    // Healthcare Provider ID validation
    if (formData.healthcareProviderId.trim()) {
      const idValidation = validateHealthcareProviderId(
        formData.healthcareProviderId,
        formData.doctorType,
      );
      if (!idValidation.isValid) {
        newErrors.healthcareProviderId = idValidation.error;
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Validation for VIP doctor form
  const validateVipForm = () => {
    const newErrors = {};

    // Basic validation for VIP doctors
    if (!vipFormData.firstName.trim()) newErrors.firstName = "First name is required";
    if (!vipFormData.lastName.trim()) newErrors.lastName = "Last name is required";
    if (!vipFormData.age || vipFormData.age < 1 || vipFormData.age > 120) newErrors.age = "Valid age (1-120) is required";
    if (!vipFormData.gender) newErrors.gender = "Gender is required";
    if (!vipFormData.username.trim()) newErrors.username = "Username is required";
    if (!vipFormData.email.trim()) newErrors.email = "Email is required";
    if (!vipFormData.phoneNumber.trim()) newErrors.phoneNumber = "Phone number is required";
    if (!vipFormData.password) newErrors.password = "Password is required";
    if (!vipFormData.doctorType) newErrors.doctorType = "Doctor type is required";
    if (!vipFormData.specialization) newErrors.specialization = "Specialization is required";
    if (!vipFormData.licenseNumber.trim()) newErrors.licenseNumber = "License number is required";
    if (!vipFormData.healthcareProviderId.trim()) newErrors.healthcareProviderId = "Healthcare Provider ID is required";
    // Removed validation for fields that are no longer in the VIP form

    // Email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (vipFormData.email && !emailRegex.test(vipFormData.email)) {
      newErrors.email = "Invalid email format";
    }

    // Phone number validation
    const cleanPhone = vipFormData.phoneNumber.replace(/\D/g, '');
    if (vipFormData.phoneNumber && cleanPhone.length < 10) {
      newErrors.phoneNumber = "Phone number must be at least 10 digits";
    }

    setVipErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const validateHealthcareProviderId = (id, doctorType) => {
    const formats = {
      medical: { prefix: "MD", label: "Medical Doctor" },
      wellness: { prefix: "WL", label: "Wellness Provider" },
      homeopathy: { prefix: "HO", label: "Homeopathy" },
      eastern: { prefix: "ES", label: "Eastern/Herbal Medicine" },
    };

    if (!doctorType || !formats[doctorType]) {
      return { isValid: false, error: "Please select doctor type first" };
    }

    const expectedFormat = formats[doctorType];
    const regex = new RegExp(`^${expectedFormat.prefix}\\d{4}$`);

    if (!regex.test(id)) {
      return {
        isValid: false,
        error: `Healthcare Provider ID must be in format ${expectedFormat.prefix}xxxx (e.g., ${expectedFormat.prefix}1234) for ${expectedFormat.label}`,
      };
    }

    return { isValid: true };
  };

  const handleLogout = async () => {
    if (isLoggingOut) {
      return;
    }

    setIsLoggingOut(true);
    localStorage.removeItem("userData");
    localStorage.removeItem("isAdmin");
    showSuccessMessage("Admin logged out successfully!");

    if (typeof document !== "undefined") {
      document.body.classList.remove("patient-dashboard-active");
    }

    window.dispatchEvent(new Event("storage"));

    router.push("/admin-login");
  };

  const {
    showWarning: showSessionTimeoutModal,
    secondsLeft: sessionTimeoutSecondsLeft,
    stayLoggedIn: handleStayLoggedIn,
    logoutNow: handleSessionLogoutNow,
  } = useInactivityLogout({
    enabled: isAuthenticated && !isLoggingOut,
    inactivityMs: 5 * 60 * 1000,
    warningMs: 20 * 1000,
    onAutoLogout: handleLogout,
  });

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    setLoading(true);
    setErrors({});

    try {
      // Format phone number with country code
      const formattedPhoneNumber = `${formData.countryCode}${formData.phoneNumber}`;

      const doctorData = {
        ...formData,
        phoneNumber: formattedPhoneNumber,
        userType: "doctor",
        registeredAt: new Date().toISOString(),
        isActive: true,
        createdBy: "admin",
      };

      // Register the doctor using the existing signUpUser function
      const result = await signUpUser(doctorData);

      if (result.success) {
        showSuccessMessage("Doctor registered successfully!");

        // Reset form
        setFormData({
          firstName: "",
          lastName: "",
          age: "",
          gender: "",
          username: "",
          email: "",
          phoneNumber: "",
          countryCode: "+1",
          password: "",
          doctorType: "",
          specialization: "",
          medicalCondition: "",
          licenseNumber: "",
          healthcareProviderId: "",
          experience: "",
          hospitalAffiliation: "",
          consultationFee: "",
          bio: "",
        });

        // Reload the doctors list
        await loadRegisteredDoctors();
      } else {
        setErrors({ submit: result.error });
      }
    } catch (error) {
      console.error("Error registering doctor:", error);
      setErrors({
        submit:
          "An error occurred while registering the doctor. Please try again.",
      });
    } finally {
      setLoading(false);
    }
  };

  // Handler for VIP doctor submission
  const handleVipSubmit = async (e) => {
    e.preventDefault();

    if (!validateVipForm()) {
      return;
    }

    setVipLoading(true);
    setVipErrors({});

    try {
      // Register VIP doctor using the new function
      const result = await registerVipDoctor(vipFormData);

      if (result.success) {
        showSuccessMessage("VIP Doctor registered successfully!");

        // Reset VIP form
        setVipFormData({
          firstName: "",
          lastName: "",
          age: "",
          gender: "",
          username: "",
          email: "",
          phoneNumber: "",
          countryCode: "+1",
          password: "",
          doctorType: "",
          specialization: "",
          medicalCondition: "",
          licenseNumber: "",
          healthcareProviderId: "",
        });

        // Reload VIP doctors list
        await loadVipDoctors();
      } else {
        setVipErrors({
          submit: result.error || "Failed to register VIP doctor. Please try again.",
        });
      }
    } catch (error) {
      console.error("Error registering VIP doctor:", error);
      setVipErrors({
        submit: "An error occurred while registering the VIP doctor. Please try again.",
      });
    } finally {
      setVipLoading(false);
    }
  };

  // Handler for VIP doctor cleanup
  const handleCleanupVipDoctors = async () => {
    setCleanupLoading(true);
    try {
      const result = await cleanupVipDoctorsFromDoctorsCollection();
      if (result.success) {
        showSuccessMessage("VIP doctor duplicates cleaned successfully!");
        await loadRegisteredDoctors(); // Reload to reflect changes
      } else {
        alert("Failed to clean VIP doctor duplicates. Please try again.");
      }
    } catch (error) {
      console.error("Error cleaning VIP doctor duplicates:", error);
      alert("An error occurred during cleanup. Please try again.");
    } finally {
      setCleanupLoading(false);
    }
  };


  const getExpectedIdFormat = () => {
    const formats = {
      medical: "MDxxxx (e.g., MD1234)",
      wellness: "WLxxxx (e.g., WL1234)",
      homeopathy: "HOxxxx (e.g., HO1234)",
      eastern: "ESxxxx (e.g., ES1234)",
    };
    return formats[formData.doctorType] || "Select doctor type first";
  };

  const getSpecializationOptions = () => {
    return doctorSpecializations[formData.doctorType] || [];
  };

  // Function to load VIP doctors from Firestore
  const loadVipDoctors = async () => {
    try {
      const vipDoctorsRef = collection(db, "vipDoctors");
      const querySnapshot = await getDocs(vipDoctorsRef);

      const vipDoctorsList = [];
      querySnapshot.forEach((doc) => {
        vipDoctorsList.push({
          id: doc.id,
          ...doc.data()
        });
      });

      setVipDoctors(vipDoctorsList);
    } catch (error) {
      console.error("Error loading VIP doctors:", error);
    }
  };

  // Function to filter doctors based on type
  const getFilteredDoctors = () => {
    const allDoctors = [
      ...registeredDoctors.filter(d => !d.isVip && d.doctorStatus !== "VIP").map(d => ({...d, doctorCategory: 'Normal'})),
      ...vipDoctors.map(d => ({...d, doctorCategory: 'VIP'}))
    ];

    if (doctorFilter === "all") {
      return allDoctors;
    } else if (doctorFilter === "medical") {
      return allDoctors.filter(d => d.doctorType === "medical");
    } else if (doctorFilter === "wellness") {
      return allDoctors.filter(d => d.doctorType === "wellness");
    } else if (doctorFilter === "alternative") {
      return allDoctors.filter(d => d.doctorType === "homeopathy" || d.doctorType === "eastern");
    } else if (doctorFilter === "vip") {
      return allDoctors.filter(d => d.doctorCategory === "VIP");
    }
    return allDoctors;
  };

  // Function to view doctor profile
  const viewDoctorProfile = (doctor) => {
    setSelectedDoctorProfile(doctor);
    setActiveSection("doctor-profile");
  };

  const styles = {
    heading: {
      fontFamily: "Gilroy-Bold, sans-serif",
    },
    subheading: {
      fontFamily: "Gilroy-Medium, sans-serif",
      boxShadow: "none",
    },
    bold: {
      fontFamily: "Gilroy-Bold, sans-serif",
    },
  };

  // Helper: get currency symbol based on doctor category
  const getCurrencySymbol = (doctor) => {
    return doctor?.doctorCategory === 'VIP' || doctor?.isVip ? '$' : 'Rs.';
  };

  // Helper: get currency class based on doctor category
  const getCurrencyClass = (doctor) => {
    return doctor?.doctorCategory === 'VIP' || doctor?.isVip ? 'fee-dollars' : 'fee-rupees';
  };

  if (!isAuthenticated) {
    return (
      <div className="d-flex justify-content-center align-items-center min-vh-100">
        <div className="spinner-border text-primary" role="status">
          <span className="visually-hidden">Loading...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-dashboard">
      {/* Success Message Component */}
      {successMessage.isVisible && (
        <SuccessMessage
          message={successMessage.message}
          isVisible={successMessage.isVisible}
          onClose={hideSuccessMessage}
        />
      )}

      <SessionTimeoutModal
        isOpen={showSessionTimeoutModal}
        secondsLeft={sessionTimeoutSecondsLeft}
        onStayLoggedIn={handleStayLoggedIn}
        onLogoutNow={handleSessionLogoutNow}
      />

      {/* Mobile Hamburger Menu */}
      <button
        className={`admin-hamburger d-lg-none ${sidebarOpen ? 'open' : ''}`}
        onClick={() => setSidebarOpen(!sidebarOpen)}
      >
        <span className="hamburger-line"></span>
        <span className="hamburger-line"></span>
        <span className="hamburger-line"></span>
      </button>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="admin-mobile-overlay d-lg-none"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Desktop Sidebar */}
      <div className="d-none d-lg-block">
        <aside className="admin-sidebar">
          <div className="sidebar-logo">
            <Image
              src="/images/navlogo1.svg"
              alt="Medcrossing Logo"
              width={150}
              height={40}
              className="nav-logo-img"
              style={{ filter: "brightness(0) invert(1)" }}
            />
          </div>
          <nav>
            <ul className="sidebar-nav">
              <li className="nav-item">
                <button
                  onClick={() => setActiveSection("dashboard")}
                  className={`sidebar-btn ${activeSection === "dashboard" ? "active" : ""}`}
                >
                  <Image src="/images/dashboard.svg" alt="Dashboard" width={20} height={20} className="sidebar-icon" style={{ filter: "brightness(0) invert(1)" }} />
                  Dashboard
                </button>
              </li>
              <li className="nav-item">
                <button
                  onClick={() => setActiveSection("applications")}
                  className={`sidebar-btn ${activeSection === "applications" ? "active" : ""}`}
                >
                  <FontAwesomeIcon icon={faClipboardCheck} className="sidebar-icon" />
                  Doctor Applications
                  {pendingApplications.length > 0 && (
                    <span className="sidebar-badge">{pendingApplications.length}</span>
                  )}
                </button>
              </li>
              <li className="nav-item">
                <button
                  onClick={() => setActiveSection("doctors")}
                  className={`sidebar-btn ${activeSection === "doctors" || activeSection === "doctor-profile" || activeSection === "edit-doctor" ? "active" : ""}`}
                >
                  <FontAwesomeIcon icon={faUsers} className="sidebar-icon" />
                  Registered Doctors
                  <span className="sidebar-badge">{registeredDoctors.length + vipDoctors.length}</span>
                </button>
              </li>
              <li className="nav-item">
                <button
                  onClick={() => setActiveSection("register-vip")}
                  className={`sidebar-btn vip-btn ${activeSection === "register-vip" ? "active" : ""}`}
                >
                  <FontAwesomeIcon icon={faCrown} className="sidebar-icon" />
                  Register VIP Doctor
                </button>
              </li>
              <li className="nav-item">
                <button
                  onClick={() => {
                    setActiveSection("patients");
                    loadPatients();
                  }}
                  className={`sidebar-btn ${activeSection === "patients" ? "active" : ""}`}
                >
                  <FontAwesomeIcon icon={faUser} className="sidebar-icon" />
                  Patient Registrations
                  <span className="sidebar-badge">{patientCount}</span>
                </button>
              </li>
              <li className="nav-item">
                <button
                  onClick={() => setActiveSection("consultations")}
                  className={`sidebar-btn ${activeSection === "consultations" ? "active" : ""}`}
                >
                  <FontAwesomeIcon icon={faStethoscope} className="sidebar-icon" />
                  Consultations
                </button>
              </li>
            </ul>
          </nav>
          <div className="sidebar-footer">
            <div className="sidebar-footer-text">Medcrossing Admin v2.0</div>
          </div>
        </aside>
      </div>

      {/* Mobile Sidebar */}
      <div className={`admin-mobile-sidebar d-lg-none ${sidebarOpen ? "open" : ""}`}>
        <div className="sidebar-logo" style={{ padding: "0 20px 20px" }}>
          <Image
            src="/images/navlogo1.svg"
            alt="Medcrossing Logo"
            width={150}
            height={40}
            className="nav-logo-img"
            style={{ filter: "brightness(0) invert(1)" }}
          />
        </div>
        <nav>
          <ul className="sidebar-nav">
            <li className="nav-item">
              <button
                onClick={() => { setActiveSection("dashboard"); setSidebarOpen(false); }}
                className={`sidebar-btn ${activeSection === "dashboard" ? "active" : ""}`}
              >
                <Image src="/images/dashboard.svg" alt="Dashboard" width={20} height={20} className="sidebar-icon" style={{ filter: "brightness(0) invert(1)" }} />
                Dashboard
              </button>
            </li>
            <li className="nav-item">
              <button
                onClick={() => { setActiveSection("applications"); setSidebarOpen(false); }}
                className={`sidebar-btn ${activeSection === "applications" ? "active" : ""}`}
              >
                <FontAwesomeIcon icon={faClipboardCheck} className="sidebar-icon" />
                Doctor Applications
                {pendingApplications.length > 0 && (
                  <span className="sidebar-badge">{pendingApplications.length}</span>
                )}
              </button>
            </li>
            <li className="nav-item">
              <button
                onClick={() => { setActiveSection("doctors"); setSidebarOpen(false); }}
                className={`sidebar-btn ${activeSection === "doctors" || activeSection === "doctor-profile" || activeSection === "edit-doctor" ? "active" : ""}`}
              >
                <FontAwesomeIcon icon={faUsers} className="sidebar-icon" />
                Registered Doctors
                <span className="sidebar-badge">{registeredDoctors.length + vipDoctors.length}</span>
              </button>
            </li>
            <li className="nav-item">
              <button
                onClick={() => { setActiveSection("register-vip"); setSidebarOpen(false); }}
                className={`sidebar-btn vip-btn ${activeSection === "register-vip" ? "active" : ""}`}
              >
                <FontAwesomeIcon icon={faCrown} className="sidebar-icon" />
                Register VIP Doctor
              </button>
            </li>
            <li className="nav-item">
              <button
                onClick={() => {
                  setActiveSection("patients");
                  setSidebarOpen(false);
                  loadPatients();
                }}
                className={`sidebar-btn ${activeSection === "patients" ? "active" : ""}`}
              >
                <FontAwesomeIcon icon={faUser} className="sidebar-icon" />
                Patient Registrations
                <span className="sidebar-badge">{patientCount}</span>
              </button>
            </li>
            <li className="nav-item">
              <button
                onClick={() => { setActiveSection("consultations"); setSidebarOpen(false); }}
                className={`sidebar-btn ${activeSection === "consultations" ? "active" : ""}`}
              >
                <FontAwesomeIcon icon={faStethoscope} className="sidebar-icon" />
                Consultations
              </button>
            </li>
          </ul>
        </nav>
      </div>

      {/* Main Content */}
      <main className="admin-main">
        {/* Header */}
        <header className="admin-header">
          <div className="header-breadcrumb">
            <h1 className="breadcrumb-title">
              {activeSection === "dashboard"
                ? "Dashboard"
                : activeSection === "applications"
                  ? "Doctor Applications"
                  : activeSection === "doctors"
                  ? "Registered Doctors"
                  : activeSection === "register-vip"
                    ? "Register VIP Doctor"
                    : activeSection === "patients"
                      ? "Patient Registrations"
                    : activeSection === "consultations"
                      ? "Consultations"
                    : activeSection === "doctor-profile"
                      ? "Doctor Profile"
                      : activeSection === "edit-doctor"
                        ? "Edit Doctor"
                        : "Dashboard"}
            </h1>
            <p className="breadcrumb-subtitle">Admin Panel / {activeSection === "dashboard" ? "Overview" : activeSection.replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase())}</p>
          </div>

          <div className="header-profile">
            <div
              className="profile-dropdown-container"
              style={{ position: "relative" }}
            >
              <div
                onClick={() => setShowProfileDropdown(!showProfileDropdown)}
                className="profile-avatar"
                style={{
                  background: "#1a1a2e",
                  padding: "6px",
                  borderRadius: "50%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                }}
              >
                <Image
                  src="/images/profileavatar.svg"
                  alt="Admin"
                  width={42}
                  height={42}
                  style={{ borderRadius: "50%" }}
                />
              </div>

              {showProfileDropdown && (
                <div className="profile-dropdown">
                  <div className="dropdown-info">
                    <div className="dropdown-name">Admin Panel</div>
                    <div className="dropdown-email">{adminData ? adminData.email : "admin@medcrossing.com"}</div>
                  </div>
                  <div className="dropdown-actions">
                    <button onClick={handleLogout} className="logout-btn">
                      <FontAwesomeIcon icon={faSignOutAlt} />
                      Logout
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Dashboard Content */}
        {activeSection === "dashboard" && (
          <>
            {/* Welcome Banner */}
            <section className="welcome-banner">
              <div className="welcome-content">
                <Image
                  src="/images/username.svg"
                  alt="Welcome"
                  width={80}
                  height={80}
                  className="welcome-avatar"
                />
                <div className="welcome-text">
                  <h2 className="welcome-title">Welcome Back, Admin</h2>
                  <p className="welcome-subtitle">Medical Professional Management System</p>
                  <p className="welcome-desc">Manage doctor registrations and oversee medical professional activities.</p>
                </div>
              </div>
            </section>

            {/* Dashboard Stats Cards */}
            <section className="stats-grid">
              <div className="stat-card stat-total" onClick={() => { setActiveSection("doctors"); setDoctorFilter("all"); }}>
                <div className="stat-icon-wrapper">
                  <FontAwesomeIcon icon={faUsers} />
                </div>
                <div className="stat-number">{registeredDoctors.length + vipDoctors.length}</div>
                <div className="stat-label">Total Doctors</div>
                <button className="stat-action" onClick={() => { setActiveSection("doctors"); setDoctorFilter("all"); }}>
                  View All →
                </button>
              </div>

              <div className="stat-card stat-total">
                <div className="stat-icon-wrapper">
                  <FontAwesomeIcon icon={faUser} />
                </div>
                <div className="stat-number">{patientCount}</div>
                <div className="stat-label">Registered Patients</div>
              </div>

              <div className="stat-card stat-medical" onClick={() => { setActiveSection("doctors"); setDoctorFilter("medical"); }}>
                <div className="stat-icon-wrapper">
                  <FontAwesomeIcon icon={faStethoscope} />
                </div>
                <div className="stat-number">
                  {[...registeredDoctors, ...vipDoctors].filter(d => d.doctorType === "medical" && d.isActive !== false).length}
                </div>
                <div className="stat-label">Active Medical Doctors</div>
                <button className="stat-action" onClick={() => { setActiveSection("doctors"); setDoctorFilter("medical"); }}>
                  View Medical →
                </button>
              </div>

              <div className="stat-card stat-wellness" onClick={() => { setActiveSection("doctors"); setDoctorFilter("wellness"); }}>
                <div className="stat-icon-wrapper">
                  <FontAwesomeIcon icon={faGlobe} />
                </div>
                <div className="stat-number">
                  {[...registeredDoctors, ...vipDoctors].filter(d => d.doctorType === "wellness" && d.isActive !== false).length}
                </div>
                <div className="stat-label">Active Wellness Providers</div>
                <button className="stat-action" onClick={() => { setActiveSection("doctors"); setDoctorFilter("wellness"); }}>
                  View Wellness →
                </button>
              </div>

              <div className="stat-card stat-alternative" onClick={() => { setActiveSection("doctors"); setDoctorFilter("alternative"); }}>
                <div className="stat-icon-wrapper">
                  <FontAwesomeIcon icon={faLeaf} />
                </div>
                <div className="stat-number">
                  {[...registeredDoctors, ...vipDoctors].filter(d => (d.doctorType === "homeopathy" || d.doctorType === "eastern") && d.isActive !== false).length}
                </div>
                <div className="stat-label">Active Alternative Medicine</div>
                <button className="stat-action" onClick={() => { setActiveSection("doctors"); setDoctorFilter("alternative"); }}>
                  View Alternative →
                </button>
              </div>

              <div className="stat-card stat-vip" onClick={() => { setActiveSection("doctors"); setDoctorFilter("vip"); }}>
                <div className="stat-icon-wrapper">
                  <FontAwesomeIcon icon={faCrown} />
                </div>
                <div className="stat-number">{vipDoctors.filter(d => d.isActive !== false).length}</div>
                <div className="stat-label">Active VIP Doctors</div>
                <button className="stat-action" onClick={() => { setActiveSection("doctors"); setDoctorFilter("vip"); }}>
                  View VIP →
                </button>
              </div>
            </section>
          </>
        )}

        {/* Register Doctor Section */}
        {activeSection === "applications" && (
          <div className="doctors-section">
            <div className="doctors-header">
              <h2 className="doctors-title">
                Pending Doctor Applications
                <span className="title-count">{pendingApplications.length}</span>
              </h2>
            </div>

            {errors.submit && (
              <div className="reg-alert reg-alert-danger">
                <FontAwesomeIcon icon={faTimes} />
                {errors.submit}
              </div>
            )}

            <div className="doctors-body">
              {pendingApplications.length === 0 ? (
                <div className="doctors-empty">
                  <div className="empty-icon">
                    <FontAwesomeIcon icon={faClipboardCheck} />
                  </div>
                  <h5 className="empty-title">No pending applications</h5>
                  <p className="empty-desc">
                    Self-registered doctors will show up here for review before they can access the doctor dashboard.
                  </p>
                </div>
              ) : (
                <div className="doctors-grid">
                  {pendingApplications
                    .sort((a, b) => new Date(b.appliedAt || b.createdAt || 0) - new Date(a.appliedAt || a.createdAt || 0))
                    .map((doctor) => (
                      <div key={doctor.id} className="doctor-card">
                        <div className="doctor-card-header">
                          <div className="doctor-avatar-circle">
                            {doctor.firstName?.[0]}{doctor.lastName?.[0]}
                          </div>
                          <div className="doctor-header-info">
                            <h4 className="doctor-name">
                              {getDoctorDisplayName(doctor.firstName, doctor.lastName)}
                            </h4>
                            <span
                              style={{
                                display: "inline-block",
                                padding: "2px 10px",
                                borderRadius: "12px",
                                fontSize: "12px",
                                fontWeight: 600,
                                backgroundColor: "#FFF3CD",
                                color: "#856404",
                              }}
                            >
                              {doctor.applicationStatus === "more_info_requested"
                                ? "More Information Requested"
                                : "Pending Review"}
                            </span>
                          </div>
                        </div>

                        <div style={{ padding: "0 16px 16px" }}>
                          <p style={{ margin: "8px 0", fontSize: "14px" }}>
                            <FontAwesomeIcon icon={faEnvelope} style={{ width: 16, marginRight: 8, color: "#8C181B" }} />
                            {doctor.email}
                          </p>
                          <p style={{ margin: "8px 0", fontSize: "14px" }}>
                            <FontAwesomeIcon icon={faPhone} style={{ width: 16, marginRight: 8, color: "#8C181B" }} />
                            {doctor.phoneNumber || "—"}
                          </p>
                          <p style={{ margin: "8px 0", fontSize: "14px" }}>
                            <FontAwesomeIcon icon={faStethoscope} style={{ width: 16, marginRight: 8, color: "#8C181B" }} />
                            {doctor.doctorType || "—"} · {doctor.specialization || "—"}
                          </p>
                          <p style={{ margin: "8px 0", fontSize: "14px" }}>
                            <FontAwesomeIcon icon={faIdCard} style={{ width: 16, marginRight: 8, color: "#8C181B" }} />
                            License: {doctor.licenseNumber || "—"} · Provider ID: {doctor.healthcareProviderId || "—"}
                          </p>
                          {doctor.experience && (
                            <p style={{ margin: "8px 0", fontSize: "14px" }}>
                              Experience: {doctor.experience}
                            </p>
                          )}
                          {doctor.hospitalAffiliation && (
                            <p style={{ margin: "8px 0", fontSize: "14px" }}>
                              Affiliation: {doctor.hospitalAffiliation}
                            </p>
                          )}
                          {doctor.appliedAt && (
                            <p style={{ margin: "8px 0", fontSize: "12px", color: "#6c757d" }}>
                              Applied {new Date(doctor.appliedAt).toLocaleDateString()}
                            </p>
                          )}
                          {doctor.applicationReviewMessages?.length > 0 && (
                            <div style={{ marginTop: "12px", padding: "10px", background: "#f8f9fa", borderRadius: "8px" }}>
                              <strong style={{ fontSize: "13px" }}>Previously sent questions/comments</strong>
                              {doctor.applicationReviewMessages
                                .slice()
                                .sort((a, b) => new Date(b.sentAt) - new Date(a.sentAt))
                                .map((entry, index) => (
                                  <div key={`${entry.sentAt}-${index}`} style={{ marginTop: "8px", fontSize: "12px" }}>
                                    <div style={{ whiteSpace: "pre-wrap" }}>{entry.message}</div>
                                    <span style={{ color: "#6c757d" }}>
                                      {entry.sentAt ? new Date(entry.sentAt).toLocaleString() : "Date unavailable"}
                                      {entry.sentBy ? ` · ${entry.sentBy}` : ""}
                                    </span>
                                  </div>
                                ))}
                            </div>
                          )}
                          {getSafeExternalUrl(doctor.cvUrl) && (
                            <a
                              href={getSafeExternalUrl(doctor.cvUrl)}
                              download={doctor.cvFileName || "doctor-cv"}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{
                                display: "inline-block",
                                marginTop: "4px",
                                color: "#8C181B",
                                fontSize: "14px",
                                fontWeight: 600,
                                textDecoration: "none",
                              }}
                            >
                              Download CV{doctor.cvFileName ? ` (${doctor.cvFileName})` : ""}
                            </a>
                          )}

                          <div style={{ display: "flex", gap: "10px", marginTop: "16px" }}>
                            <button
                              onClick={() => handleApproveApplication(doctor)}
                              disabled={reviewingDoctorId === doctor.id}
                              style={{
                                flex: 1,
                                padding: "10px",
                                borderRadius: "8px",
                                border: "none",
                                backgroundColor: "#1e7e34",
                                color: "#fff",
                                fontWeight: 600,
                                cursor: reviewingDoctorId === doctor.id ? "wait" : "pointer",
                                opacity: reviewingDoctorId === doctor.id ? 0.7 : 1,
                              }}
                            >
                              <FontAwesomeIcon icon={faCheck} style={{ marginRight: 6 }} />
                              Approve
                            </button>
                            <button
                              onClick={() => openQuestionsModal(doctor)}
                              disabled={reviewingDoctorId === doctor.id}
                              style={{
                                flex: 1,
                                padding: "10px",
                                borderRadius: "8px",
                                border: "1px solid #8C181B",
                                backgroundColor: "#fff",
                                color: "#8C181B",
                                fontWeight: 600,
                                cursor: reviewingDoctorId === doctor.id ? "wait" : "pointer",
                                opacity: reviewingDoctorId === doctor.id ? 0.7 : 1,
                              }}
                            >
                              <FontAwesomeIcon icon={faEnvelope} style={{ marginRight: 6 }} />
                              Questions / Comments
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Questions / Comments Modal */}
        {questionsModalDoctor && (
          <div
            style={{
              position: "fixed", top: 0, left: 0, right: 0, bottom: 0,
              backgroundColor: "rgba(0,0,0,0.6)", display: "flex",
              alignItems: "center", justifyContent: "center", zIndex: 10000, padding: "16px",
            }}
            onClick={() => !reviewingDoctorId && setQuestionsModalDoctor(null)}
          >
            <div
              style={{ backgroundColor: "#fff", borderRadius: "12px", padding: "24px", maxWidth: "480px", width: "100%" }}
              onClick={(e) => e.stopPropagation()}
            >
              <h5 style={{ marginBottom: "6px" }}>
                Questions / Comments for {getDoctorDisplayName(questionsModalDoctor.firstName, questionsModalDoctor.lastName)}
              </h5>
              <p style={{ fontSize: "13px", color: "#6c757d", marginBottom: "4px" }}>
                {questionsModalDoctor.email}
              </p>
              <p style={{ fontSize: "13px", color: "#6c757d", marginBottom: "14px" }}>
                The applicant will receive a branded email and the application will remain available for review.
              </p>
              <textarea
                value={questionsInput}
                onChange={(e) => setQuestionsInput(e.target.value)}
                placeholder="What information or clarification is needed?"
                rows={5}
                style={{ width: "100%", padding: "10px", borderRadius: "8px", border: "1px solid #dee2e6", marginBottom: "16px", fontFamily: "inherit" }}
              />
              <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                <button
                  onClick={() => setQuestionsModalDoctor(null)}
                  disabled={!!reviewingDoctorId}
                  style={{ flex: 1, padding: "10px", borderRadius: "8px", border: "1px solid #dee2e6", backgroundColor: "#fff", cursor: "pointer" }}
                >
                  Cancel
                </button>
                <button
                  onClick={() => { setQuestionsModalDoctor(null); openRejectModal(questionsModalDoctor); }}
                  disabled={!!reviewingDoctorId}
                  style={{ padding: "10px", borderRadius: "8px", border: "1px solid #dc3545", backgroundColor: "#fff", color: "#dc3545", cursor: "pointer" }}
                >
                  <FontAwesomeIcon icon={faBan} style={{ marginRight: 6 }} /> Reject
                </button>
                <button
                  onClick={sendApplicationQuestions}
                  disabled={!!reviewingDoctorId || !questionsInput.trim()}
                  style={{ flex: 1, padding: "10px", borderRadius: "8px", border: "none", backgroundColor: "#8C181B", color: "#fff", fontWeight: 600, cursor: "pointer", opacity: reviewingDoctorId || !questionsInput.trim() ? 0.7 : 1 }}
                >
                  {reviewingDoctorId ? "Sending..." : "Send Email"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Reject Application Modal */}
        {rejectModalDoctor && (
          <div
            style={{
              position: "fixed",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: "rgba(0,0,0,0.6)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 10000,
              padding: "16px",
            }}
            onClick={() => !reviewingDoctorId && setRejectModalDoctor(null)}
          >
            <div
              style={{
                backgroundColor: "#fff",
                borderRadius: "12px",
                padding: "24px",
                maxWidth: "440px",
                width: "100%",
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <h5 style={{ marginBottom: "6px" }}>
                Reject application — {getDoctorDisplayName(rejectModalDoctor.firstName, rejectModalDoctor.lastName)}?
              </h5>
              <p style={{ fontSize: "13px", color: "#6c757d", marginBottom: "14px" }}>
                An optional reason will be included in the email sent to the applicant. This action cannot be undone from here.
              </p>
              <textarea
                value={rejectReasonInput}
                onChange={(e) => setRejectReasonInput(e.target.value)}
                placeholder="Reason (optional)"
                rows={3}
                style={{
                  width: "100%",
                  padding: "10px",
                  borderRadius: "8px",
                  border: "1px solid #dee2e6",
                  marginBottom: "16px",
                  fontFamily: "inherit",
                }}
              />
              <div style={{ display: "flex", gap: "10px" }}>
                <button
                  onClick={() => setRejectModalDoctor(null)}
                  disabled={!!reviewingDoctorId}
                  style={{
                    flex: 1,
                    padding: "10px",
                    borderRadius: "8px",
                    border: "1px solid #dee2e6",
                    backgroundColor: "#fff",
                    cursor: "pointer",
                  }}
                >
                  Cancel
                </button>
                <button
                  onClick={confirmRejectApplication}
                  disabled={!!reviewingDoctorId}
                  style={{
                    flex: 1,
                    padding: "10px",
                    borderRadius: "8px",
                    border: "none",
                    backgroundColor: "#dc3545",
                    color: "#fff",
                    fontWeight: 600,
                    cursor: reviewingDoctorId ? "wait" : "pointer",
                    opacity: reviewingDoctorId ? 0.7 : 1,
                  }}
                >
                  {reviewingDoctorId ? "Rejecting..." : "Confirm Reject"}
                </button>
              </div>
            </div>
          </div>
        )}

        {activeSection === "patients" && (
          <div className="doctors-section patient-registrations-section">
            <div className="doctors-header patient-registrations-header">
              <h2 className="doctors-title">
                Patient Registrations
                <span className="title-count">{patients.length}</span>
              </h2>
              <div className="patient-search">
                <FontAwesomeIcon icon={faSearch} aria-hidden="true" />
                <input
                  type="search"
                  value={patientSearch}
                  onChange={(event) => setPatientSearch(event.target.value)}
                  placeholder="Search patients by name or email..."
                  aria-label="Search patient registrations"
                />
              </div>
            </div>

            {patientsError && (
              <div className={`reg-alert ${emailConfigured ? "reg-alert-danger" : "patient-config-alert"}`} role="alert">
                <FontAwesomeIcon icon={emailConfigured ? faTimes : faInfoCircle} />
                <span>
                  {emailConfigured
                    ? patientsError
                    : "Email delivery requires SMTP configuration. Patient registrations are available, but email sending is currently unavailable."}
                </span>
              </div>
            )}
            {!patientsError && !emailConfigured && (
              <div className="patient-config-alert" role="status">
                <FontAwesomeIcon icon={faInfoCircle} />
                <span>Email delivery requires SMTP configuration. Patient registrations are available, but email sending is currently unavailable.</span>
              </div>
            )}

            <div className="patient-summary-grid">
              <div className="patient-summary-card">
                <span className="patient-summary-icon"><FontAwesomeIcon icon={faUsers} /></span>
                <div><strong>{patients.length}</strong><span>Total Patients</span></div>
              </div>
              <div className="patient-summary-card">
                <span className="patient-summary-icon verified"><FontAwesomeIcon icon={faCheckCircle} /></span>
                <div><strong>{verifiedPatientCount}</strong><span>Verified Emails</span></div>
              </div>
              <div className="patient-summary-card">
                <span className="patient-summary-icon recent"><FontAwesomeIcon icon={faClock} /></span>
                <div><strong>{recentlyRegisteredCount}</strong><span>Recently Registered <small>(30 days)</small></span></div>
              </div>
            </div>

            <div className="doctors-body patient-table-body">
              {patientsLoading ? (
                <div className="doctors-empty">Loading patient registrations...</div>
              ) : filteredPatients.length === 0 ? (
                <div className="doctors-empty">
                  <div className="empty-icon">
                    <FontAwesomeIcon icon={faUsers} />
                  </div>
                  <h5 className="empty-title">
                    {patientSearch ? "No patients match your search" : "No patient registrations found"}
                  </h5>
                  <p className="empty-desc">
                    {patientSearch ? "Try another name or email address." : "Registered patients will appear here."}
                  </p>
                </div>
              ) : (
                <div className="patient-table-scroll">
                  <table className="patient-registrations-table">
                    <thead>
                      <tr>
                        <th>Patient</th>
                        <th>Email Address</th>
                        <th>Phone Number</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredPatients.map((patient) => (
                        <tr key={patient.id}>
                          <td>
                            <div className="patient-table-name">
                              <span className="patient-initials" aria-hidden="true">{getPatientInitials(patient.name)}</span>
                              <span>{patient.name || "Name unavailable"}</span>
                            </div>
                          </td>
                          <td><a className="patient-email" href={`mailto:${patient.email}`}>{patient.email}</a></td>
                          <td>{patient.phoneNumber || "—"}</td>
                          <td className="patient-actions-cell">
                            <div className="patient-row-actions">
                              <button
                                className="patient-email-button"
                                onClick={() => openPatientEmailModal(patient)}
                              >
                                <FontAwesomeIcon icon={faEnvelope} aria-hidden="true" />
                                Send Email
                              </button>
                              <button
                                className="patient-row-action patient-row-edit"
                                onClick={() => openPatientEditModal(patient)}
                                aria-label={`Edit ${patient.name}`}
                                title="Edit patient"
                              >
                                <FontAwesomeIcon icon={faEdit} aria-hidden="true" />
                                Edit
                              </button>
                              <button
                                className="patient-row-action patient-row-delete"
                                onClick={() => {
                                  setPatientToDelete(patient);
                                  setPatientDeleteError("");
                                }}
                                aria-label={`Delete ${patient.name}`}
                                title="Delete patient"
                              >
                                <FontAwesomeIcon icon={faTrash} aria-hidden="true" />
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {activeSection === "consultations" && <AdminConsultations />}

        {emailPatient && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="patient-email-title"
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 2000,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "20px",
              backgroundColor: "rgba(0,0,0,0.55)",
            }}
          >
            <div className="patient-email-modal">
              <div className="patient-email-modal-header">
                <div>
                  <span className="patient-email-modal-kicker">MedCrossing</span>
                  <h2 id="patient-email-title">Send Email</h2>
                </div>
                <button className="patient-email-modal-close" onClick={() => setEmailPatient(null)} disabled={emailSending} aria-label="Close email dialog">
                  <FontAwesomeIcon icon={faTimes} />
                </button>
              </div>
              <p className="patient-email-recipient">
                <strong>{emailPatient.name}</strong><span>{emailPatient.email}</span>
              </p>
              {emailFormError && <div className="patient-email-error" role="alert">{emailFormError}</div>}
              <label htmlFor="patient-email-subject">Subject</label>
              <input
                id="patient-email-subject"
                value={emailSubject}
                onChange={(event) => setEmailSubject(event.target.value)}
                placeholder="Enter an email subject"
              />
              <label htmlFor="patient-email-message">Message</label>
              <textarea
                id="patient-email-message"
                value={emailMessage}
                onChange={(event) => setEmailMessage(event.target.value)}
                placeholder="Write your message to the patient..."
                rows={7}
              />
              <div className="patient-email-modal-actions">
                <button
                  onClick={() => setEmailPatient(null)}
                  disabled={emailSending}
                  className="patient-email-cancel"
                >
                  Cancel
                </button>
                <button
                  onClick={sendPatientEmail}
                  disabled={emailSending || !emailSubject.trim() || !emailMessage.trim()}
                  className="patient-email-submit"
                >
                  <FontAwesomeIcon icon={faEnvelope} />
                  {emailSending ? "Sending..." : "Send Email"}
                </button>
              </div>
            </div>
          </div>
        )}

        {editingPatient && (
          <div
            className="patient-modal-overlay"
            role="dialog"
            aria-modal="true"
            aria-labelledby="patient-edit-title"
          >
            <form className="patient-edit-modal" onSubmit={savePatientEdits}>
              <div className="patient-edit-modal-header">
                <div>
                  <span className="patient-email-modal-kicker">MedCrossing</span>
                  <h2 id="patient-edit-title">Edit Patient</h2>
                </div>
                <button
                  type="button"
                  className="patient-email-modal-close"
                  onClick={() => setEditingPatient(null)}
                  disabled={patientEditSaving}
                  aria-label="Close edit dialog"
                >
                  <FontAwesomeIcon icon={faTimes} />
                </button>
              </div>
              {patientEditError && (
                <div className="patient-email-error" role="alert">{patientEditError}</div>
              )}
              <div className="patient-edit-fields">
                <div>
                  <label htmlFor="patient-edit-first-name">First name</label>
                  <input
                    id="patient-edit-first-name"
                    autoComplete="given-name"
                    value={patientEditData.firstName}
                    onChange={(event) =>
                      setPatientEditData((current) => ({
                        ...current,
                        firstName: event.target.value,
                      }))
                    }
                    required
                    maxLength={100}
                  />
                </div>
                <div>
                  <label htmlFor="patient-edit-last-name">Last name</label>
                  <input
                    id="patient-edit-last-name"
                    autoComplete="family-name"
                    value={patientEditData.lastName}
                    onChange={(event) =>
                      setPatientEditData((current) => ({
                        ...current,
                        lastName: event.target.value,
                      }))
                    }
                    required
                    maxLength={100}
                  />
                </div>
              </div>
              <label htmlFor="patient-edit-email">Email address</label>
              <input
                id="patient-edit-email"
                type="email"
                autoComplete="email"
                value={patientEditData.email}
                onChange={(event) =>
                  setPatientEditData((current) => ({
                    ...current,
                    email: event.target.value,
                  }))
                }
                required
                maxLength={254}
              />
              <label htmlFor="patient-edit-phone">Phone number</label>
              <input
                id="patient-edit-phone"
                type="tel"
                autoComplete="tel"
                value={patientEditData.phoneNumber}
                onChange={(event) =>
                  setPatientEditData((current) => ({
                    ...current,
                    phoneNumber: event.target.value,
                  }))
                }
                maxLength={30}
              />
              <div className="patient-email-modal-actions">
                <button
                  type="button"
                  onClick={() => setEditingPatient(null)}
                  disabled={patientEditSaving}
                  className="patient-email-cancel"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={patientEditSaving}
                  className="patient-email-submit"
                >
                  <FontAwesomeIcon icon={faSave} />
                  {patientEditSaving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        )}

        {patientToDelete && (
          <div
            className="patient-modal-overlay"
            role="dialog"
            aria-modal="true"
            aria-labelledby="patient-delete-title"
          >
            <div className="patient-delete-modal">
              <div className="patient-delete-icon">
                <FontAwesomeIcon icon={faTrash} aria-hidden="true" />
              </div>
              <h2 id="patient-delete-title">Delete patient account?</h2>
              <p>
                This permanently deletes <strong>{patientToDelete.name}</strong>&apos;s
                Firebase account and patient profile.
              </p>
              <p className="patient-delete-retention">
                Appointments, consultations, health records, uploads, and payment
                history will be retained.
              </p>
              {patientDeleteError && (
                <div className="patient-email-error" role="alert">{patientDeleteError}</div>
              )}
              <div className="patient-email-modal-actions">
                <button
                  type="button"
                  onClick={() => setPatientToDelete(null)}
                  disabled={patientDeleteSaving}
                  className="patient-email-cancel"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={confirmDeletePatient}
                  disabled={patientDeleteSaving}
                  className="patient-delete-confirm"
                >
                  <FontAwesomeIcon icon={faTrash} />
                  {patientDeleteSaving ? "Deleting..." : "Delete Patient"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* VIP Doctor Registration Section */}
        {activeSection === "register-vip" && (
          <div className="register-section vip">
            <div className="register-header">
              <div className="register-header-icon vip-icon">
                <FontAwesomeIcon icon={faCrown} />
              </div>
              <div className="register-header-text">
                <h2>VIP Doctor Registration</h2>
                <p>Register premium VIP doctors with exclusive privileges</p>
              </div>
              <button
                onClick={() => setShowVipForm(!showVipForm)}
                className="register-toggle-btn"
              >
                {showVipForm ? (
                  <><FontAwesomeIcon icon={faTimes} /> Hide Form</>
                ) : (
                  <><FontAwesomeIcon icon={faCrown} /> Add VIP Doctor</>
                )}
              </button>
            </div>

            <div className="register-body">
              {vipErrors.submit && (
                <div className="reg-alert reg-alert-danger">
                  <FontAwesomeIcon icon={faTimes} />
                  {vipErrors.submit}
                </div>
              )}

              {showVipForm && (
              <form onSubmit={handleVipSubmit} className="reg-form">
                <div className="reg-section-title">
                  <FontAwesomeIcon icon={faUser} />
                  Personal Information
                </div>
                <div className="reg-grid">
                  <div className={`reg-field ${vipErrors.firstName ? 'has-error' : ''}`}>
                    <label>First Name</label>
                    <input
                      type="text"
                      name="firstName"
                      value={vipFormData.firstName}
                      onChange={handleVipInputChange}
                      placeholder="Enter first name"
                    />
                    {vipErrors.firstName && <span className="reg-error">{vipErrors.firstName}</span>}
                  </div>
                  <div className={`reg-field ${vipErrors.lastName ? 'has-error' : ''}`}>
                    <label>Last Name</label>
                    <input
                      type="text"
                      name="lastName"
                      value={vipFormData.lastName}
                      onChange={handleVipInputChange}
                      placeholder="Enter last name"
                    />
                    {vipErrors.lastName && <span className="reg-error">{vipErrors.lastName}</span>}
                  </div>
                  <div className={`reg-field ${vipErrors.age ? 'has-error' : ''}`}>
                    <label>Age</label>
                    <input
                      type="number"
                      name="age"
                      value={vipFormData.age}
                      onChange={handleVipInputChange}
                      placeholder="Enter age"
                    />
                    {vipErrors.age && <span className="reg-error">{vipErrors.age}</span>}
                  </div>
                  <div className={`reg-field ${vipErrors.gender ? 'has-error' : ''}`}>
                    <label>Gender</label>
                    <select
                      name="gender"
                      value={vipFormData.gender}
                      onChange={handleVipInputChange}
                    >
                      <option value="">Select Gender</option>
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                      <option value="other">Other</option>
                    </select>
                    {vipErrors.gender && <span className="reg-error">{vipErrors.gender}</span>}
                  </div>
                </div>

                <div className="reg-section-title">
                  <FontAwesomeIcon icon={faEnvelope} />
                  Account Details
                </div>
                <div className="reg-grid">
                  <div className={`reg-field ${vipErrors.username ? 'has-error' : ''}`}>
                    <label>Username</label>
                    <input
                      type="text"
                      name="username"
                      value={vipFormData.username}
                      onChange={handleVipInputChange}
                      placeholder="Enter username"
                    />
                    {vipErrors.username && <span className="reg-error">{vipErrors.username}</span>}
                  </div>
                  <div className={`reg-field ${vipErrors.email ? 'has-error' : ''}`}>
                    <label>Email Address</label>
                    <input
                      type="email"
                      name="email"
                      value={vipFormData.email}
                      onChange={handleVipInputChange}
                      placeholder="Enter email"
                    />
                    {vipErrors.email && <span className="reg-error">{vipErrors.email}</span>}
                  </div>
                  <div className={`reg-field ${vipErrors.phoneNumber ? 'has-error' : ''}`}>
                    <label>Phone Number</label>
                    <div className="reg-phone-group">
                      <select
                        name="countryCode"
                        value={vipFormData.countryCode}
                        onChange={handleVipInputChange}
                        className="reg-country-code"
                      >
                        <option value="+1">+1 (US)</option>
                        <option value="+92">+92 (PK)</option>
                        <option value="+44">+44 (UK)</option>
                        <option value="+91">+91 (IN)</option>
                      </select>
                      <input
                        type="tel"
                        name="phoneNumber"
                        value={vipFormData.phoneNumber}
                        onChange={handleVipInputChange}
                        placeholder="Enter phone number"
                      />
                    </div>
                    {vipErrors.phoneNumber && <span className="reg-error">{vipErrors.phoneNumber}</span>}
                  </div>
                  <div className={`reg-field ${vipErrors.password ? 'has-error' : ''}`}>
                    <label>Password</label>
                    <input
                      type="password"
                      name="password"
                      value={vipFormData.password}
                      onChange={handleVipInputChange}
                      placeholder="Enter password"
                    />
                    {vipErrors.password && <span className="reg-error">{vipErrors.password}</span>}
                  </div>
                </div>

                <div className="reg-section-title">
                  <FontAwesomeIcon icon={faIdCard} />
                  Professional Details
                </div>
                <div className="reg-grid">
                  <div className={`reg-field ${vipErrors.doctorType ? 'has-error' : ''}`}>
                    <label>Doctor Type</label>
                    <select
                      name="doctorType"
                      value={vipFormData.doctorType}
                      onChange={handleVipInputChange}
                    >
                      <option value="">Select Doctor Type</option>
                      <option value="medical">Medical Doctor</option>
                      <option value="wellness">Wellness Provider</option>
                      <option value="homeopathy">Homeopathy</option>
                      <option value="eastern">Eastern Medicine</option>
                    </select>
                    {vipErrors.doctorType && <span className="reg-error">{vipErrors.doctorType}</span>}
                  </div>
                  <div className={`reg-field ${vipErrors.specialization ? 'has-error' : ''}`}>
                    <label>Specialization</label>
                    <select
                      name="specialization"
                      value={vipFormData.specialization}
                      onChange={handleVipInputChange}
                    >
                      <option value="">Select Specialization</option>
                      {doctorSpecializations[vipFormData.doctorType]?.map((option, index) => (
                        <option key={index} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                    {vipErrors.specialization && <span className="reg-error">{vipErrors.specialization}</span>}
                  </div>
                </div>

                {vipFormData.specialization === "other" && (
                  <div className="reg-grid reg-grid-single">
                    <div className={`reg-field ${vipErrors.medicalCondition ? 'has-error' : ''}`}>
                      <label>Medical Condition</label>
                      <input
                        type="text"
                        name="medicalCondition"
                        value={vipFormData.medicalCondition}
                        onChange={handleVipInputChange}
                        placeholder="Enter medical condition"
                      />
                      {vipErrors.medicalCondition && <span className="reg-error">{vipErrors.medicalCondition}</span>}
                    </div>
                  </div>
                )}

                <div className="reg-grid">
                  <div className={`reg-field ${vipErrors.licenseNumber ? 'has-error' : ''}`}>
                    <label>License Number</label>
                    <input
                      type="text"
                      name="licenseNumber"
                      value={vipFormData.licenseNumber}
                      onChange={handleVipInputChange}
                      placeholder="Enter license number"
                    />
                    {vipErrors.licenseNumber && <span className="reg-error">{vipErrors.licenseNumber}</span>}
                  </div>
                  <div className={`reg-field ${vipErrors.healthcareProviderId ? 'has-error' : ''}`}>
                    <label>Healthcare Provider ID</label>
                    <input
                      type="text"
                      name="healthcareProviderId"
                      value={vipFormData.healthcareProviderId}
                      onChange={handleVipInputChange}
                      placeholder="Enter healthcare provider ID"
                    />
                    {vipErrors.healthcareProviderId && <span className="reg-error">{vipErrors.healthcareProviderId}</span>}
                  </div>
                </div>

                <div className="register-footer">
                  <button
                    type="submit"
                    disabled={vipLoading}
                    className="register-submit-btn vip"
                  >
                    {vipLoading ? (
                      <>
                        <span className="spinner-sm"></span>
                        Registering VIP Doctor...
                      </>
                    ) : (
                      <>
                        <FontAwesomeIcon icon={faCrown} />
                        Register VIP Doctor
                      </>
                    )}
                  </button>
                </div>
              </form>
              )}
            </div>
          </div>
        )}

        {/* Registered Doctors Section */}
        {activeSection === "doctors" && (
          <div className="doctors-section">
            <div className="doctors-header">
              <h2 className="doctors-title">
                {doctorFilter === "all" ? "All Registered Doctors" :
                 doctorFilter === "medical" ? "Medical Doctors" :
                 doctorFilter === "wellness" ? "Wellness Providers" :
                 doctorFilter === "alternative" ? "Alternative Medicine" :
                 doctorFilter === "vip" ? "VIP Doctors" : "Registered Doctors"}
                <span className="title-count">{getFilteredDoctors().length}</span>
              </h2>
              <div className="doctors-filters">
                <div className="filter-pills">
                  <button className={`filter-pill filter-all ${doctorFilter === "all" ? "active" : ""}`} onClick={() => setDoctorFilter("all")}>All</button>
                  <button className={`filter-pill filter-medical ${doctorFilter === "medical" ? "active" : ""}`} onClick={() => setDoctorFilter("medical")}>Medical</button>
                  <button className={`filter-pill filter-wellness ${doctorFilter === "wellness" ? "active" : ""}`} onClick={() => setDoctorFilter("wellness")}>Wellness</button>
                  <button className={`filter-pill filter-alternative ${doctorFilter === "alternative" ? "active" : ""}`} onClick={() => setDoctorFilter("alternative")}>Alternative</button>
                  <button className={`filter-pill filter-vip ${doctorFilter === "vip" ? "active" : ""}`} onClick={() => setDoctorFilter("vip")}>VIP</button>
                </div>
                <div className="status-badges">
                  <span className="status-badge active-badge">
                    Active: {getFilteredDoctors().filter(d => d.isActive !== false).length}
                  </span>
                  <span className="status-badge inactive-badge">
                    Inactive: {getFilteredDoctors().filter(d => d.isActive === false).length}
                  </span>
                </div>
              </div>
            </div>

            <div className="doctors-body">
              {getFilteredDoctors().length === 0 ? (
                <div className="doctors-empty">
                  <div className="empty-icon">
                    <FontAwesomeIcon icon={faUserMd} />
                  </div>
                  <h5 className="empty-title">
                    {doctorFilter === "all" ? "No doctors registered yet" : `No ${doctorFilter} doctors found`}
                  </h5>
                  <p className="empty-desc">
                    {doctorFilter === "all"
                      ? "Doctors register themselves — approved applications will appear here."
                      : `No ${doctorFilter} practitioners have been registered yet.`}
                  </p>
                  <button className="empty-action" onClick={() => setActiveSection("applications")}>
                    Review Applications
                  </button>
                </div>
              ) : (
                <div className="doctors-grid">
                  {getFilteredDoctors()
                    .sort((a, b) => new Date(b.registeredAt || b.createdAt) - new Date(a.registeredAt || a.createdAt))
                    .map((doctor, index) => (
                      <div key={doctor.id || index} className={`doctor-card ${doctor.doctorCategory === 'VIP' ? 'vip-card' : ''}`}>
                        <div className="doctor-card-header">
                          <div className="doctor-avatar-circle">
                            {doctor.firstName?.[0]}{doctor.lastName?.[0]}
                          </div>
                          <div className="doctor-header-info">
                            <h4 className="doctor-name" onClick={() => viewDoctorProfile(doctor)}>
                              {getDoctorDisplayName(doctor.firstName, doctor.lastName)}
                              {doctor.doctorCategory === 'VIP' && <span className="vip-tag">VIP</span>}
                            </h4>
                            <div className="doctor-meta">
                              <span>@{doctor.username}</span>
                              <span className="meta-dot"></span>
                              <span>Age {doctor.age}</span>
                              <span className="meta-dot"></span>
                              <span>{doctor.gender}</span>
                            </div>
                          </div>
                          <span className={`doctor-status-badge ${doctor.isActive !== false ? 'status-active' : 'status-inactive'}`}>
                            {doctor.isActive !== false ? "Active" : "Inactive"}
                          </span>
                        </div>

                        <div className="doctor-card-body">
                          <div className="info-row">
                            <span className="info-label">Email</span>
                            <span className="info-value">{doctor.email}</span>
                          </div>
                          <div className="info-row">
                            <span className="info-label">Phone</span>
                            <span className="info-value">{doctor.phoneNumber}</span>
                          </div>
                          <div className="info-row">
                            <span className="info-label">Provider</span>
                            <span className="info-value"><code>{doctor.healthcareProviderId}</code></span>
                          </div>
                          <div className="info-row">
                            <span className="info-label">License</span>
                            <span className="info-value">{doctor.licenseNumber}</span>
                          </div>
                          {doctor.consultationFee && (
                            <div className="info-row">
                              <span className="info-label">Fee</span>
                              <span className="info-value">
                                <span className={`fee-currency ${getCurrencyClass(doctor)}`}>
                                  {getCurrencySymbol(doctor)} {doctor.consultationFee}
                                </span>
                              </span>
                            </div>
                          )}
                          <div className="info-tags">
                            <span className="info-tag tag-type">{getDoctorTypeDisplay(doctor.doctorType)}</span>
                            <span className="info-tag tag-spec">{getSpecializationDisplay(doctor.specialization)}</span>
                            {doctor.consultationFee && (
                              <span className={`info-tag ${doctor.doctorCategory === 'VIP' ? 'tag-fee-dollar' : 'tag-fee'}`}>
                                {getCurrencySymbol(doctor)} {doctor.consultationFee}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="doctor-card-footer">
                          <span className="card-date">
                            {doctor.registeredAt
                              ? new Date(doctor.registeredAt).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" })
                              : doctor.createdAt
                                ? new Date(doctor.createdAt).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" })
                                : "N/A"}
                          </span>
                          <div className="card-actions">
                            <button
                              className={`action-btn action-toggle ${doctor.isActive !== false ? 'disable-btn' : 'enable-btn'}`}
                              onClick={() => doctor.doctorCategory === 'VIP' ? toggleVipDoctorStatus(doctor.id, doctor.isActive !== false) : toggleDoctorStatus(doctor.id, doctor.isActive !== false)}
                              disabled={updateLoading === doctor.id}
                            >
                              {updateLoading === doctor.id ? <span className="spinner-sm"></span> : (
                                <>
                                  <FontAwesomeIcon icon={doctor.isActive !== false ? faToggleOff : faToggleOn} />
                                  {doctor.isActive !== false ? "Disable" : "Enable"}
                                </>
                              )}
                            </button>
                            <button className="action-btn action-view" onClick={() => viewDoctorProfile(doctor)}>
                              <FontAwesomeIcon icon={faEye} /> View
                            </button>
                            <button className="action-btn action-edit" onClick={() => startEditingDoctor(doctor)}>
                              <FontAwesomeIcon icon={faEdit} /> Edit
                            </button>
                            <button
                              className="action-btn action-delete"
                              onClick={() => confirmDeleteDoctor(doctor)}
                              disabled={deleteLoading === doctor.id}
                            >
                              {deleteLoading === doctor.id ? <span className="spinner-sm"></span> : (
                                <><FontAwesomeIcon icon={faTrash} /> Delete</>
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Doctor Profile View Section */}
        {activeSection === "doctor-profile" && selectedDoctorProfile && (
          <div className="doctor-profile-section">
            <div className="profile-header">
              <h2 className="profile-title">
                <span className="profile-icon"><FontAwesomeIcon icon={faUserMd} /></span>
                Doctor Profile
              </h2>
              <div className="profile-actions">
                <button className="profile-action-btn btn-edit" onClick={() => startEditingDoctor(selectedDoctorProfile)}>
                  <FontAwesomeIcon icon={faEdit} /> Edit
                </button>
                <button className="profile-action-btn btn-delete" onClick={() => confirmDeleteDoctor(selectedDoctorProfile)}>
                  <FontAwesomeIcon icon={faTrash} /> Delete
                </button>
                <button className="profile-action-btn btn-back" onClick={() => { setActiveSection("doctors"); setSelectedDoctorProfile(null); }}>
                  <FontAwesomeIcon icon={faArrowLeft} /> Back to List
                </button>
              </div>
            </div>

            <div className="profile-grid">
              <div className="profile-sidebar-card">
                <div className="profile-card-top">
                  <div className="profile-avatar-large">
                    {selectedDoctorProfile.profileImage ? (
                      <img src={selectedDoctorProfile.profileImage} alt="Doctor" />
                    ) : (
                      <FontAwesomeIcon icon={faUserMd} />
                    )}
                  </div>
                  <h3 className="profile-name">
                    {getDoctorDisplayName(selectedDoctorProfile.firstName, selectedDoctorProfile.lastName)}
                  </h3>
                  <p className="profile-type">{getDoctorTypeDisplay(selectedDoctorProfile.doctorType)}</p>
                  <p className="profile-spec">{getSpecializationDisplay(selectedDoctorProfile.specialization)}</p>
                  <div className="profile-badges">
                    <span className={`profile-badge ${selectedDoctorProfile.isActive !== false ? "badge-active" : "badge-inactive"}`}>
                      {selectedDoctorProfile.isActive !== false ? "Active" : "Inactive"}
                    </span>
                    {selectedDoctorProfile.doctorCategory === 'VIP' && (
                      <span className="profile-badge badge-vip">VIP</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="profile-details-card">
                <div className="profile-details-header">
                  <h5>Professional Information</h5>
                </div>
                <div className="profile-details-body">
                  <div className="detail-item">
                    <span className="detail-label">Healthcare Provider ID</span>
                    <span className="detail-value"><code>{selectedDoctorProfile.healthcareProviderId}</code></span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">License Number</span>
                    <span className="detail-value">{selectedDoctorProfile.licenseNumber}</span>
                  </div>
                  {selectedDoctorProfile.experience && (
                    <div className="detail-item">
                      <span className="detail-label">Experience</span>
                      <span className="detail-value">{selectedDoctorProfile.experience} years</span>
                    </div>
                  )}
                  {selectedDoctorProfile.consultationFee && (
                    <div className="detail-item">
                      <span className="detail-label">Consultation Fee</span>
                      <span className="detail-value">
                        <span className={`fee-currency ${getCurrencyClass(selectedDoctorProfile)}`}>
                          {getCurrencySymbol(selectedDoctorProfile)} {selectedDoctorProfile.consultationFee}
                        </span>
                      </span>
                    </div>
                  )}
                  {selectedDoctorProfile.hospitalAffiliation && (
                    <div className="detail-item">
                      <span className="detail-label">Hospital Affiliation</span>
                      <span className="detail-value">{selectedDoctorProfile.hospitalAffiliation}</span>
                    </div>
                  )}
                  <div className="detail-item">
                    <span className="detail-label">Email</span>
                    <span className="detail-value">{selectedDoctorProfile.email}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Phone</span>
                    <span className="detail-value">{selectedDoctorProfile.phoneNumber}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Age</span>
                    <span className="detail-value">{selectedDoctorProfile.age} years</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Gender</span>
                    <span className="detail-value">{selectedDoctorProfile.gender}</span>
                  </div>
                  {selectedDoctorProfile.bio && (
                    <div className="detail-item">
                      <span className="detail-label">Bio</span>
                      <span className="detail-value">{selectedDoctorProfile.bio}</span>
                    </div>
                  )}
                  <div className="detail-item">
                    <span className="detail-label">Registration Date</span>
                    <span className="detail-value">
                      {selectedDoctorProfile.registeredAt
                        ? new Date(selectedDoctorProfile.registeredAt).toLocaleDateString("en-US", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })
                        : selectedDoctorProfile.createdAt
                          ? new Date(selectedDoctorProfile.createdAt).toLocaleDateString("en-US", { day: "numeric", month: "long", year: "numeric" })
                          : "N/A"}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Edit Doctor Section */}
        {activeSection === "edit-doctor" && editingDoctor && (
          <div className="edit-doctor-section">
            <div className="edit-header">
              <h2 className="edit-title">
                <FontAwesomeIcon icon={faEdit} />
                Edit Doctor: {getDoctorDisplayName(editingDoctor.firstName, editingDoctor.lastName)}
                {(editingDoctor.doctorCategory === "VIP" || editingDoctor.isVip) && (
                  <span style={{ background: "linear-gradient(135deg, #b8860b, #D4AF37)", color: "#fff", fontSize: "0.6rem", padding: "2px 8px", borderRadius: "4px", fontWeight: 700, letterSpacing: "1px", textTransform: "uppercase" }}>VIP</span>
                )}
              </h2>
              <button onClick={cancelEditing} className="edit-btn btn-cancel">
                <FontAwesomeIcon icon={faTimes} /> Cancel
              </button>
            </div>

            <form onSubmit={handleSaveEdit}>
              <div className="edit-body">
              <div className="row">
                <div className="col-md-6 mb-3">
                  <label className="form-label fw-medium" style={styles.subheading}>
                    First Name
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    name="firstName"
                    value={editFormData.firstName}
                    onChange={handleEditInputChange}
                    placeholder="Enter first name"
                    required
                  />
                </div>
                <div className="col-md-6 mb-3">
                  <label className="form-label fw-medium" style={styles.subheading}>
                    Last Name
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    name="lastName"
                    value={editFormData.lastName}
                    onChange={handleEditInputChange}
                    placeholder="Enter last name"
                    required
                  />
                </div>
              </div>

              <div className="row">
                <div className="col-md-6 mb-3">
                  <label className="form-label fw-medium" style={styles.subheading}>
                    Age
                  </label>
                  <input
                    type="number"
                    className="form-control"
                    name="age"
                    value={editFormData.age}
                    onChange={handleEditInputChange}
                    placeholder="Enter age"
                    min="1"
                    max="120"
                  />
                </div>
                <div className="col-md-6 mb-3">
                  <label className="form-label fw-medium" style={styles.subheading}>
                    Gender
                  </label>
                  <select
                    className="form-control"
                    name="gender"
                    value={editFormData.gender}
                    onChange={handleEditInputChange}
                  >
                    <option value="">Select Gender</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                  </select>
                </div>
              </div>

              <div className="row">
                <div className="col-md-6 mb-3">
                  <label className="form-label fw-medium" style={styles.subheading}>
                    Username
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    name="username"
                    value={editFormData.username}
                    onChange={handleEditInputChange}
                    placeholder="Enter username"
                  />
                </div>
                <div className="col-md-6 mb-3">
                  <label className="form-label fw-medium" style={styles.subheading}>
                    Email
                  </label>
                  <input
                    type="email"
                    className="form-control"
                    name="email"
                    value={editFormData.email}
                    onChange={handleEditInputChange}
                    placeholder="Enter email"
                    required
                  />
                </div>
              </div>

              <div className="row">
                <div className="col-md-6 mb-3">
                  <label className="form-label fw-medium" style={styles.subheading}>
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    className="form-control"
                    name="phoneNumber"
                    value={editFormData.phoneNumber}
                    onChange={handleEditInputChange}
                    placeholder="Enter phone number"
                  />
                </div>
                <div className="col-md-6 mb-3">
                  <label className="form-label fw-medium" style={styles.subheading}>
                    Doctor Type
                  </label>
                  <select
                    className="form-control"
                    name="doctorType"
                    value={editFormData.doctorType}
                    onChange={handleEditInputChange}
                  >
                    <option value="">Select Doctor Type</option>
                    <option value="medical">Medical Doctor</option>
                    <option value="wellness">Wellness Provider</option>
                    <option value="homeopathy">Homeopathy</option>
                    <option value="eastern">Eastern Medicine</option>
                  </select>
                </div>
              </div>

              <div className="row">
                <div className="col-md-6 mb-3">
                  <label className="form-label fw-medium" style={styles.subheading}>
                    Specialization
                  </label>
                  <select
                    className="form-control"
                    name="specialization"
                    value={editFormData.specialization}
                    onChange={handleEditInputChange}
                  >
                    <option value="">Select Specialization</option>
                    {getEditSpecializationOptions().map((option, index) => (
                      <option key={index} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-md-6 mb-3">
                  <label className="form-label fw-medium" style={styles.subheading}>
                    License Number
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    name="licenseNumber"
                    value={editFormData.licenseNumber}
                    onChange={handleEditInputChange}
                    placeholder="Enter license number"
                  />
                </div>
              </div>

              <div className="row">
                <div className="col-md-6 mb-3">
                  <label className="form-label fw-medium" style={styles.subheading}>
                    Healthcare Provider ID
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    name="healthcareProviderId"
                    value={editFormData.healthcareProviderId}
                    onChange={handleEditInputChange}
                    placeholder="Enter healthcare provider ID"
                  />
                </div>
                <div className="col-md-6 mb-3">
                  <label className="form-label fw-medium" style={styles.subheading}>
                    Experience (years)
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    name="experience"
                    value={editFormData.experience}
                    onChange={handleEditInputChange}
                    placeholder="Enter years of experience"
                  />
                </div>
              </div>

              <div className="row">
                <div className="col-md-6 mb-3">
                  <label className="form-label fw-medium" style={styles.subheading}>
                    Hospital Affiliation
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    name="hospitalAffiliation"
                    value={editFormData.hospitalAffiliation}
                    onChange={handleEditInputChange}
                    placeholder="Enter hospital affiliation"
                  />
                </div>
                <div className="col-md-6 mb-3">
                  <label className="form-label fw-medium" style={styles.subheading}>
                    Consultation Fee ({editingDoctor?.doctorCategory === 'VIP' || editingDoctor?.isVip ? '$' : 'Rs.'})
                  </label>
                  <input
                    type="number"
                    className="form-control"
                    name="consultationFee"
                    value={editFormData.consultationFee}
                    onChange={handleEditInputChange}
                    placeholder="Enter consultation fee"
                    min="0"
                  />
                </div>
              </div>

              {editFormData.specialization === "other" && (
                <div className="mb-3">
                  <label className="form-label fw-medium" style={styles.subheading}>
                    Medical Condition
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    name="medicalCondition"
                    value={editFormData.medicalCondition}
                    onChange={handleEditInputChange}
                    placeholder="Enter medical condition"
                  />
                </div>
              )}

              <div className="mb-3">
                <label className="form-label fw-medium" style={styles.subheading}>
                  Bio
                </label>
                <textarea
                  className="form-control"
                  name="bio"
                  value={editFormData.bio}
                  onChange={handleEditInputChange}
                  placeholder="Enter doctor's bio"
                  rows="3"
                />
              </div>

              <div className="d-flex justify-content-center gap-3 mt-4">
                <button
                  type="button"
                  onClick={cancelEditing}
                  className="edit-btn btn-cancel"
                >
                  <FontAwesomeIcon icon={faTimes} />
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editLoading}
                  className="edit-btn btn-save"
                >
                  {editLoading ? (
                    <>
                      <span className="spinner-sm"></span>
                      Saving...
                    </>
                  ) : (
                    <>
                      <FontAwesomeIcon icon={faSave} />
                      Save Changes
                    </>
                  )}
                </button>
              </div>
              </div>
            </form>
          </div>
        )}

        {/* Delete Confirmation Modal */}
        {showDeleteModal && doctorToDelete && (
          <div className="delete-modal-overlay" onClick={() => { setShowDeleteModal(false); setDoctorToDelete(null); }}>
            <div className="delete-modal" onClick={(e) => e.stopPropagation()}>
              <div className="modal-top">
                <div className="modal-icon">
                  <FontAwesomeIcon icon={faTrash} />
                </div>
                <h3>Delete Doctor</h3>
                <p>
                  Are you sure you want to permanently delete{" "}
                  <strong>{getDoctorDisplayName(doctorToDelete.firstName, doctorToDelete.lastName)}</strong>?
                </p>
                <div className="modal-warning">
                  <strong>⚠ Warning:</strong> This action will permanently remove:
                  <ul>
                    <li>Doctor&apos;s account from Firebase Authentication</li>
                    <li>Doctor&apos;s data from the database</li>
                    <li>All associated appointments</li>
                    <li>All consultation requests</li>
                    <li>All notifications</li>
                  </ul>
                  <p className="warning-highlight">This action cannot be undone!</p>
                </div>
              </div>
              <div className="modal-bottom">
                <button
                  className="modal-btn btn-cancel"
                  onClick={() => {
                    setShowDeleteModal(false);
                    setDoctorToDelete(null);
                  }}
                >
                  Cancel
                </button>
                <button
                  className="modal-btn btn-delete"
                  onClick={handleDeleteDoctor}
                >
                  <FontAwesomeIcon icon={faTrash} />
                  Delete Permanently
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}