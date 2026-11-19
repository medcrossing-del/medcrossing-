"use client";
import React, { useState, useEffect, useMemo, useCallback } from "react";
import Image from "next/image";
import { requireAuth } from "../../lib/authMiddleware";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faBell,
  faUser,
  faSignOutAlt,
  faBars,
} from "@fortawesome/free-solid-svg-icons";
import Vitals from "../../components/Vitals/Vitals";
import Sidebar from "../../components/Sidebar/Sidebar";
import { signOutUser } from "../../lib/auth";
import PatientAppointments from "../../components/PatientDashboard/PatientAppointments";
import PatientMeetings from "../../components/PatientDashboard/PatientMeetings";
import PatientMedicalRecord from "../../components/PatientDashboard/PatientMedicalRecord";
import DoctorPrescriptions from "../../components/PatientDashboard/DoctorPrescriptions";
import PatientProducts from "../../components/PatientDashboard/PatientProducts";
import PatientSettings from "../../components/PatientDashboard/PatientSettings";
import PatientNotifications from "../../components/PatientDashboard/PatientNotifications";
import PatientAppointmentNotifications from "../../components/PatientDashboard/PatientAppointmentNotifications";
import MedicationReminder from "../../components/PatientDashboard/MedicationReminder";
import FindDoctorPage from "../find-doctor/page";
import PaymentPage from "../payment/page";
import DoctorProfile from "../../components/DoctorProfile/DoctorProfile"; // Import the DoctorProfile component
import VipDoctorProfile from "../../components/DoctorProfile/VipDoctorProfile"; // Import the VipDoctorProfile component
import PatientConsultationRequests from "../../components/PatientDashboard/PatientConsultationRequests"; // Import PatientConsultationRequests
import { useRouter } from "next/navigation";
import { useNotifications } from "../../contexts/NotificationContext";
import { getNotificationsByPatient } from "../../lib/notifications";
import LogoutModal from "../../components/LogoutModal/LogoutModal"; // Import the LogoutModal component
import NavigationWarningModal from "../../components/NavigationWarningModal/NavigationWarningModal"; // Import NavigationWarningModal
import { useBeforeUnload } from "../../hooks/useBeforeUnload";
import useInactivityLogout from "../../hooks/useInactivityLogout";
import SessionTimeoutModal from "../../components/SessionTimeoutModal/SessionTimeoutModal";
import { DotLottieReact } from "@lottiefiles/dotlottie-react";
import { db } from "../../lib/firebase";
import { collection, query, where, orderBy, getDocs, limit, addDoc } from "firebase/firestore";
import OnboardingTour from "../../components/Onboarding/OnboardingTour";
import HomePage from "../../components/home/HomePage";
import { buildPatientDashboardTourSteps } from "../../config/patientDashboardTourSteps";
import { hasSeenTour, getOrCreateAnonId } from "../../hooks/useOnboardingTour";
import styles from "./PatientDashboard.module.css";
import InitialsAvatar from "../../components/InitialsAvatar/InitialsAvatar";
import { resolveDisplayName, isDefaultAvatarImage } from "../../utils/avatarUtils";
import Footer from "../../components/Footer/Footer";

const sanitizeProfileImage = (value) => {
  if (!value || typeof value !== "string") {
    return "/images/profileavatar.svg";
  }

  const normalized = value.trim();
  if (!normalized || normalized === "null" || normalized === "undefined") {
    return "/images/profileavatar.svg";
  }

  const isAllowedUrl =
    normalized.startsWith("http://") ||
    normalized.startsWith("https://") ||
    normalized.startsWith("/") ||
    normalized.startsWith("data:image/");

  return isAllowedUrl ? normalized : "/images/profileavatar.svg";
};

// Shown in place of a gated section (Settings, Consultation Requests) when
// browsing as a guest — keeps the sidebar link visible/clickable, but asks
// for a real account before showing anything personal.
const GuestLockedSection = ({ title, message }) => {
  const router = useRouter();
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        padding: "60px 24px",
        maxWidth: "420px",
        margin: "40px auto",
      }}
    >
      <div
        style={{
          width: "56px",
          height: "56px",
          borderRadius: "50%",
          backgroundColor: "#f5e6e7",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          marginBottom: "18px",
          fontSize: "24px",
        }}
      >
        🔒
      </div>
      <h5 style={{ fontFamily: "Gilroy-Bold, sans-serif", color: "#232323", marginBottom: "8px" }}>
        {title}
      </h5>
      <p style={{ fontFamily: "Gilroy-Regular, sans-serif", color: "#6c757d", fontSize: "14px", marginBottom: "22px" }}>
        {message}
      </p>
      <div style={{ display: "flex", gap: "12px" }}>
        <button
          onClick={() => router.push("/login")}
          style={{
            padding: "10px 22px",
            borderRadius: "8px",
            border: "1px solid #8C181B",
            backgroundColor: "#fff",
            color: "#8C181B",
            fontFamily: "Gilroy-Medium, sans-serif",
            fontSize: "14px",
            cursor: "pointer",
          }}
        >
          Log In
        </button>
        <button
          onClick={() => router.push("/signup")}
          style={{
            padding: "10px 22px",
            borderRadius: "8px",
            border: "none",
            backgroundColor: "#8C181B",
            color: "#fff",
            fontFamily: "Gilroy-Medium, sans-serif",
            fontSize: "14px",
            cursor: "pointer",
          }}
        >
          Sign Up
        </button>
      </div>
    </div>
  );
};

const PatientDashboard = () => {
  const [showVitals, setShowVitals] = useState(false);
  const [userData, setUserData] = useState(null);
  const [isGuest, setIsGuest] = useState(false);
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
  const [activeSection, setActiveSection] = useState("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [selectedDoctorId, setSelectedDoctorId] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [tourActive, setTourActive] = useState(false);
  
  // Vitals data state for mobile view
  const [vitalsData, setVitalsData] = useState({
    heartRate: 93,
    bloodPressureSystolic: 104,
    bloodPressureDiastolic: 70,
    glucoseLevel: 150
  });

  // Mobile vitals modal state
  const [showMobileVitalsModal, setShowMobileVitalsModal] = useState(false);
  const [inputValues, setInputValues] = useState({
    heartRate: '',
    bloodPressureSystolic: '',
    bloodPressureDiastolic: '',
    glucoseLevel: ''
  });

  // Appointments state for mobile view
  const [upcomingAppointments, setUpcomingAppointments] = useState([]);
  const profileImageSrc = sanitizeProfileImage(
    userData?.profileImage || userData?.profilePicture || userData?.photoURL,
  );
  const patientDisplayName = resolveDisplayName(userData);

  const router = useRouter();
  const { addNotification, getUnreadCount } = useNotifications();

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    if (sidebarOpen) {
      document.body.style.overflow = "hidden";
    }

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [sidebarOpen]);

  // Protect against browser navigation (but not during logout)
  const {
    showNavigationModal,
    handleNavigationConfirm,
    handleNavigationCancel,
  } = useBeforeUnload(!isLoggingOut && !isGuest); // Disable navigation warning when logging out or browsing as a guest

  // Test function to create notifications manually

  useEffect(() => {
    const initializeDashboard = async () => {
      try {
        // Check authentication first. Patients are allowed to browse the
        // dashboard as guests — we only require a real session at the
        // moment of a crucial action (booking, consultation requests,
        // settings), gated further down / in the relevant components.
        const authCheck = requireAuth("patient");

        let parsedUserData = null;

        if (authCheck.authorized) {
          parsedUserData = {
            ...authCheck.userData,
            profileImage: sanitizeProfileImage(
              authCheck.userData?.profileImage ||
                authCheck.userData?.profilePicture ||
                authCheck.userData?.photoURL,
            ),
          };
          setUserData(parsedUserData);
          setIsGuest(false);
        } else if (authCheck.reason === "WRONG_USER_TYPE") {
          // A doctor account is browsing the patient dashboard — send them
          // to their own dashboard instead of treating them as a guest.
          window.location.href = "/doctor-dashboard";
          return;
        } else {
          setIsGuest(true);
        }

        // Check for section parameter in URL
        const urlParams = new URLSearchParams(window.location.search);
        const section = urlParams.get("section");
        const doctorId = urlParams.get("doctorId");

        if (section) {
          setActiveSection(section);
        } else {
          // Always default to dashboard for all users
          setActiveSection("dashboard");
        }

        if (doctorId) {
          setSelectedDoctorId(doctorId);
          // Determine if it's a VIP doctor based on URL or a flag if available
          // For now, we'll assume the route might indicate this, or a separate parameter
          // For this example, we'll default to 'doctor-profile' and handle VIP in the navigation event
          setActiveSection("doctor-profile");
        }

        // Add body class for mobile navbar hiding
        if (typeof document !== "undefined") {
          document.body.classList.add("patient-dashboard-active");
        }

        // Load notifications from Firestore
        if (parsedUserData?.email) {
          try {
            const notificationsResult = await getNotificationsByPatient(
              parsedUserData.email,
            );

            if (
              notificationsResult.success &&
              notificationsResult.notifications
            ) {

              // Clear existing notifications first to avoid duplicates
              const existingNotifications = JSON.parse(
                localStorage.getItem("medcrossing_notifications") || "[]",
              );

              // Add new notifications to context
              notificationsResult.notifications.forEach((notification) => {
                // Check if notification already exists
                const exists = existingNotifications.find(
                  (existing) =>
                    existing.id === notification.id ||
                    (existing.transactionId &&
                      existing.transactionId === notification.transactionId),
                );

                if (!exists) {
                  addNotification({
                    ...notification,
                    id:
                      notification.id ||
                      `notif_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
                  });
                }
              });
            } else {
            }
          } catch (error) {
            console.error("❌ Error loading notifications:", error);
          }
        } else {
        }

        setIsLoading(false);
      } catch (error) {
        console.error("❌ Error initializing dashboard:", error);
        setIsLoading(false);
      }
    };

    initializeDashboard();

    // Cleanup function to remove body class
    return () => {
      if (typeof document !== "undefined") {
        document.body.classList.remove("patient-dashboard-active");
      }
    };
  }, []);

  // Load vitals data from Firestore
  useEffect(() => {
    const loadLatestVitals = async () => {
      try {
        const userData = JSON.parse(localStorage.getItem('userData') || '{}');
        const patientEmail = userData.email;

        if (!patientEmail) return;

        // Query latest vitals record for this patient
        const vitalsQuery = query(
          collection(db, 'vitals'),
          where('patientEmail', '==', patientEmail),
          orderBy('recordedAt', 'desc'),
          limit(1)
        );

        const querySnapshot = await getDocs(vitalsQuery);
        
        if (!querySnapshot.empty) {
          const latestVitals = querySnapshot.docs[0].data();
          
          // Update vitals state with latest data
          setVitalsData({
            heartRate: latestVitals.heartRate || 93,
            bloodPressureSystolic: latestVitals.bloodPressureSystolic || 104,
            bloodPressureDiastolic: latestVitals.bloodPressureDiastolic || 70,
            glucoseLevel: latestVitals.glucoseLevel || 150
          });
        }
      } catch (error) {
        console.error('Error loading vitals:', error);
      }
    };

    loadLatestVitals();
  }, [showVitals]); // Reload when showVitals changes (after updating)

  // Load upcoming appointments from Firebase
  useEffect(() => {
    const loadUpcomingAppointments = async () => {
      try {
        const userData = JSON.parse(localStorage.getItem('userData') || '{}');
        const patientEmail = userData.email;


        if (!patientEmail) {
          return;
        }

        // Query upcoming appointments for this patient
        const appointmentsQuery = query(
          collection(db, 'appointments'),
          where('patientEmail', '==', patientEmail),
          orderBy('appointmentDate', 'asc'),
          limit(3)
        );

        const querySnapshot = await getDocs(appointmentsQuery);
        

        const appointments = [];
        querySnapshot.forEach((doc) => {
          const data = doc.data();
          appointments.push({
            id: doc.id,
            ...data
          });
        });
        
        setUpcomingAppointments(appointments);
      } catch (error) {
        console.error('❌ Error loading appointments:', error);
      }
    };

    loadUpcomingAppointments();
  }, []);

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

    // Handle navigation to doctor profiles (both normal and VIP)
    const handleNavigateToDoctor = (event) => {
      const { doctorId, isVipDoctor } = event.detail;
      if (doctorId) {
        // Push a proper state to avoid triggering the navigation warning
        window.history.pushState(
          { isDashboardNavigation: true, doctorId, isVipDoctor },
          "",
          `/patient-dashboard?section=${isVipDoctor ? "vip-doctor-profile" : "doctor-profile"}&doctorId=${doctorId}`,
        );
        setSelectedDoctorId(doctorId);
        setActiveSection(isVipDoctor ? "vip-doctor-profile" : "doctor-profile");
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("navigateToDoctor", handleNavigateToDoctor);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("navigateToDoctor", handleNavigateToDoctor);
    };
  }, []);

  const handleLogoutClick = useCallback(() => {
    setShowLogoutModal(true);
  }, []);

  // For a guest, there's no session to log out of — send them to log in
  // instead. Used wherever the sidebar/header would otherwise show "Log Out".
  const handleLogoutOrLoginClick = useCallback(() => {
    if (isGuest) {
      router.push("/login");
    } else {
      setShowLogoutModal(true);
    }
  }, [isGuest, router]);

  const handleCloseLogoutModal = useCallback(() => {
    if (!isLoggingOut) {
      setShowLogoutModal(false);
    }
  }, [isLoggingOut]);

  const handleConfirmLogout = useCallback(async () => {
    setIsLoggingOut(true); // This will disable the navigation warning
    try {
      await signOutUser();
      // Clear localStorage
      localStorage.removeItem("userData");
      localStorage.removeItem("firebaseUser");
      localStorage.removeItem("medcrossing_notifications");
      localStorage.removeItem("consultationRequest");

      // Remove body class to show navbar again
      if (typeof document !== "undefined") {
        document.body.classList.remove("patient-dashboard-active");
      }
      // Trigger storage event for layout update
      window.dispatchEvent(new Event("storage"));
      // Redirect to login page
      window.location.href = "/login";
    } catch (error) {
      console.error("Logout error:", error);
      alert("Error during logout. Please try again.");
      setIsLoggingOut(false);
    }
  }, []);

  const handleAutoLogout = useCallback(async () => {
    setShowLogoutModal(false);
    await handleConfirmLogout();
  }, [handleConfirmLogout]);

  const {
    showWarning: showSessionTimeoutModal,
    secondsLeft: sessionTimeoutSecondsLeft,
    stayLoggedIn: handleStayLoggedIn,
    logoutNow: handleSessionLogoutNow,
  } = useInactivityLogout({
    enabled: !isLoading && !!userData && !isLoggingOut,
    inactivityMs: 5 * 60 * 1000,
    warningMs: 20 * 1000,
    onAutoLogout: handleAutoLogout,
  });

  // Mobile UI handlers
  const handleMedicalRecordsClick = (e) => {
    if (e) e.preventDefault();
    setActiveSection("medical-record");
  };

  const handleMyLabsClick = (e) => {
    if (e) e.preventDefault();
    setActiveSection("pharmacy");
  };

  // Appointment request handlers
  const handleAppointmentRequest = (appointmentData) => {
    // Store appointment data and navigate to payment
    localStorage.setItem("pendingAppointment", JSON.stringify(appointmentData));
    router.push("/payment");
  };

  const handleVipAppointmentRequest = (requestData) => {
    // For VIP doctors, this is just a consultation request
    // The actual appointment booking happens after support team coordination
    // Show success message or redirect as needed
    setActiveSection("appointments"); // Or a confirmation page
  };

  // Mobile Vitals Modal Handlers
  const handleMobileVitalsClick = () => {
    setShowMobileVitalsModal(true);
  };

  const handleInputChange = (field, value) => {
    setInputValues(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleSaveMobileVitals = async () => {
    if (!inputValues.heartRate || !inputValues.bloodPressureSystolic || !inputValues.bloodPressureDiastolic || !inputValues.glucoseLevel) {
      alert('Please fill in all vital signs');
      return;
    }

    try {
      // Get user data from localStorage
      const userData = JSON.parse(localStorage.getItem('userData') || '{}');
      const patientEmail = userData.email;

      if (!patientEmail) {
        alert('User not logged in');
        return;
      }

      // Prepare vitals data for database
      const vitalsRecord = {
        patientEmail: patientEmail,
        heartRate: parseInt(inputValues.heartRate),
        bloodPressureSystolic: parseInt(inputValues.bloodPressureSystolic),
        bloodPressureDiastolic: parseInt(inputValues.bloodPressureDiastolic),
        glucoseLevel: parseInt(inputValues.glucoseLevel),
        recordedAt: new Date().toISOString(),
        createdAt: new Date().toISOString()
      };

      // Save to Firestore
      await addDoc(collection(db, 'vitals'), vitalsRecord);

      // Update local vitals state
      setVitalsData({
        heartRate: parseInt(inputValues.heartRate),
        bloodPressureSystolic: parseInt(inputValues.bloodPressureSystolic),
        bloodPressureDiastolic: parseInt(inputValues.bloodPressureDiastolic),
        glucoseLevel: parseInt(inputValues.glucoseLevel)
      });

      // Close modal and reset inputs
      setShowMobileVitalsModal(false);
      setInputValues({
        heartRate: '',
        bloodPressureSystolic: '',
        bloodPressureDiastolic: '',
        glucoseLevel: ''
      });

      alert('Vitals saved successfully!');
    } catch (error) {
      console.error('Error saving vitals:', error);
      alert('Error saving vitals. Please try again.');
    }
  };

  const handleCancelMobileVitals = () => {
    setShowMobileVitalsModal(false);
    setInputValues({
      heartRate: '',
      bloodPressureSystolic: '',
      bloodPressureDiastolic: '',
      glucoseLevel: ''
    });
  };

  // Onboarding tour: key completion per-account so it never shows a
  // returning patient's tour to someone else on a shared device, and never
  // re-shows for an account that's already seen it. Guests get a
  // browser-scoped anonymous id instead, so the tour still only shows once
  // per device rather than on every visit.
  const tourStorageKey = useMemo(() => {
    if (userData?.uid || userData?.email) {
      return `medcrossing_tour_patient_dashboard_v1_${userData.uid || userData.email}`;
    }
    if (isGuest) {
      const anonId = getOrCreateAnonId();
      return anonId ? `medcrossing_tour_patient_dashboard_v1_guest_${anonId}` : null;
    }
    return null;
  }, [userData, isGuest]);

  const tourSteps = useMemo(
    () => buildPatientDashboardTourSteps({ setActiveSection, isGuest }),
    [isGuest],
  );

  useEffect(() => {
    if (isLoading || !tourStorageKey) return;
    if (!hasSeenTour(tourStorageKey)) {
      setTourActive(true);
    }
  }, [isLoading, tourStorageKey]);

  // Show loading state
  if (isLoading) {
    return (
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          minHeight: "100vh",
          backgroundColor: "#f5f5f5",
          fontFamily: "Gilroy-Regular, sans-serif",
        }}
      >
        <div
          style={{
            textAlign: "center",
            color: "#8C181B",
          }}
        ></div>
        <DotLottieReact
          src="https://lottie.host/a9e7ff34-ba3b-4e06-b8de-f75d34881a2a/zWrhWxRVTU.lottie"
          style={{
            width: "100px",
            height: "100px",
          }}
          speed="1.2"
          autoplay
          loop
        />
      </div>
    );
  }

  // Guests get a plain, chrome-less experience for their entire pre-account
  // journey — landing, browsing doctors, viewing a profile, and filling in
  // the booking form. No sidebar, no "Guest" labeling anywhere, just the
  // Sign In / Sign Up top bar. The moment they actually sign in (inside the
  // booking flow's own modal, or via these buttons), isGuest flips to
  // false and the normal sidebar shell takes over from then on.
  const GUEST_CHROME_LESS_SECTIONS = ["dashboard", "categories", "doctor-profile", "vip-doctor-profile"];
  if (isGuest && GUEST_CHROME_LESS_SECTIONS.includes(activeSection)) {
    return (
      <>
        <div style={{ minHeight: "100vh", backgroundColor: "#f5f5f5", fontFamily: "Gilroy-Regular, sans-serif" }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "16px 24px",
            backgroundColor: "#fff",
            borderBottom: "1px solid #eee",
          }}
        >
          <div
            style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer" }}
            onClick={() => setActiveSection("dashboard")}
          >
            <Image
              src="/images/medcrossing-original-logo.png"
              alt="Medcrossing"
              width={170}
              height={48}
              style={{ width: "170px", height: "48px", objectFit: "contain" }}
              priority
            />
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <button
              onClick={() => router.push("/contact")}
              style={{
                padding: "9px 18px",
                borderRadius: "8px",
                border: "1.5px solid #8C181B",
                backgroundColor: "#fff",
                color: "#8C181B",
                fontFamily: "Gilroy-SemiBold, sans-serif",
                fontSize: "13.5px",
                cursor: "pointer",
              }}
            >
              Contact Us
            </button>
            <button
              onClick={() => router.push("/login")}
              style={{
                padding: "9px 18px",
                borderRadius: "8px",
                border: "1.5px solid #8C181B",
                backgroundColor: "#fff",
                color: "#8C181B",
                fontFamily: "Gilroy-SemiBold, sans-serif",
                fontSize: "13.5px",
                cursor: "pointer",
              }}
            >
              Sign In
            </button>
            <button
              onClick={() => router.push("/signup")}
              style={{
                padding: "9px 18px",
                borderRadius: "8px",
                border: "none",
                backgroundColor: "#8C181B",
                color: "#fff",
                fontFamily: "Gilroy-SemiBold, sans-serif",
                fontSize: "13.5px",
                cursor: "pointer",
              }}
            >
              Sign Up
            </button>
          </div>
        </div>

        {activeSection === "dashboard" && <HomePage />}

        {activeSection === "categories" && (
          <div style={{ padding: "20px" }}>
            <FindDoctorPage />
          </div>
        )}

        {activeSection === "doctor-profile" && selectedDoctorId && (
          <div style={{ padding: "20px" }}>
            <div
              style={{ backgroundColor: "#fff", borderRadius: "12px", padding: "20px" }}
            >
              <div className="d-flex align-items-center mb-3">
                <button
                  onClick={() => setActiveSection("categories")}
                  className="btn btn-sm me-3"
                  style={{
                    backgroundColor: "#f8f9fa",
                    border: "1px solid #dee2e6",
                    color: "#6c757d",
                    borderRadius: "8px",
                    padding: "8px 16px",
                    fontFamily: "Gilroy-Medium, sans-serif",
                  }}
                >
                  &larr; Back to Doctors
                </button>
                <h4 style={{ fontFamily: "Gilroy-Bold, sans-serif", margin: 0 }}>Doctor Profile</h4>
              </div>
              <DoctorProfile
                doctorId={selectedDoctorId}
                isEmbedded={true}
                onRequestAppointment={handleAppointmentRequest}
              />
            </div>
          </div>
        )}

        {activeSection === "vip-doctor-profile" && selectedDoctorId && (
          <div style={{ padding: "20px" }}>
            <div
              style={{ backgroundColor: "#fff", borderRadius: "12px", padding: "20px" }}
            >
              <div className="d-flex align-items-center mb-3">
                <button
                  onClick={() => setActiveSection("categories")}
                  className="btn btn-sm me-3"
                  style={{
                    backgroundColor: "#f8f9fa",
                    border: "1px solid #dee2e6",
                    color: "#6c757d",
                    borderRadius: "8px",
                    padding: "8px 16px",
                    fontFamily: "Gilroy-Medium, sans-serif",
                  }}
                >
                  &larr; Back to VIP Doctors
                </button>
                <h4 style={{ fontFamily: "Gilroy-Bold, sans-serif", margin: 0 }}>VIP Doctor Profile</h4>
              </div>
              <VipDoctorProfile
                doctorId={selectedDoctorId}
                isEmbedded={true}
                onRequestAppointment={handleVipAppointmentRequest}
              />
            </div>
          </div>
        )}
        </div>
        <Footer />
      </>
    );
  }

  const styles = {
    dashboardContainer: {
      display: "flex",
      backgroundColor: "#f5f5f5",
      minHeight: "100vh",
      fontFamily: "Gilroy-Regular, sans-serif",
      position: "relative",
    },
    mainContent: {
      flexGrow: 1,
      padding: "20px",
      transition: "margin-left 0.3s ease",
    },
    header: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: "20px",
      backgroundColor: "#ffffff",
      padding: "20px",
      borderRadius: "12px",
    },
    headerRight: {
      display: "flex",
      alignItems: "center",
      gap: "20px",
    },
    headerIcon: {
      marginLeft: "15px",
      fontSize: "20px",
      cursor: "pointer",
    },
    userAvatar: {
      width: "40px",
      height: "40px",
      borderRadius: "50%",
      marginLeft: "15px",
    },
    heading: {
      fontFamily: "Gilroy-Bold, sans-serif",
    },
    subheading: {
      fontFamily: "Gilroy-Medium, sans-serif",
      boxShadow: "none",
      // background: "#f5f5f5",
    },
    bold: {
      fontFamily: "Gilroy-Bold, sans-serif",
    },
  };

  const handleUpcomingAppointmentsClick = (e) => {
    if (e) e.preventDefault();
    setActiveSection("appointments");
  };

  const handleBookConsultationClick = () => {
    setActiveSection("categories");
  };

  const handleNotificationClick = () => {
    setActiveSection("notification");
  };

  const handleMedicationReminderClick = (e) => {
    if (e) e.preventDefault();
    setActiveSection("medication-reminder");
  };
  return (
    <div style={{
      ...styles.dashboardContainer,
      WebkitOverflowScrolling: 'touch',
      scrollBehavior: 'smooth',
      willChange: 'scroll-position',
    }}>
      <style jsx global>{`
        * {
          -webkit-tap-highlight-color: transparent;
          -webkit-touch-callout: none;
        }
        
        body {
          -webkit-overflow-scrolling: touch;
          overflow-scrolling: touch;
        }
        
        @media (max-width: 991px) {
          * {
            -webkit-font-smoothing: antialiased;
            -moz-osx-font-smoothing: grayscale;
          }
        }
      `}</style>
      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="d-lg-none"
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0, 0, 0, 0.5)",
            zIndex: 1040,
            animation: "fadeIn 0.3s forwards",
          }}
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Desktop Sidebar */}
      <div className="d-none d-lg-block">
        <Sidebar
          activeSection={activeSection}
          setActiveSection={setActiveSection}
          productsLabel="Pharmacy"
          userData={userData}
          onLogout={handleLogoutOrLoginClick}
        />
      </div>

      {/* Mobile Sidebar - RIGHT SIDE WITH ROUNDED CORNERS */}
      <div
        className="mobile-sidebar d-lg-none"
        style={{
          position: "fixed",
          top: 0,
          right: sidebarOpen ? 0 : "-100%",
          width: "85%",
          maxWidth: "320px",
          height: "100dvh",
          maxHeight: "100dvh",
          paddingBottom: "env(safe-area-inset-bottom)",
          background: "white",
          zIndex: 1050,
          transition: "right 0.3s cubic-bezier(0.25, 0.46, 0.45, 0.94)",
          boxShadow: "-4px 0 30px rgba(0, 0, 0, 0.15)",
          borderTopLeftRadius: "30px",
          borderBottomLeftRadius: "30px",
          overflowY: "auto",
          WebkitOverflowScrolling: "touch",
          transform: "translateZ(0)",
          backfaceVisibility: "hidden",
        }}
      >
        {/* Close X Button - Top Right */}
        <button
          onClick={() => setSidebarOpen(false)}
          style={{
            position: "absolute",
            top: "20px",
            right: "20px",
            background: "transparent",
            border: "none",
            padding: "8px",
            cursor: "pointer",
            zIndex: 1000,
            width: "40px",
            height: "40px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
          aria-label="Close menu"
        >
          <div style={{ position: "relative", width: "24px", height: "24px" }}>
            <span
              style={{
                position: "absolute",
                width: "28px",
                height: "3px",
                background: "#000000",
                borderRadius: "2px",
                transform: "rotate(45deg)",
                left: "-2px",
                top: "10px",
              }}
            />
            <span
              style={{
                position: "absolute",
                width: "28px",
                height: "3px",
                background: "#000000",
                borderRadius: "2px",
                transform: "rotate(-45deg)",
                left: "-2px",
                top: "10px",
              }}
            />
          </div>
        </button>

        {/* Sidebar Component - Contains Profile + Navigation + Logout */}
        <Sidebar
          activeSection={activeSection}
          setActiveSection={(section) => {
            setActiveSection(section);
            setSidebarOpen(false);
          }}
          isMobile={true}
          productsLabel="Pharmacy"
          userData={userData}
          onLogout={handleLogoutOrLoginClick}
        />
      </div>

      {/* Main Content */}
      <main style={styles.mainContent} className="main-content-mobile">
        {/* Professional Mobile Header - Only visible on mobile */}
        <div
          className="d-lg-none"
          style={{
            background: "linear-gradient(135deg, #8C181B 0%, #6B1316 100%)",
            borderRadius: "0 0 20px 20px",
            padding: "15px 20px",
            position: "relative",
            margin: "0px -20px 20px -20px",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            {/* User Profile - Left */}
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              {isDefaultAvatarImage(profileImageSrc) ? (
                <InitialsAvatar
                  name={patientDisplayName}
                  size={50}
                  border="3px solid rgba(255, 255, 255, 0.3)"
                />
              ) : (
                <Image
                  src={profileImageSrc}
                  alt="User"
                  width={50}
                  height={50}
                  unoptimized
                  style={{
                    borderRadius: "50%",
                    border: "3px solid rgba(255, 255, 255, 0.3)",
                    objectFit: "cover",
                  }}
                />
              )}
              <div style={{ color: "white" }}>
                <h3
                  style={{
                    fontFamily: "Gilroy-Bold, sans-serif",
                    fontSize: "16px",
                    margin: 0,
                    color: "white",
                  }}
                >
                  {patientDisplayName}
                </h3>
                <p
                  style={{
                    fontFamily: "Gilroy-Regular, sans-serif",
                    fontSize: "12px",
                    margin: 0,
                    color: "rgba(255, 255, 255, 0.8)",
                  }}
                >
                  Patient
                </p>
              </div>
            </div>

            {/* Right Side - Notification & Hamburger */}
            <div style={{ display: "flex", alignItems: "center", gap: "15px" }}>
              <a
                href="/contact"
                aria-label="Contact MedCrossing support"
                style={{
                  color: "#fff",
                  fontFamily: "Gilroy-Medium, sans-serif",
                  fontSize: "13px",
                  textDecoration: "none",
                  whiteSpace: "nowrap",
                }}
              >
                Contact Us
              </a>
              {/* Notification Bell */}
              <button
                onClick={handleNotificationClick}
                style={{
                  background: "transparent",
                  border: "none",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  position: "relative",
                  padding: 0,
                }}
              >
                <div
                  style={{
                    background: "rgba(255, 215, 0, 0.25)",
                    borderRadius: "50%",
                    width: "34px",
                    height: "34px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Image
                    src="/images/bluenotificationBell.svg"
                    alt="Notification"
                    width={22}
                    height={22}
                    style={{ filter: "brightness(0) invert(1)" }}
                  />
                </div>
                {getUnreadCount() > 0 && (
                  <div
                    style={{
                      position: "absolute",
                      top: "-2px",
                      right: "-2px",
                      background: "#FFD700",
                      color: "#8C181B",
                      borderRadius: "50%",
                      minWidth: "20px",
                      height: "20px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "11px",
                      fontWeight: "700",
                      fontFamily: "Gilroy-Bold, sans-serif",
                      border: "2px solid #8C181B",
                    }}
                  >
                    {getUnreadCount() > 99 ? "99+" : getUnreadCount()}
                  </div>
                )}
              </button>

              {/* Hamburger Menu - Aligned with notification */}
              <button
                onClick={() => setSidebarOpen(!sidebarOpen)}
                style={{
                  background: "transparent",
                  border: "none",
                  padding: "8px",
                  cursor: "pointer",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "flex-end",
                  justifyContent: "center",
                  gap: "6px",
                  width: "37px",
                  height: "37px",
                }}
                aria-label="Toggle menu"
              >
                <span
                  style={{
                    width: "30px",
                    height: "3px",
                    background: "#000000",
                    borderRadius: "1px",
                    display: "block",
                  }}
                />
                <span
                  style={{
                    width: "24px",
                    height: "3px",
                    background: "#000000",
                    borderRadius: "1px",
                    display: "block",
                  }}
                />
                <span
                  style={{
                    width: "18px",
                    height: "3px",
                    background: "#000000",
                    borderRadius: "1px",
                    display: "block",
                  }}
                />
              </button>
            </div>
          </div>
        </div>

        {/* Header - Desktop Only */}
        <header style={styles.header} className="dashboard-header-mobile d-none d-lg-flex">
          {/* Desktop Navigation Breadcrumb */}
          <div className="d-none d-lg-block">
            <span style={styles.subheading}>
              Pages /{" "}
              {activeSection === "dashboard"
                ? "Dashboard"
                : activeSection === "categories"
                  ? "Categories"
                  : activeSection === "appointments"
                    ? "Appointments"
                    : activeSection === "patient-meetings"
                      ? "PatientMeetings"
                      : activeSection === "medical-record"
                        ? "Medical Record"
                        : activeSection === "doctor-prescriptions"
                          ? "Doctor Prescriptions"
                          : activeSection === "notification"
                            ? "Notification"
                            : activeSection === "pharmacy"
                              ? "Pharmacy"
                              : activeSection === "settings"
                                ? "Settings"
                                : activeSection === "doctor-profile"
                                  ? "Doctor Profile"
                                  : activeSection === "vip-doctor-profile"
                                    ? "VIP Doctor Profile"
                                    : activeSection === "payment"
                                      ? "Payment"
                                      : activeSection === "consultation-requests"
                                        ? "Consultation Requests"
                                        : activeSection === "medication-reminder"
                                          ? "Medication Reminders"
                                          : "Dashboard"}
            </span>
          </div>

          {/* Desktop Header Right Section with Search */}
          <div
            className="d-none d-lg-flex align-items-center"
            style={styles.headerRight}
          >
            <a
              href="/contact"
              className="btn"
              style={{
                backgroundColor: "#8C181B",
                color: "#fff",
                borderRadius: "8px",
                fontFamily: "Gilroy-Medium, sans-serif",
                marginRight: "15px",
                whiteSpace: "nowrap",
              }}
            >
              Contact Us
            </a>
            <div
              className="input-group"
              style={{ maxWidth: "400px", marginRight: "20px" }}
            >
              <span
                className="input-group-text border-0"
                style={{
                  background: "#f5f5f5",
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
                placeholder="Find a Doctor"
                style={{
                  backgroundColor: "#f5f5f5",
                  boxShadow: "none",
                  border: "none",
                }}
              />
              <span
                className="input-group-text border-0"
                style={{
                  background: "#f5f5f5",
                }}
              >
                <Image
                  src="/images/listen.svg"
                  alt="Listen"
                  width={16}
                  height={16}
                />
              </span>
            </div>
            <div
              style={{
                background: "#f5f5f5",
                padding: "12px",
                borderRadius: "50%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                marginRight: "15px",
                position: "relative",
                cursor: "pointer",
              }}
              onClick={handleNotificationClick}
            >
              <Image
                src="/images/notifications.svg"
                alt="Notification"
                width={30}
                height={30}
              />
              {getUnreadCount() > 0 && (
                <div
                  style={{
                    position: "absolute",
                    top: "5px",
                    right: "5px",
                    background: "#8C181B",
                    color: "#fff",
                    borderRadius: "50%",
                    minWidth: "18px",
                    height: "18px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "10px",
                    fontWeight: "600",
                  }}
                >
                  {getUnreadCount() > 99 ? "99+" : getUnreadCount()}
                </div>
              )}
            </div>
            <div
              className="profile-dropdown-container"
              style={{ position: "relative" }}
            >
              <div
                onClick={() => setShowProfileDropdown(!showProfileDropdown)}
                style={{
                  background: "rgba(140, 24, 27, 1)",

                  borderRadius: "50%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                  transition: "transform 0.2s ease",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = "scale(1.05)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = "scale(1)";
                }}
              >
                {isDefaultAvatarImage(profileImageSrc) ? (
                  <InitialsAvatar name={patientDisplayName} size={48} />
                ) : (
                  <Image
                    src={profileImageSrc}
                    alt="User"
                    width={48}
                    height={48}
                    unoptimized
                    style={{ borderRadius: "50%" }}
                  />
                )}
              </div>

              {/* Dropdown Menu */}
              {showProfileDropdown && (
                <div
                  style={{
                    position: "absolute",
                    top: "100%",
                    right: "0",
                    marginTop: "8px",
                    backgroundColor: "#ffffff",
                    borderRadius: "12px",
                    boxShadow: "0 8px 25px rgba(0, 0, 0, 0.15)",
                    border: "1px solid #e9ecef",
                    minWidth: "200px",
                    zIndex: 1000,
                    overflow: "hidden",
                  }}
                >
                  {/* User Info Section */}
                  <div
                    style={{
                      padding: "16px",
                      borderBottom: "1px solid #f0f0f0",
                      backgroundColor: "#fafafa",
                    }}
                  >
                    <div
                      style={{
                        fontWeight: "600",
                        color: "#333",
                        fontSize: "14px",
                        marginBottom: "2px",
                      }}
                    >
                      {patientDisplayName}
                    </div>
                    <div
                      style={{
                        color: "#666",
                        fontSize: "12px",
                      }}
                    >
                      {userData ? userData.email : "Browsing as guest"}
                    </div>
                  </div>

                  {/* Logout Button */}
                  <div style={{ padding: "8px" }}>
                    <button
                      onClick={handleLogoutOrLoginClick}
                      style={{
                        width: "100%",
                        padding: "12px 16px",
                        backgroundColor: "transparent",
                        border: "none",
                        borderRadius: "8px",
                        color: "#dc3545",
                        fontSize: "14px",
                        fontWeight: "500",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "flex-start",
                        transition: "all 0.2s ease",
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.backgroundColor = "#f8d7da";
                        e.currentTarget.style.color = "#721c24";
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.backgroundColor = "transparent";
                        e.currentTarget.style.color = "#dc3545";
                      }}
                    >
                      <FontAwesomeIcon
                        icon={faSignOutAlt}
                        style={{ marginRight: "8px", fontSize: "14px" }}
                      />
                      {isGuest ? "Log In" : "Logout"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Mobile Search Bar - Below Header */}
        <div
          className="d-lg-none"
          style={{
            marginBottom: "20px",
          }}
        >
          <div
            style={{
              background: "white",
              borderRadius: "12px",
              padding: "12px 15px",
              display: "flex",
              alignItems: "center",
              gap: "10px",
              boxShadow: "0 2px 8px rgba(0, 0, 0, 0.08)",
            }}
          >
            <Image
              src="/images/searchicon.svg"
              alt="Search"
              width={18}
              height={18}
            />
            <input
              type="text"
              placeholder="Search Your Doctor"
              style={{
                border: "none",
                outline: "none",
                flex: 1,
                fontFamily: "Gilroy-Regular, sans-serif",
                fontSize: "14px",
                background: "transparent",
              }}
            />
            <Image
              src="/images/listen.svg"
              alt="Voice"
              width={18}
              height={18}
              style={{ cursor: "pointer" }}
            />
          </div>
        </div>

        {/* Content based on active section */}
        {activeSection === "dashboard" && (
          isGuest ? (
            <HomePage />
          ) : (
          <>
            {/* Professional Mobile Welcome Banner */}
            <div
              className="d-lg-none"
              style={{
                   background: "linear-gradient(135deg, rgb(140, 24, 27) 0%, rgb(172 130 0)100%)",
                borderRadius: "20px",
               padding: "25px 0px 0px 20px",

                marginBottom: "20px",
                color: "white",
                position: "relative",
                overflow: "hidden",
              }}
            >
              {/* Background Pattern */}
              <div
                style={{
                  position: "absolute",
                  top: 0,
                  right: 0,
                  bottom: 0,
                  left: 0,
                  opacity: 0.1,
                  backgroundImage: "url('/images/pattern-bg.svg')",
                  backgroundSize: "cover",
                }}
              />
              
              <div style={{ display: "flex", justifyContent: "space-between", position: "relative" }}>
                <div style={{ flex: 1, zIndex: 1, maxWidth: "60%" }}>
                  <p
                    style={{
                      fontFamily: "Gilroy-Regular, sans-serif",
                      fontSize: "clamp(11px, 3.5vw, 14px)",
                      marginBottom: "clamp(5px, 2vw, 8px)",
                      opacity: 0.95,
                    }}
                  >
                    Hello {userData?.firstName && userData?.lastName 
                      ? `${userData.firstName} ${userData.lastName}` 
                      : "Guest"}
                  </p>
                  <h2
                    style={{
                      fontFamily: "Gilroy-Bold, sans-serif",
                      fontSize: "clamp(18px, 5.5vw, 24px)",
                      marginBottom: "clamp(40px, 3vw, 15px)",
                      lineHeight: 1.3,
                    }}
                  >
                    Let's Find<br />Your Top Doctor!
                  </h2>
                  <button
                    style={{
                      background: "white",
                      color: "#8C181B",
                      border: "none",
                      borderRadius: "8px",
                      padding: window.innerWidth === 375 ? "10px 18px" : "clamp(10px, 2.5vw, 12px) clamp(16px, 5vw, 24px)",
                      fontFamily: "Gilroy-SemiBold, sans-serif",
                      fontSize: "clamp(11px, 3.2vw, 14px)",
                      cursor: "pointer",
                      boxShadow: "0 2px 8px rgba(0, 0, 0, 0.15)",
                      marginTop: window.innerWidth === 375 ? "12px" : "0px",
                      whiteSpace: "nowrap",
                    }}
                    onClick={handleBookConsultationClick}
                  >
                    Book A Consultation
                  </button>
                </div>
                <div style={{ 
                  position: "relative",
                  marginTop: "clamp(20px, 8vw, 36px)",
                  width: "clamp(140px, 40vw, 200px)",
                  height: "clamp(140px, 40vw, 200px)",
                  flexShrink: 0,
                }}>
                  <Image
                    src="/images/patient-dashboard-doctor.svg"
                    alt="Doctor"
                    width={200}
                    height={200}
                    priority
                    loading="eager"
                    style={{ objectFit: "contain", width: "100%", height: "100%" }}
                  />
                </div>
              </div>
            </div>

            {/* Desktop Welcome Section */}
            <section
              className="bg-white rounded-3 p-4 d-none d-md-flex flex-column flex-md-row align-items-center justify-content-between gap-3 shadow-sm mb-4 welcome-section-mobile"
            >
              <div className="d-flex align-items-center welcome-content-mobile w-100">
                <div className="d-none d-md-block">
                  <Image
                    src="/images/patientdashboardprofileicon2.svg"
                    alt="Welcome"
                    width={120}
                    height={100}
                  />
                </div>
                <div className="d-block d-md-none text-center mb-3">
                  <Image
                    src="/images/patientdashboardprofileicon.svg"
                    alt="Welcome"
                    width={80}
                    height={80}
                  />
                </div>
                <div className="ms-md-4 d-flex flex-column flex-sm-row align-items-start w-100 welcome-text-mobile">
                  <div className="pe-md-4 pe-lg-5 text-center text-md-start">
                    <div
                      className="fw-bold fs-4 fs-md-3 fs-lg-2 text-dark welcome-heading-mobile"
                      style={{ lineHeight: "1.1", ...styles.heading }}
                    >
                      Hello
                      <span
                        style={{
                          display: "inline-block",
                          borderBottom: "2px solid #232323",
                          width: "32px",
                          marginLeft: "8px",
                          verticalAlign: "middle",
                        }}
                      ></span>
                    </div>
                    <div
                      className="fw-bold fs-6 fs-md-5 fs-lg-4 welcome-name-mobile"
                      style={{
                        color: "#7C1922",
                        marginTop: "-2px",
                        ...styles.heading,
                      }}
                    >
                      {userData
                        ? `${userData.firstName} ${userData.lastName}`
                        : "Guest"}{" "}
                    </div>
                  </div>
                  <div
                    className="ps-md-2 flex-grow-1 d-flex align-items-center text-center text-md-start welcome-description-mobile"
                    style={{
                      fontSize: "0.98rem",
                      color: "#444",
                      minHeight: "48px",
                      ...styles.subheading,
                    }}
                  >
                    Have a nice day and don't forget to take care of your
                    health!
                  </div>
                </div>
              </div>
              <button
                className="btn d-flex align-items-center justify-content-center py-2 px-3 px-md-4 px-lg-5 w-100 w-md-auto"
                style={{
                  background: "#8C181B",
                  color: "#fff",
                  borderRadius: "8px",
                  fontWeight: "500",
                  maxWidth: "300px",
                  ...styles.bold,
                }}
                onClick={handleBookConsultationClick}
              >
                Book A Consultation
              </button>
            </section>

            {/* Categories Section - Mobile Only */}
            <section className="d-lg-none mb-4">
              <div style={{ marginBottom: "15px" }}>
                <h3
                  style={{
                    fontFamily: "Gilroy-Bold, sans-serif",
                    fontSize: "18px",
                    color: "#232323",
                    marginBottom: "15px",
                  }}
                >
                  Categories
                </h3>
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(3, 1fr)",
                  gap: "15px",
                }}
              >
                <div
                  onClick={() => setActiveSection("categories")}
                  style={{
                    background: "white",
                    borderRadius: "16px",
                    padding: "20px 10px",
                    textAlign: "center",
                    boxShadow: "0 2px 8px rgba(0, 0, 0, 0.06)",
                    cursor: "pointer",
                  }}
                >
                  <Image
                    src="/images/homeopathic-mobile.svg"
                    alt="Homeopathic"
                    width={50}
                    height={50}
                    style={{ marginBottom: "10px" }}
                  />
                  <div
                    style={{
                      fontFamily: "Gilroy-SemiBold, sans-serif",
                      fontSize: "13px",
                      color: "#232323",
                      marginBottom: "5px",
                    }}
                  >
                    Homeopathic
                  </div>
                  <div
                    style={{
                      fontFamily: "Gilroy-Regular, sans-serif",
                      fontSize: "11px",
                      color: "#666",
                    }}
                  >
                    6 Doctors
                  </div>
                </div>

                <div
                  onClick={() => setActiveSection("categories")}
                  style={{
                    background: "white",
                    borderRadius: "16px",
                    padding: "20px 10px",
                    textAlign: "center",
                    boxShadow: "0 2px 8px rgba(0, 0, 0, 0.06)",
                    cursor: "pointer",
                  }}
                >
                  <Image
                    src="/images/ayurvedic-mobile.svg"
                    alt="Ayurvedic"
                    width={50}
                    height={50}
                    style={{ marginBottom: "10px" }}
                  />
                  <div
                    style={{
                      fontFamily: "Gilroy-SemiBold, sans-serif",
                      fontSize: "13px",
                      color: "#232323",
                      marginBottom: "5px",
                    }}
                  >
                    Ayurvedic
                  </div>
                  <div
                    style={{
                      fontFamily: "Gilroy-Regular, sans-serif",
                      fontSize: "11px",
                      color: "#666",
                    }}
                  >
                    6 Doctors
                  </div>
                </div>

                <div
                  onClick={() => setActiveSection("categories")}
                  style={{
                    background: "white",
                    borderRadius: "16px",
                    padding: "20px 10px",
                    textAlign: "center",
                    boxShadow: "0 2px 8px rgba(0, 0, 0, 0.06)",
                    cursor: "pointer",
                  }}
                >
                  <Image
                    src="/images/allopathic-mobile.svg"
                    alt="Allopathic"
                    width={50}
                    height={50}
                    style={{ marginBottom: "10px" }}
                  />
                  <div
                    style={{
                      fontFamily: "Gilroy-SemiBold, sans-serif",
                      fontSize: "13px",
                      color: "#232323",
                      marginBottom: "5px",
                    }}
                  >
                    Allopathic
                  </div>
                  <div
                    style={{
                      fontFamily: "Gilroy-Regular, sans-serif",
                      fontSize: "11px",
                      color: "#666",
                    }}
                  >
                    6 Doctors
                  </div>
                </div>
              </div>
            </section>

            {/* Quick Action Cards - Mobile */}
            <section className="d-lg-none mb-4">
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(2, 1fr)",
                  gap: "12px",
                }}
              >
                <div
                  onClick={handleUpcomingAppointmentsClick}
                  style={{
                    background: "#8C181B",
                    borderRadius: "16px",
                    padding: "20px 15px",
                    textAlign: "center",
                    cursor: "pointer",
                    position: "relative",
                    overflow: "hidden",
                    minHeight: "120px",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                  }}
                >
                  <Image
                    src="/images/upcommings.svg"
                    alt="Appointments"
                    width={60}
                    height={50}
                    style={{ margin: "0 auto" }}
                  />
                  <div
                    style={{
                      color: "white",
                      fontFamily: "Gilroy-SemiBold, sans-serif",
                      fontSize: "14px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                    }}
                  >
                    <span>Appointments</span>
                    <span>→</span>
                  </div>
                </div>

                <div
                  onClick={handleMedicalRecordsClick}
                  style={{
                    background: "#8C181B",
                    borderRadius: "16px",
                    padding: "20px 15px",
                    textAlign: "center",
                    cursor: "pointer",
                    position: "relative",
                    overflow: "hidden",
                    minHeight: "120px",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                  }}
                >
                  <Image
                    src="/images/medicalrecord.svg"
                    alt="Medical Record"
                    width={60}
                    height={50}
                    style={{ margin: "0 auto" }}
                  />
                  <div
                    style={{
                      color: "white",
                      fontFamily: "Gilroy-SemiBold, sans-serif",
                      fontSize: "14px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                    }}
                  >
                    <span>Medical Record</span>
                    <span>→</span>
                  </div>
                </div>

                <div
                  onClick={() => setActiveSection("categories")}
                  style={{
                    background: "white",
                    border: "2px solid #8C181B",
                    borderRadius: "16px",
                    padding: "20px 15px",
                    textAlign: "center",
                    cursor: "pointer",
                    minHeight: "120px",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                  }}
                >
                  <Image
                    src="/images/categories.svg"
                    alt="Doctor List"
                    width={60}
                    height={50}
                    style={{ margin: "0 auto" }}
                  />
                  <div
                    style={{
                      color: "#8C181B",
                      fontFamily: "Gilroy-SemiBold, sans-serif",
                      fontSize: "14px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                    }}
                  >
                    <span>Doctor List</span>
                    <span>→</span>
                  </div>
                </div>

                <div
                  onClick={handleMyLabsClick}
                  style={{
                    background: "white",
                    border: "2px solid #8C181B",
                    borderRadius: "16px",
                    padding: "20px 15px",
                    textAlign: "center",
                    cursor: "pointer",
                    minHeight: "120px",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                  }}
                >
                  <Image
                    src="/images/product.svg"
                    alt="Pharmacy"
                    width={60}
                    height={50}
                    style={{ margin: "0 auto" }}
                  />
                  <div
                    style={{
                      color: "#8C181B",
                      fontFamily: "Gilroy-SemiBold, sans-serif",
                      fontSize: "14px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                    }}
                  >
                    <span>Pharmacy</span>
                    <span>→</span>
                  </div>
                </div>
              </div>
            </section>

            {/* Upcoming Appointments - Mobile */}
            <section className="d-lg-none mb-4">
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: "15px",
                }}
              >
                <h3
                  style={{
                    fontFamily: "Gilroy-Bold, sans-serif",
                    fontSize: "18px",
                    color: "#232323",
                    margin: 0,
                  }}
                >
                  Upcoming Appointments
                </h3>
                <button
                  onClick={handleUpcomingAppointmentsClick}
                  style={{
                    background: "transparent",
                    border: "none",
                    color: "#8C181B",
                    fontFamily: "Gilroy-Medium, sans-serif",
                    fontSize: "13px",
                    cursor: "pointer",
                  }}
                >
                  See All →
                </button>
              </div>

              {/* Appointment Cards */}
              <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                {upcomingAppointments.length > 0 ? (
                  upcomingAppointments.map((appointment, index) => (
                    <div
                      key={appointment.id}
                      style={{
                        background: "white",
                        borderRadius: "12px",
                        padding: "15px",
                        display: "flex",
                        gap: "12px",
                        alignItems: "center",
                        boxShadow: "0 2px 8px rgba(0, 0, 0, 0.06)",
                      }}
                    >
                      <div style={{ position: "relative" }}>
                        <Image
                          src={appointment.doctorImage || `/images/doctor${(index % 7) + 1}.svg`}
                          alt={appointment.doctorName}
                          width={60}
                          height={60}
                          style={{ borderRadius: "12px" }}
                        />
                        <div
                          style={{
                            position: "absolute",
                            top: "-5px",
                            left: "-5px",
                            background: "#FFE5E5",
                            color: "#8C181B",
                            fontSize: "9px",
                            padding: "3px 6px",
                            borderRadius: "4px",
                            fontFamily: "Gilroy-SemiBold, sans-serif",
                          }}
                        >
                          Appointment
                        </div>
                      </div>
                      <div style={{ flex: 1 }}>
                        <h4
                          style={{
                            fontFamily: "Gilroy-Bold, sans-serif",
                            fontSize: "15px",
                            color: "#232323",
                            marginBottom: "5px",
                          }}
                        >
                          {appointment.doctorName || 'Doctor'}
                        </h4>
                        <div
                          style={{
                            fontFamily: "Gilroy-Regular, sans-serif",
                            fontSize: "12px",
                            color: "#666",
                            marginBottom: "5px",
                          }}
                        >
                          {appointment.appointmentDate} | {appointment.appointmentTime}
                        </div>
                        {appointment.doctorRating && (
                          <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                            <span style={{ color: "#FFC107" }}>⭐</span>
                            <span
                              style={{
                                fontFamily: "Gilroy-Medium, sans-serif",
                                fontSize: "12px",
                              }}
                            >
                              {appointment.doctorRating}
                            </span>
                          </div>
                        )}
                      </div>
                      <button
                        style={{
                          background: "transparent",
                          border: "none",
                          cursor: "pointer",
                          color: "#8C181B",
                        }}
                      >
                        📅
                      </button>
                    </div>
                  ))
                ) : (
                  <div
                    style={{
                      background: "white",
                      borderRadius: "12px",
                      padding: "30px 15px",
                      textAlign: "center",
                      color: "#666",
                      fontFamily: "Gilroy-Regular, sans-serif",
                      fontSize: "14px",
                    }}
                  >
                    No upcoming appointments
                  </div>
                )}
              </div>
            </section>

            {/* Desktop Dashboard Cards */}
            <section className="row g-3 text-center my-4 dashboard-cards-mobile d-none d-lg-flex">
              <div className="col-md-3">
                <div className="card border-0 shadow-sm rounded-4 h-100">
                  <div className="card-body d-flex flex-column align-items-center justify-content-center">
                    <Image
                      src="/images/upcommings.svg"
                      alt="Upcoming Appointments"
                      width={130}
                      height={100}
                      className="mb-2"
                    />
                    <div
                      className="fw-bold text-dark mb-1"
                      style={{ fontSize: "1.2rem", ...styles.heading }}
                    >
                      Upcoming Appointments
                    </div>
                    <a
                      href="#"
                      style={{
                        border:"1px solid rgb(140 24 27)",
                        padding:"5px 10px 5px 10px",
                        borderRadius:"12px",
                        color: "#8C181B",
                        fontSize: "0.95rem",
                        fontWeight: 600,
                        marginTop:"5px",
                        ...styles.heading,
                      }}
                      onClick={handleUpcomingAppointmentsClick}
                    >
                      View Details
                    </a>
                  </div>
                </div>
              </div>
              <div className="col-md-3">
                <div className="card border-0 shadow-sm rounded-4 h-100">
                  <div className="card-body d-flex flex-column align-items-center justify-content-center">
                    <Image
                      src="/images/mylab.svg"
                      alt="My Labs"
                      width={130}
                      height={100}
                      className="mb-2"
                    />
                    <div
                      className="fw-bold text-dark mb-1"
                      style={{ fontSize: "1.2rem", ...styles.heading }}
                    >
                      Pharmacy
                    </div>
                    <a
                      href="#"
                      style={{
                                         border:"1px solid rgb(140 24 27)",
                        padding:"5px 10px 5px 10px",
                        borderRadius:"12px",
                        color: "#8C181B",
                        fontSize: "0.95rem",
                        fontWeight: 600,
                        marginTop:"5px",
                        ...styles.heading,
                      }}
                      onClick={handleMyLabsClick}
                    >
                      View Details
                    </a>
                  </div>
                </div>
              </div>
              <div className="col-md-3">
                <div className="card border-0 shadow-sm rounded-4 h-100">
                  <div className="card-body d-flex flex-column align-items-center justify-content-center">
                    <Image
                      src="/images/medicationreminder.svg"
                      alt="Medication Reminders"
                      width={100}
                      height={100}
                      className="mb-2"
                    />
                    <div
                      className="fw-bold text-dark mb-1"
                      style={{ fontSize: "1.2rem", ...styles.heading }}
                    >
                      Medication Reminders
                    </div>
                    <a
                      href="#"
                      style={{
                                           border:"1px solid rgb(140 24 27)",
                        padding:"5px 10px 5px 10px",
                        borderRadius:"12px",
                        color: "#8C181B",
                        fontSize: "0.95rem",
                        fontWeight: 600,
                        marginTop:"5px",
                        ...styles.heading,
                      }}
                      onClick={handleMedicationReminderClick}
                    >
                      View Details
                    </a>
                  </div>
                </div>
              </div>
              <div className="col-md-3">
                <div className="card border-0 shadow-sm rounded-4 h-100">
                  <div className="card-body d-flex flex-column align-items-center justify-content-center">
                    <Image
                      src="/images/medicalrecord.svg"
                      alt="Medical Records"
                      width={100}
                      height={100}
                      className="mb-2"
                    />
                    <div
                      className="fw-bold text-dark mb-1"
                      style={{ fontSize: "1.2rem", ...styles.heading }}
                    >
                      Medical Records
                    </div>
                    <a
                      href="#"
                      style={{
                                          border:"1px solid rgb(140 24 27)",
                        padding:"5px 10px 5px 10px",
                        borderRadius:"12px",
                        color: "#8C181B",
                        fontSize: "0.95rem",
                        fontWeight: 600,
                        marginTop:"5px",
                        ...styles.heading,
                      }}
                      onClick={handleMedicalRecordsClick}
                    >
                      View Details
                    </a>
                  </div>
                </div>
              </div>
            </section>

            {/* Vitals Section */}
            {showVitals ? (
              <Vitals onBack={() => setShowVitals(false)} />
            ) : (
              <>
                {/* Desktop View - Show message and button */}
                <section className="bg-white rounded-3 shadow-sm px-2 py-3 d-none d-lg-block">
                  <div
                    className=" rounded-3 p-4 mx-2"
                    style={{ minHeight: "70px" }}
                  >
                    <div className="text-center">
                      <div
                        className="mb-2"
                        style={{
                          fontSize: "0.95rem",
                          color: "#222",
                          ...styles.subheading,
                        }}
                      >
                        It looks like your vitals haven't been recorded yet. Once
                        you start tracking your health data, you'll see everything
                        here—like your heart rate, blood pressure, and more.
                      </div>
                      <button
                        onClick={() => setShowVitals(true)}
                        className="btn"
                        style={{
                          background: "#7C1922",
                          color: "#fff",
                          fontWeight: 500,
                          fontSize: "0.95rem",
                          borderRadius: "6px",
                          padding: "6px 18px",
                          ...styles.bold,
                        }}
                      >
                        Record your Vitals
                      </button>
                    </div>
                  </div>
                </section>

                {/* Mobile View - Show vitals directly with web-style circular design */}
                <section className="d-lg-none">
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: "20px",
                    }}
                  >
                    <h3
                      style={{
                        fontFamily: "Gilroy-Bold, sans-serif",
                        fontSize: "20px",
                        color: "#232323",
                        margin: 0,
                      }}
                    >
                      Vitals
                    </h3>
                    <button
                      onClick={handleMobileVitalsClick}
                      style={{
                        background: "transparent",
                        border: "none",
                        color: "#8C181B",
                        fontFamily: "Gilroy-SemiBold, sans-serif",
                        fontSize: "14px",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        gap: "5px",
                      }}
                    >
                      Update Vitals →
                    </button>
                  </div>

                  {/* Vitals Cards with Circular Progress - Web Style */}
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(2, 1fr)",
                      gap: "16px",
                      marginBottom: "24px",
                    }}
                  >
                    {/* Heart Rate Card */}
                    <div
                      style={{
                        background: "#FAFAFA",
                        borderRadius: "16px",
                         border: "1px solid #527ef0",
                        padding: "20px 15px",
                        textAlign: "center",
                        position: "relative",
                      }}
                    >
                      <div style={{ position: "relative", display: "inline-block" }}>
                        <Image
                          src="/images/heartrate.svg"
                          alt="Heart Rate"
                          width={100}
                          height={100}
                          style={{
                            filter: "drop-shadow(0 4px 8px rgba(0,0,0,0.1))",
                          }}
                        />
                        {/* Value Overlay */}
                        <div
                          style={{
                            position: "absolute",
                            top: "50%",
                            left: "50%",
                            transform: "translate(-50%, -50%)",
                            fontFamily: "Gilroy-Bold, sans-serif",
                            fontSize: "24px",
                            
                            color: "#333",
                          }}
                        >
                          {vitalsData.heartRate}
                        </div>
                        {/* Tag Badge */}
                        <div
                          style={{
                            position: "absolute",
                            top: "-5px",
                            right: "-10px",
                            background: "#4285F4",
                            color: "white",
                            padding: "4px 8px",
                                
                            borderRadius: "12px",
                            fontSize: "10px",
                            fontFamily: "Gilroy-Bold, sans-serif",
                            boxShadow: "0 2px 6px rgba(0,0,0,0.2)",
                          }}
                        >
                          {vitalsData.heartRate} BPM
                        </div>
                      </div>
                      <h6
                        style={{
                          fontFamily: "Gilroy-Bold, sans-serif",
                          fontSize: "14px",
                          color: "#333",
                         
                          marginTop: "10px",
                          marginBottom: 0,
                        }}
                      >
                        Heart Rate
                      </h6>
                    </div>

                    {/* Blood Pressure Card */}
                    <div
                      style={{
                        background: "#FAFAFA",
                        borderRadius: "16px",
                             border: "1px solid rgb(140 24 27)",
                        padding: "20px 15px",
                        textAlign: "center",
                        position: "relative",
                      }}
                    >
                      <div style={{ position: "relative", display: "inline-block" }}>
                        <Image
                          src="/images/bloodpressure.svg"
                          alt="Blood Pressure"
                          width={100}
                          height={100}
                          style={{
                            filter: "drop-shadow(0 4px 8px rgba(0,0,0,0.1))",
                          }}
                        />
                        {/* Value Overlay */}
                        <div
                          style={{
                            position: "absolute",
                            top: "50%",
                            left: "50%",
                            transform: "translate(-50%, -50%)",
                            fontFamily: "Gilroy-Bold, sans-serif",
                            fontSize: "24px",
                            color: "#333",
                          }}
                        >
                          {vitalsData.bloodPressureSystolic}
                        </div>
                        {/* Tag Badge */}
                        <div
                          style={{
                            position: "absolute",
                            top: "-5px",
                            right: "-10px",
                            background: "#8C181B",
                            color: "white",
                            padding: "4px 8px",
                            borderRadius: "12px",
                            fontSize: "10px",
                            fontFamily: "Gilroy-Bold, sans-serif",
                            boxShadow: "0 2px 6px rgba(0,0,0,0.2)",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {vitalsData.bloodPressureSystolic}/{vitalsData.bloodPressureDiastolic} mmHg
                        </div>
                      </div>
                      <h6
                        style={{
                          fontFamily: "Gilroy-Bold, sans-serif",
                          fontSize: "14px",
                          color: "#333",
                          marginTop: "10px",
                          marginBottom: 0,
                        }}
                      >
                        Blood Pressure
                      </h6>
                    </div>

                    {/* Glucose Level Card */}
                    <div
                      style={{
                        background: "#FAFAFA",
                        borderRadius: "16px",
                        padding: "20px 15px",
                             border: "1px solid rgb(52 168 83)",
                        textAlign: "center",
                        position: "relative",
                      }}
                    >
                      <div style={{ position: "relative", display: "inline-block" }}>
                        <Image
                          src="/images/gulocoselevel.svg"
                          alt="Glucose Level"
                          width={100}
                          height={100}
                          style={{
                            filter: "drop-shadow(0 4px 8px rgba(0,0,0,0.1))",
                          }}
                        />
                        {/* Value Overlay */}
                        <div
                          style={{
                            position: "absolute",
                            top: "50%",
                            left: "50%",
                            transform: "translate(-50%, -50%)",
                            fontFamily: "Gilroy-Bold, sans-serif",
                            fontSize: "24px",
                            color: "#333",
                          }}
                        >
                          {vitalsData.glucoseLevel}
                        </div>
                        {/* Tag Badge */}
                        <div
                          style={{
                            position: "absolute",
                            top: "-5px",
                            right: "-10px",
                            background: "#34A853",
                            color: "white",
                            padding: "4px 8px",
                            borderRadius: "12px",
                            fontSize: "10px",
                            fontFamily: "Gilroy-Bold, sans-serif",
                            boxShadow: "0 2px 6px rgba(0,0,0,0.2)",
                          }}
                        >
                          {vitalsData.glucoseLevel} mg/dL
                        </div>
                      </div>
                      <h6
                        style={{
                          fontFamily: "Gilroy-Bold, sans-serif",
                          fontSize: "14px",
                          color: "#333",
                          marginTop: "10px",
                          marginBottom: 0,
                        }}
                      >
                        Glucose Level
                      </h6>
                    </div>
                  </div>
                </section>
              </>
            )}

            {/* Bottom Section */}
            <section className="row pt-4 bottom-section-mobile">
              <div className="col-md-6">
                <div className="card border-0 shadow-sm rounded-4 h-100">
                  <div className="card-body px-0 pt-3 pb-4">
                    <h5
                      className="fw-bold text-center mb-3"
                      style={{ fontSize: "1.15rem",
                            background: "#7c1922",
    padding: "8px",
    color: "white",
    borderRadius:"50px",
                        
                        
                        ...styles.heading }}
                    >
                      Health Tips
                    </h5>
                    <hr
                      className="my-4"
                      style={{ borderColor: "#E9E9E9", borderWidth: "1px" }}
                    />

                    <div
                      className="scrollable-content health-tips-mobile"
                      style={{
                        maxHeight: "180px",
                        overflowY: "auto",
                        scrollbarWidth: "thin",
                        scrollbarColor: "#8C181B #f5f5f5",
                        WebkitOverflowScrolling: "touch",
                        transform: "translateZ(0)",
                        willChange: "scroll-position",
                      }}
                    >
                      <div
                        className="d-flex align-items-center px-4 py-3"
                        style={{ borderBottom: "1px solid #F0F0F0" }}
                      >
                        <div
                          className="d-flex align-items-center justify-content-center rounded-3 me-3"
                          style={{
                            background: "#ffebee",
                            width: "44px",
                            height: "44px",
                          }}
                        >
                          <Image
                            src="/images/healthtips.svg"
                            alt="Health Tips"
                            width={24}
                            height={24}
                          />
                        </div>
                        <div
                          className="text-start"
                          style={{
                            fontSize: "1rem",
                            color: "#232323",
                            ...styles.subheading,
                          }}
                        >
                          Drink at least 8 glasses of water daily for better
                          hydration
                        </div>
                      </div>

                      <div className="d-flex align-items-center px-4 py-3">
                        <div
                          className="d-flex align-items-center justify-content-center rounded-3 me-3"
                          style={{
                            background: "#ffebee",
                            width: "44px",
                            height: "44px",
                          }}
                        >
                          <Image
                            src="/images/healthtips.svg"
                            alt="Health Tips"
                            width={24}
                            height={24}
                          />
                        </div>
                        <div
                          className="text-start"
                          style={{
                            fontSize: "1rem",
                            color: "#232323",
                            ...styles.subheading,
                          }}
                        >
                          Take 30 minutes walk daily to improve cardiovascular
                          health
                        </div>
                      </div>
                      <div className="d-flex align-items-center px-4 py-3">
                        <div
                          className="d-flex align-items-center justify-content-center rounded-3 me-3"
                          style={{
                            background: "#ffebee",
                            width: "44px",
                            height: "44px",
                          }}
                        >
                          <Image
                            src="/images/healthtips.svg"
                            alt="Health Tips"
                            width={24}
                            height={24}
                          />
                        </div>
                        <div
                          className="text-start"
                          style={{
                            fontSize: "1rem",
                            color: "#232323",
                            ...styles.subheading,
                          }}
                        >
                          Get 7-8 hours of quality sleep for better mental
                          health
                        </div>
                      </div>
                      <div className="d-flex align-items-center px-4 py-3">
                        <div
                          className="d-flex align-items-center justify-content-center rounded-3 me-3"
                          style={{
                            background: "#ffebee",
                            width: "44px",
                            height: "44px",
                          }}
                        >
                          <Image
                            src="/images/healthtips.svg"
                            alt="Health Tips"
                            width={24}
                            height={24}
                          />
                        </div>
                        <div
                          className="text-start"
                          style={{
                            fontSize: "1rem",
                            color: "#232323",
                            ...styles.subheading,
                          }}
                        >
                          Include more fruits and vegetables in your daily diet
                        </div>
                      </div>
                      <div className="d-flex align-items-center px-4 py-3">
                        <div
                          className="d-flex align-items-center justify-content-center rounded-3 me-3"
                          style={{
                            background: "#ffebee",
                            width: "44px",
                            height: "44px",
                          }}
                        >
                          <Image
                            src="/images/healthtips.svg"
                            alt="Health Tips"
                            width={24}
                            height={24}
                          />
                        </div>
                        <div
                          className="text-start"
                          style={{
                            fontSize: "1rem",
                            color: "#232323",
                            ...styles.subheading,
                          }}
                        >
                          Practice meditation for 10 minutes daily to reduce
                          stress
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <div className="col-md-6">
                <div className="card border-0 shadow-sm rounded-4 h-100">
                  <div className="card-body px-0 pt-3 pb-4">
                    <h5
                      className="fw-bold text-center mb-3"
                      style={{ fontSize: "1.15rem",                background: "#7c1922",
    padding: "8px",
    color: "white",
    borderRadius:"50px", ...styles.heading }}
                    >
                      Notifications Alert
                    </h5>
                    <hr
                      className="my-4"
                      style={{ borderColor: "#E9E9E9", borderWidth: "1px" }}
                    />

                    <div
                      className="scrollable-content px-3 notifications-mobile"
                      style={{
                        maxHeight: "180px",
                        overflowY: "auto",
                        scrollbarWidth: "thin",
                        scrollbarColor: "#8C181B #f5f5f5",
                        WebkitOverflowScrolling: "touch",
                        transform: "translateZ(0)",
                        willChange: "scroll-position",
                      }}
                    >
                      {/* Show "View All" link */}
                      <div className="d-flex justify-content-between align-items-center mb-2">
                        <small style={{ color: "#666", ...styles.subheading }}>
                          Recent notifications {getUnreadCount() > 0 && `(${getUnreadCount()} unread)`}
                        </small>
                        <div className="d-flex gap-2">
                          <button
                            onClick={handleNotificationClick}
                            style={{
                              background: "none",
                              border: "none",
                              color: "#8C181B",
                              fontSize: "12px",
                              cursor: "pointer",
                              ...styles.subheading,
                            }}
                          >
                            View All
                          </button>
                        </div>
                      </div>

                      {/* Real Notifications */}
                      {(() => {
                        const recentNotifications = JSON.parse(
                          localStorage.getItem("medcrossing_notifications") ||
                            "[]",
                        ).slice(0, 4); // Show only first 4 notifications in dashboard

                        if (recentNotifications.length === 0) {
                          return (
                            <div className="text-center py-3">
                              <Image
                                src="/images/notificationBell.svg"
                                alt="No notifications"
                                width={32}
                                height={32}
                                style={{ opacity: 0.3, marginBottom: "10px" }}
                              />
                              <p
                                style={{
                                  margin: 0,
                                  fontSize: "0.85rem",
                                  color: "#666",
                                  ...styles.subheading,
                                }}
                              >
                                No notifications yet
                              </p>
                              <small
                                style={{
                                  display: "block",
                                  marginTop: "5px",
                                  color: "#999",
                                  fontSize: "0.75rem",
                                  ...styles.subheading,
                                }}
                              >
                                Book an appointment to receive notifications
                              </small>
                            </div>
                          );
                        }

                        const getNotificationIcon = (type) => {
                          switch (type) {
                            case "appointment_confirmed":
                            case "appointment_reminder":
                              return "/images/notificationBell.svg";
                            case "medicine_reminder":
                            case "lab_results":
                            case "prescription_ready":
                              return "/images/bluenotificationBell.svg";
                            default:
                              return "/images/notificationBell.svg";
                          }
                        };

                        const getNotificationBgColor = (type) => {
                          switch (type) {
                            case "appointment_confirmed":
                            case "appointment_reminder":
                              return "#e8f5e9";
                            case "medicine_reminder":
                            case "lab_results":
                            case "prescription_ready":
                              return "#e3f2fd";
                            default:
                              return "#e8f5e9";
                          }
                        };

                        const formatTimeAgo = (timestamp) => {
                          const now = new Date();
                          const notificationTime = new Date(timestamp);
                          const diffInMinutes = Math.floor(
                            (now - notificationTime) / (1000 * 60),
                          );

                          if (diffInMinutes < 1) return "Just now";
                          if (diffInMinutes < 60)
                            return `${diffInMinutes}m ago`;

                          const diffInHours = Math.floor(diffInMinutes / 60);
                          if (diffInHours < 24) return `${diffInHours}h ago`;

                          const diffInDays = Math.floor(diffInHours / 24);
                          if (diffInDays === 1) return "Yesterday";
                          if (diffInDays < 7) return `${diffInDays}d ago`;

                          return notificationTime.toLocaleDateString();
                        };

                        return (
                          <div className="row g-2">
                            {recentNotifications.map((notification, index) => (
                              <div
                                key={notification.id || index}
                                className="col-6"
                              >
                                <div
                                  className="d-flex align-items-start p-2 mb-2"
                                  style={{
                                    background: notification.read
                                      ? "#f8f9fa"
                                      : "#fff",
                                    borderRadius: "8px",
                                    minHeight: "65px",
                                    border: notification.read
                                      ? "1px solid #f0f0f0"
                                      : "1px solid #e3f2fd",
                                    cursor: "pointer",
                                    position: "relative",
                                  }}
                                  onClick={handleNotificationClick}
                                >
                                  {!notification.read && (
                                    <div
                                      style={{
                                        position: "absolute",
                                        top: "4px",
                                        right: "4px",
                                        width: "6px",
                                        height: "6px",
                                        background: "#8C181B",
                                        borderRadius: "50%",
                                      }}
                                    ></div>
                                  )}
                                  <div
                                    className="d-flex align-items-center justify-content-center rounded-3 me-2"
                                    style={{
                                      background: getNotificationBgColor(
                                        notification.type,
                                      ),
                                      width: "32px",
                                      height: "32px",
                                      flexShrink: 0,
                                    }}
                                  >
                                    <Image
                                      src={getNotificationIcon(
                                        notification.type,
                                      )}
                                      alt="Notification"
                                      width={16}
                                      height={16}
                                    />
                                  </div>
                                  <div className="flex-grow-1">
                                    <p
                                      className="mb-0"
                                      style={{
                                        fontSize: "0.85rem",
                                        color: notification.read
                                          ? "#666"
                                          : "#232323",
                                        fontWeight: notification.read
                                          ? "400"
                                          : "500",
                                        ...(notification.read
                                          ? styles.subheading
                                          : styles.subheading),
                                        lineHeight: "1.2",
                                      }}
                                    >
                                      {notification.title}
                                    </p>
                                    <small
                                      className="text-muted d-block"
                                      style={{
                                        fontSize: "0.75rem",
                                        ...styles.subheading,
                                        lineHeight: "1.2",
                                        marginTop: "2px",
                                      }}
                                    >
                                      {notification.message?.length > 30
                                        ? `${notification.message.substring(0, 30)}...`
                                        : notification.message}
                                    </small>
                                    {notification.doctorName && (
                                      <small
                                        className="text-muted d-block"
                                        style={{
                                          fontSize: "0.7rem",
                                          ...styles.subheading,
                                          marginTop: "1px",
                                        }}
                                      >
                                        {notification.doctorName}
                                      </small>
                                    )}
                                    <small
                                      className="text-muted"
                                      style={{
                                        fontSize: "0.7rem",
                                        ...styles.subheading,
                                      }}
                                    >
                                      {formatTimeAgo(
                                        notification.timestamp ||
                                          notification.createdAt,
                                      )}
                                    </small>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </>
          )
        )}

        {/* Categories Section - Show Find Doctor Page */}
        {activeSection === "categories" && <FindDoctorPage />}

        {/* Appointments Section */}
        {activeSection === "appointments" && (
          isGuest ? (
            <GuestLockedSection
              title="Log in to view your appointments"
              message="Create a free account or log in to see and manage your upcoming and past appointments."
            />
          ) : (
            <PatientAppointments styles={styles} />
          )
        )}

        {/* Patient Meetings Section */}
        {activeSection === "patient-meetings" && (
          isGuest ? (
            <GuestLockedSection
              title="Log in to view your meetings"
              message="Create a free account or log in to join and manage your scheduled video meetings."
            />
          ) : (
            <PatientMeetings styles={styles} />
          )
        )}

        {/* Medical Record Section */}
        {activeSection === "medical-record" && (
          isGuest ? (
            <GuestLockedSection
              title="Log in to view your medical records"
              message="Create a free account or log in to access your health records securely."
            />
          ) : (
            <PatientMedicalRecord styles={styles} />
          )
        )}

        {/* Doctor Prescriptions Section */}
        {activeSection === "doctor-prescriptions" && (
          isGuest ? (
            <GuestLockedSection
              title="Log in to view your prescriptions"
              message="Create a free account or log in to see prescriptions your doctors have issued for you."
            />
          ) : (
            <DoctorPrescriptions styles={styles} />
          )
        )}

        {/* Products Section */}
        {activeSection === "pharmacy" && <PatientProducts styles={styles} />}

        {/* Settings Section */}
        {activeSection === "settings" && (
          isGuest ? (
            <GuestLockedSection
              title="Log in to manage your settings"
              message="Create a free account or log in to update your profile, password, and preferences."
            />
          ) : (
            <PatientSettings styles={styles} />
          )
        )}

        {/* Notifications Section */}
        {activeSection === "notification" && (
          <PatientNotifications styles={styles} />
        )}

        {/* Doctor Profile Section */}
        {activeSection === "doctor-profile" && selectedDoctorId && (
          <div
            style={{
              backgroundColor: "#fff",
              borderRadius: "12px",
              padding: "20px",
            }}
          >
            <div className="d-flex align-items-center mb-3">
              <button
                onClick={() => setActiveSection("categories")}
                className="btn btn-sm me-3"
                style={{
                  backgroundColor: "#f8f9fa",
                  border: "1px solid #dee2e6",
                  color: "#6c757d",
                  borderRadius: "8px",
                  padding: "8px 16px",
                  fontFamily: "Gilroy-Medium, sans-serif",
                }}
              >
                ← Back to Doctors
              </button>
              <h4 style={{ ...styles.heading, margin: 0 }}>Doctor Profile</h4>
            </div>
            <DoctorProfile
              doctorId={selectedDoctorId}
              isEmbedded={true}
              onRequestAppointment={handleAppointmentRequest}
            />
          </div>
        )}

        {/* VIP Doctor Profile Section */}
        {activeSection === "vip-doctor-profile" && selectedDoctorId && (
          <div
            style={{
              backgroundColor: "#fff",
              borderRadius: "12px",
              padding: "20px",
            }}
          >
            <div className="d-flex align-items-center mb-3">
              <button
                onClick={() => setActiveSection("categories")} // Assuming categories shows both VIP and normal doctors
                className="btn btn-sm me-3"
                style={{
                  backgroundColor: "#f8f9fa",
                  border: "1px solid #dee2e6",
                  color: "#6c757d",
                  borderRadius: "8px",
                  padding: "8px 16px",
                  fontFamily: "Gilroy-Medium, sans-serif",
                }}
              >
                ← Back to VIP Doctors
              </button>
              <h4 style={{ ...styles.heading, margin: 0 }}>
                VIP Doctor Profile
              </h4>
            </div>
            <VipDoctorProfile
              doctorId={selectedDoctorId}
              isEmbedded={true}
              onRequestAppointment={handleVipAppointmentRequest}
            />
          </div>
        )}

        {/* Payment Section */}
        {activeSection === "payment" && (
          <div
            style={{
              backgroundColor: "#fff",
              borderRadius: "12px",
              padding: "20px",
            }}
          >
            <div className="d-flex align-items-center mb-3">
              <button
                onClick={() => {
                  // Assuming we go back to the doctor profile after payment is initiated
                  // This might need adjustment based on the actual flow
                  setActiveSection("doctor-profile");
                }}
                className="btn btn-sm me-3"
                style={{
                  backgroundColor: "#f8f9fa",
                  border: "1px solid #dee2e6",
                  color: "#6c757d",
                  borderRadius: "8px",
                  padding: "8px 16px",
                  fontFamily: "Gilroy-Medium, sans-serif",
                }}
              >
                ← Back to Profile
              </button>
              <h4 style={{ ...styles.heading, margin: 0 }}>Payment</h4>
            </div>
            <PaymentPage isEmbedded={true} />
          </div>
        )}

        {/* Medication Reminder Section */}
        {activeSection === "medication-reminder" && (
          isGuest ? (
            <GuestLockedSection
              title="Log in to view medication reminders"
              message="Create a free account or log in to set up and manage your medication reminders."
            />
          ) : (
            <MedicationReminder styles={styles} />
          )
        )}

        {/* Consultation Requests Section */}
        {activeSection === "consultation-requests" && (
          isGuest ? (
            <GuestLockedSection
              title="Log in to view consultation requests"
              message="Create a free account or log in to send and track consultation requests with doctors."
            />
          ) : (
            <PatientConsultationRequests styles={styles} />
          )
        )}
      </main>

      {/* Logout Modal */}
      <SessionTimeoutModal
        isOpen={showSessionTimeoutModal}
        secondsLeft={sessionTimeoutSecondsLeft}
        onStayLoggedIn={handleStayLoggedIn}
        onLogoutNow={handleSessionLogoutNow}
      />

      {/* Logout Modal */}
      <LogoutModal
        isOpen={showLogoutModal}
        onClose={handleCloseLogoutModal}
        onConfirm={handleConfirmLogout}
        isLoading={isLoggingOut}
      />

      {/* Navigation Warning Modal */}
      <NavigationWarningModal
        isOpen={showNavigationModal}
        onClose={handleNavigationCancel}
        onConfirm={handleNavigationConfirm}
      />

      {/* First-visit onboarding tour */}
      <OnboardingTour
        steps={tourSteps}
        active={tourActive}
        storageKey={tourStorageKey}
        onClose={() => setTourActive(false)}
      />

      {/* Mobile Vitals Update Modal */}
      {showMobileVitalsModal && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0,0,0,0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 2000,
            padding: '15px',
          }}
          onClick={handleCancelMobileVitals}
        >
          <div
            style={{
              backgroundColor: 'white',
              padding: '24px 18px',
              borderRadius: '20px',
              width: '100%',
              maxWidth: '420px',
              maxHeight: '90vh',
              overflow: 'auto',
              WebkitOverflowScrolling: 'touch',
              transform: 'translateZ(0)',
              boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h4 style={{ 
              marginBottom: '22px', 
              color: '#333', 
              fontFamily: 'Gilroy-Bold, sans-serif',
              textAlign: 'center',
              fontSize: '20px'
            }}>
              Update Your Vitals
            </h4>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* Heart Rate Input */}
              <div>
                <label style={{
                  display: 'block',
                  marginBottom: '8px',
                  fontFamily: 'Gilroy-SemiBold, sans-serif',
                  color: '#4285F4',
                  fontSize: '14px'
                }}>
                  ♥ Heart Rate (BPM)
                </label>
                <input
                  type="number"
                  value={inputValues.heartRate}
                  onChange={(e) => handleInputChange('heartRate', e.target.value)}
                  placeholder="Enter heart rate (e.g., 72)"
                  style={{
                    width: '100%',
                    padding: '14px 12px',
                    border: '2px solid #e9ecef',
                    borderRadius: '12px',
                    fontSize: '14px',
                    fontFamily: 'Gilroy-Regular, sans-serif',
                    transition: 'border-color 0.3s ease',
                    outline: 'none',
                    boxSizing: 'border-box'
                  }}
                  onFocus={(e) => e.target.style.borderColor = '#4285F4'}
                  onBlur={(e) => e.target.style.borderColor = '#e9ecef'}
                />
              </div>

              {/* Blood Pressure Inputs */}
              <div>
                <label style={{
                  display: 'block',
                  marginBottom: '8px',
                  fontFamily: 'Gilroy-SemiBold, sans-serif',
                  color: '#8C181B',
                  fontSize: '14px'
                }}>
                  ⊕ Blood Pressure (mmHg)
                </label>
                <div style={{ 
                  display: 'flex', 
                  gap: '8px', 
                  alignItems: 'center',
                  width: '100%'
                }}>
                  <input
                    type="number"
                    value={inputValues.bloodPressureSystolic}
                    onChange={(e) => handleInputChange('bloodPressureSystolic', e.target.value)}
                    placeholder="Systolic (e.g., 120)"
                    style={{
                      flex: 1,
                      minWidth: 0,
                      padding: '14px 12px',
                      border: '2px solid #e9ecef',
                      borderRadius: '12px',
                      fontSize: '14px',
                      fontFamily: 'Gilroy-Regular, sans-serif',
                      transition: 'border-color 0.3s ease',
                      outline: 'none',
                      boxSizing: 'border-box'
                    }}
                    onFocus={(e) => e.target.style.borderColor = '#8C181B'}
                    onBlur={(e) => e.target.style.borderColor = '#e9ecef'}
                  />
                  <span style={{ 
                    fontSize: '18px', 
                    color: '#666',
                    fontFamily: 'Gilroy-Bold, sans-serif',
                    flexShrink: 0,
                    lineHeight: 1
                  }}>/</span>
                  <input
                    type="number"
                    value={inputValues.bloodPressureDiastolic}
                    onChange={(e) => handleInputChange('bloodPressureDiastolic', e.target.value)}
                    placeholder="Diastolic (e.g., 80)"
                    style={{
                      flex: 1,
                      minWidth: 0,
                      padding: '14px 12px',
                      border: '2px solid #e9ecef',
                      borderRadius: '12px',
                      fontSize: '14px',
                      fontFamily: 'Gilroy-Regular, sans-serif',
                      transition: 'border-color 0.3s ease',
                      outline: 'none',
                      boxSizing: 'border-box'
                    }}
                    onFocus={(e) => e.target.style.borderColor = '#8C181B'}
                    onBlur={(e) => e.target.style.borderColor = '#e9ecef'}
                  />
                </div>
              </div>

              {/* Glucose Level Input */}
              <div>
                <label style={{
                  display: 'block',
                  marginBottom: '8px',
                  fontFamily: 'Gilroy-SemiBold, sans-serif',
                  color: '#34A853',
                  fontSize: '14px'
                }}>
                  ◐ Glucose Level (mg/dL)
                </label>
                <input
                  type="number"
                  value={inputValues.glucoseLevel}
                  onChange={(e) => handleInputChange('glucoseLevel', e.target.value)}
                  placeholder="Enter glucose level (e.g., 95)"
                  style={{
                    width: '100%',
                    padding: '14px 12px',
                    border: '2px solid #e9ecef',
                    borderRadius: '12px',
                    fontSize: '14px',
                    fontFamily: 'Gilroy-Regular, sans-serif',
                    transition: 'border-color 0.3s ease',
                    outline: 'none',
                    boxSizing: 'border-box'
                  }}
                  onFocus={(e) => e.target.style.borderColor = '#34A853'}
                  onBlur={(e) => e.target.style.borderColor = '#e9ecef'}
                />
              </div>
            </div>

            {/* Action Buttons */}
            <div style={{
              display: 'flex',
              gap: '10px',
              marginTop: '24px'
            }}>
              <button
                onClick={handleCancelMobileVitals}
                style={{
                  flex: 1,
                  padding: '13px',
                  border: '2px solid #ddd',
                  backgroundColor: 'white',
                  borderRadius: '12px',
                  cursor: 'pointer',
                  fontSize: '14px',
                  fontFamily: 'Gilroy-Medium, sans-serif',
                  color: '#333',
                  transition: 'all 0.3s ease'
                }}
              >
                Cancel
              </button>
              <button
                onClick={handleSaveMobileVitals}
                style={{
                  flex: 1,
                  padding: '13px',
                  border: 'none',
                  backgroundColor: '#8C181B',
                  color: 'white',
                  borderRadius: '12px',
                  cursor: 'pointer',
                  fontSize: '14px',
                  fontFamily: 'Gilroy-SemiBold, sans-serif',
                  transition: 'all 0.3s ease'
                }}
              >
                Save Vitals
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PatientDashboard;