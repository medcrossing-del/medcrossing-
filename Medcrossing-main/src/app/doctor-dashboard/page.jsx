"use client";
import React, { useState, useEffect } from "react";
import Image from "next/image";
import { requireAuth, redirectToLogin } from "../../lib/authMiddleware";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../../lib/firebase";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faBell,
  faUser,
  faSignOutAlt,
  faEllipsisV,
} from "@fortawesome/free-solid-svg-icons";
import DoctorSidebar from "../../components/DoctorSidebar/DoctorSidebar";
import LogoutModal from "../../components/LogoutModal/LogoutModal";
import Dashboard from "../../components/DoctorDashboard/Dashboard";
import Appointments from "../../components/DoctorDashboard/Appointments";
import DoctorMeetings from "../../components/DoctorDashboard/DoctorMeetings";
import Patients from "../../components/DoctorDashboard/Patients";
import EMR from "../../components/DoctorDashboard/HealthRecord";
import Notes from "../../components/DoctorDashboard/Notes";
import MyAvailability from "../../components/DoctorDashboard/MyAvailability";
import GoogleCalendar from "../../components/DoctorDashboard/GoogleCalendar";
import DoctorNotifications from "../../components/DoctorDashboard/DoctorNotifications";
import Settings from "../../components/DoctorDashboard/Settings";
import { signOutUser } from "../../lib/auth";
import { getNotificationsByDoctor } from "../../lib/doctorNotifications";
import MedCrossingAI from "../../components/MedCrossingAI/MedCrossingAI";
import { useNotification } from "../../hooks/useNotification";
import NavigationWarningModal from "../../components/NavigationWarningModal/NavigationWarningModal";
import { useBeforeUnload } from "../../hooks/useBeforeUnload";
import useInactivityLogout from "../../hooks/useInactivityLogout";
import SessionTimeoutModal from "../../components/SessionTimeoutModal/SessionTimeoutModal";

const DoctorDashboard = () => {
  const DASHBOARD_SECTION_KEY = "doctorDashboardActiveSection";
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showAIChat, setShowAIChat] = useState(false);
  const { notify } = useNotification();
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
  const [activeSection, setActiveSection] = useState("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notificationCount, setNotificationCount] = useState(0);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleSectionChange = (section) => {
    if (!section) return;

    setActiveSection(section);

    if (typeof window !== "undefined") {
      localStorage.setItem(DASHBOARD_SECTION_KEY, section);

      const currentUrl = new URL(window.location.href);
      currentUrl.searchParams.set("section", section);
      window.history.replaceState({}, "", currentUrl.toString());
    }
  };

  // Protect against browser navigation (but not during logout)
  const {
    showNavigationModal,
    handleNavigationConfirm,
    handleNavigationCancel,
  } = useBeforeUnload(!isLoggingOut); // Disable navigation warning when logging out

  useEffect(() => {
    const initDoctorDashboard = async () => {
      // Check authentication first
      const authCheck = requireAuth("doctor");

      if (!authCheck.authorized) {
        if (
          authCheck.reason === "APPLICATION_PENDING" ||
          authCheck.reason === "APPLICATION_REJECTED"
        ) {
          await signOutUser();
          localStorage.removeItem("userData");
          localStorage.removeItem("firebaseUser");
          const status =
            authCheck.reason === "APPLICATION_PENDING" ? "pending" : "rejected";
          window.location.href = `/login?type=doctor&status=${status}`;
          return;
        }
        redirectToLogin("doctor");
        return;
      }

      // Defense-in-depth: the primary gate for a pending/rejected doctor is
      // signInUser itself (they can't get a session in the first place), but
      // re-check the live Firestore status here too, in case an
      // already-logged-in doctor's application gets rejected mid-session
      // (localStorage would still hold a valid-looking cached session).
      try {
        const uid = authCheck.userData?.uid;
        if (uid) {
          const doctorSnap = await getDoc(doc(db, "doctors", uid));
          if (doctorSnap.exists()) {
            const liveStatus = doctorSnap.data().applicationStatus;
            if (liveStatus === "pending" || liveStatus === "rejected") {
              await signOutUser();
              localStorage.removeItem("userData");
              localStorage.removeItem("firebaseUser");
              const message =
                liveStatus === "pending"
                  ? "Your application is still under review."
                  : "Your application was not approved.";
              window.location.href = `/login?type=doctor&status=${liveStatus}`;
              console.warn(message);
              return;
            }
          }
        }
      } catch (statusCheckError) {
        // If the live check itself fails (e.g. transient network error),
        // don't lock out an already-approved doctor over it — fall through
        // and let them use the dashboard as normal.
        console.error("Error re-checking doctor application status:", statusCheckError);
      }

      setUserData(authCheck.userData);

      // Restore active section by priority: URL section, saved section, default section.
      const urlParams = new URLSearchParams(window.location.search);
      const section = urlParams.get("section");
      const persistedSection = localStorage.getItem(DASHBOARD_SECTION_KEY);
      const initialSection = section || persistedSection || "dashboard";
      handleSectionChange(initialSection);

      // Add body class for navbar/footer hiding
      if (typeof document !== "undefined") {
        document.body.classList.add("patient-dashboard-active");
      }
    };

    initDoctorDashboard();

    // Cleanup function to remove body class
    return () => {
      if (typeof document !== "undefined") {
        document.body.classList.remove("patient-dashboard-active");
      }
    };
  }, []);

  // Fetch notification count
  useEffect(() => {
    const fetchNotificationCount = async () => {
      try {
        if (typeof window === "undefined") return;

        const doctorData = localStorage.getItem("userData");
        if (!doctorData) return;

        const doctor = JSON.parse(doctorData);
        const doctorId = doctor.uid || doctor.id;

        const notificationsResult = await getNotificationsByDoctor(doctorId);
        if (notificationsResult.success) {
          const unreadCount = notificationsResult.notifications.filter(
            (n) => !n.read,
          ).length;
          setNotificationCount(unreadCount);
        }
      } catch (error) {
        console.error("Error fetching notification count:", error);
      }
    };

    fetchNotificationCount();

    // Refresh notification count every 30 seconds
    const interval = setInterval(fetchNotificationCount, 30000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    if (sidebarOpen) {
      document.body.style.overflow = "hidden";
    }

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [sidebarOpen]);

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

  const handleLogoutClick = () => {
    setShowLogoutModal(true);
  };

  const handleCloseLogoutModal = () => {
    if (!isLoggingOut) {
      setShowLogoutModal(false);
    }
  };

  const handleConfirmLogout = async () => {
    setIsLoggingOut(true); // This will disable the navigation warning
    try {
      await signOutUser();
      // Clear localStorage
      localStorage.removeItem("userData");
      localStorage.removeItem("firebaseUser");
      localStorage.removeItem("medcrossing_notifications");
      localStorage.removeItem("consultationRequest");
      localStorage.removeItem(DASHBOARD_SECTION_KEY);

      // Remove body class to show navbar and footer again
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
  };

  const handleAutoLogout = async () => {
    setShowLogoutModal(false);
    await handleConfirmLogout();
  };

  const {
    showWarning: showSessionTimeoutModal,
    secondsLeft: sessionTimeoutSecondsLeft,
    stayLoggedIn: handleStayLoggedIn,
    logoutNow: handleSessionLogoutNow,
  } = useInactivityLogout({
    enabled: !!userData && !isLoggingOut,
    inactivityMs: 5 * 60 * 1000,
    warningMs: 20 * 1000,
    onAutoLogout: handleAutoLogout,
  });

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
    appointmentsTable: {
      backgroundColor: "#ffffff",
      borderRadius: "12px",
      padding: "20px",
      marginBottom: "20px",
      boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
    },
    patientCard: {
      backgroundColor: "#ffffff",
      borderRadius: "12px",
      padding: "20px",
      boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
    },
  };

  const renderSectionContent = () => {
    switch (activeSection) {
      case "dashboard":
        return (
          <Dashboard
            userData={userData}
            styles={styles}
            onQuickAction={handleSectionChange}
          />
        );
      case "appointments":
        return <Appointments userData={userData} styles={styles} />;
      case "patients":
        return <Patients styles={styles} />;
      case "emr":
        return <EMR styles={styles} />;
      case "notes":
        return <Notes styles={styles} />;
      case "availability":
        return <MyAvailability userData={userData} styles={styles} />;
      case "calendar":
        return <GoogleCalendar userData={userData} styles={styles} />;
      case "notifications":
        return <DoctorNotifications userData={userData} styles={styles} />;
      case "settings":
        return <Settings userData={userData} styles={styles} />;
      case "meetings":
        return <DoctorMeetings userData={userData} styles={styles} />;
      default:
        return <Appointments userData={userData} styles={styles} />;
    }
  };

  return (
    <div style={styles.dashboardContainer}>
      {/* Mobile Hamburger Menu */}
      <button
        className="hamburger-menu d-lg-none"
        onClick={() => setSidebarOpen(!sidebarOpen)}
        aria-label={sidebarOpen ? "Close dashboard menu" : "Open dashboard menu"}
        aria-expanded={sidebarOpen}
        style={{
          position: "fixed",
          top: "15px",
          left: "15px",
          zIndex: 1100,
          background: "#8C181B",
          border: "none",
          borderRadius: "6px",
          padding: "10px",
          cursor: "pointer",
          boxShadow: "0 2px 8px rgba(0,0,0,0.15)",
        }}
      >
        <div
          style={{
            width: "15px",
            height: "15px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <span
            style={{
              height: "2px",
              background: "#fff",
              borderRadius: "1px",
              transform: sidebarOpen
                ? "rotate(45deg) translate(6px, 6px)"
                : "none",
              transition: "all 0.3s ease",
            }}
          ></span>
          <span
            style={{
              height: "2px",
              background: "#fff",
              borderRadius: "1px",
              opacity: sidebarOpen ? "0" : "1",
              transition: "all 0.3s ease",
            }}
          ></span>
          <span
            style={{
              height: "2px",
              background: "#fff",
              borderRadius: "1px",
              transform: sidebarOpen
                ? "rotate(-50deg) translate(3px, -3px)"
                : "none",
              transition: "all 0.3s ease",
            }}
          ></span>
        </div>
      </button>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="d-lg-none"
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            width: "100%",
            height: "100dvh",
            backgroundColor: "rgba(0,0,0,0.5)",
            zIndex: 1040,
          }}
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Desktop Sidebar */}
      <div className="d-none d-lg-block">
        <DoctorSidebar
          activeSection={activeSection}
          setActiveSection={handleSectionChange}
        />
      </div>

      {/* Mobile Sidebar */}
      <div
        className={`mobile-sidebar d-lg-none ${sidebarOpen ? "open" : ""}`}
        style={{
          position: "fixed",
          top: 0,
          left: sidebarOpen ? 0 : "-300px",
          width: "280px",
          height: "100dvh",
          maxHeight: "100dvh",
          backgroundColor: "#ffffff",
          zIndex: 1050,
          transition: "left 0.3s ease",
          boxShadow: "2px 0 10px rgba(0,0,0,0.1)",
          paddingTop: "80px",
          paddingBottom: "env(safe-area-inset-bottom)",
          overflowY: "auto",
          WebkitOverflowScrolling: "touch",
        }}
      >
        <DoctorSidebar
          activeSection={activeSection}
          setActiveSection={(section) => {
            handleSectionChange(section);
            setSidebarOpen(false); // Close sidebar when section is selected
          }}
          isMobile={true}
        />
      </div>

      {/* Main Content */}
      <main
        style={styles.mainContent}
        className="main-content-mobile doctor-main-content-mobile"
      >
        {/* Header */}
        <header
          style={styles.header}
          className="dashboard-header-mobile doctor-header-mobile"
        >
          {/* Desktop Navigation Breadcrumb */}
          <div className="d-none d-lg-block">
            <h1
              style={{
                fontSize: "24px",
                fontWeight: "bold",
                color: "#000",
                margin: 0,
                ...styles.heading,
              }}
            >
              {activeSection === "appointments"
                ? "Appointments"
                : activeSection === "dashboard"
                  ? "Dashboard"
                : activeSection === "patients"
                  ? "Patients"
                  : activeSection === "availability"
                    ? "My Availability"
                    : activeSection === "calendar"
                      ? "Google Calendar"
                      : activeSection === "emr"
                        ? "Medical Records"
                        : activeSection === "notes"
                          ? "Notes"
                          : activeSection === "notifications"
                            ? "Notifications"
                            : activeSection === "settings"
                              ? "Settings"
                              : activeSection === "meetings"
                                ? "Doctor Meetings"
                                : "Dashboard"}
            </h1>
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
                placeholder="Search..."
                style={{
                  backgroundColor: "#f5f5f5",
                  boxShadow: "none",
                  border: "none",
                }}
              />
            </div>
            <div
              onClick={() => handleSectionChange("notifications")}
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
                transition: "all 0.2s ease",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = "#e0e0e0";
                e.currentTarget.style.transform = "scale(1.05)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = "#f5f5f5";
                e.currentTarget.style.transform = "scale(1)";
              }}
            >
              <Image
                src="/images/notifications.svg"
                alt="Notification"
                width={30}
                height={30}
              />
              {notificationCount > 0 && (
                <span
                  style={{
                    position: "absolute",
                    top: "6px",
                    right: "6px",
                    backgroundColor: "#8C181B",
                    color: "white",
                    borderRadius: "50%",
                    minWidth: "18px",
                    height: "18px",
                    fontSize: "10px",
                    fontWeight: "bold",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    border: "2px solid white",
                    boxShadow: "0 2px 4px rgba(0,0,0,0.2)",
                  }}
                >
                  {notificationCount > 99 ? "99+" : notificationCount}
                </span>
              )}
            </div>
            <div
              className="profile-dropdown-container"
              style={{ position: "relative" }}
            >
              <div
                onClick={() => setShowProfileDropdown(!showProfileDropdown)}
                style={{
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
                <Image
                  src={userData?.profileImage || "/images/profileavatar.svg"}
                  alt="User"
                  width={48}
                  height={48}
                  style={{ borderRadius: "50%" }}
                />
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
                      Dr.{" "}
                      {userData
                        ? `${userData.firstName} ${userData.lastName}`
                        : "John Smith"}
                    </div>
                    <div
                      style={{
                        color: "#666",
                        fontSize: "12px",
                      }}
                    >
                      {userData ? userData.email : "doctor@medcrossing.com"}
                    </div>
                  </div>

                  {/* Logout Button */}
                  <div style={{ padding: "8px" }}>
                    <button
                      onClick={handleLogoutClick}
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
                      Logout
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Mobile Header - Only Notification and Profile */}
          <div className="d-lg-none d-flex justify-content-end align-items-center gap-3 w-100">
            <a
              href="/contact"
              aria-label="Contact MedCrossing support"
              style={{
                color: "#8C181B",
                fontFamily: "Gilroy-Medium, sans-serif",
                fontSize: "13px",
                textDecoration: "none",
                whiteSpace: "nowrap",
              }}
            >
              Contact Us
            </a>
            <div
              onClick={() => handleSectionChange("notifications")}
              style={{
                background: "#f5f5f5",
                padding: "10px",
                borderRadius: "50%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: "45px",
                height: "45px",
                position: "relative",
                cursor: "pointer",
                transition: "all 0.2s ease",
              }}
              onTouchStart={(e) => {
                e.currentTarget.style.backgroundColor = "#e0e0e0";
                e.currentTarget.style.transform = "scale(0.95)";
              }}
              onTouchEnd={(e) => {
                e.currentTarget.style.backgroundColor = "#f5f5f5";
                e.currentTarget.style.transform = "scale(1)";
              }}
            >
              <Image
                src="/images/notifications.svg"
                alt="Notification"
                width={30}
                height={30}
              />
              {notificationCount > 0 && (
                <span
                  style={{
                    position: "absolute",
                    top: "4px",
                    right: "4px",
                    backgroundColor: "#8C181B",
                    color: "white",
                    borderRadius: "50%",
                    minWidth: "16px",
                    height: "16px",
                    fontSize: "9px",
                    fontWeight: "bold",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    border: "2px solid white",
                    boxShadow: "0 2px 4px rgba(0,0,0,0.2)",
                  }}
                >
                  {notificationCount > 99 ? "99+" : notificationCount}
                </span>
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
                  padding: "6px",
                  borderRadius: "50%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                  transition: "transform 0.2s ease",
                  width: "45px",
                  height: "45px",
                }}
              >
                <Image
                  src={userData?.profileImage || "/images/profileavatar.svg"}
                  alt="User"
                  width={35}
                  height={35}
                  style={{ borderRadius: "50%" }}
                />
              </div>

              {/* Mobile Dropdown Menu */}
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
                      Dr.{" "}
                      {userData
                        ? `${userData.firstName} ${userData.lastName}`
                        : "John Smith"}
                    </div>
                    <div
                      style={{
                        color: "#666",
                        fontSize: "12px",
                      }}
                    >
                      {userData ? userData.email : "doctor@medcrossing.com"}
                    </div>
                  </div>
                  <div style={{ padding: "8px" }}>
                    <button
                      onClick={handleLogoutClick}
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
                    >
                      <FontAwesomeIcon
                        icon={faSignOutAlt}
                        style={{ marginRight: "8px", fontSize: "14px" }}
                      />
                      Logout
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Mobile Search Bar - Below Header */}
        <div
          className="d-lg-none mb-3"
          style={{
            marginTop: "5px",
            backgroundColor: "#ffffff",
            padding: "15px",
            borderRadius: "12px",
            boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
          }}
        >
          <div className="input-group" style={{ maxWidth: "100%" }}>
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
              placeholder="Search..."
              style={{
                backgroundColor: "#f5f5f5",
                boxShadow: "none",
                border: "none",
                borderRadius: "0 25px 25px 0",
              }}
            />
          </div>
        </div>

        {/* Content based on active section - Using Components */}
        {renderSectionContent()}
      </main>

      <LogoutModal
        isOpen={showLogoutModal}
        onClose={handleCloseLogoutModal}
        onConfirm={handleConfirmLogout}
        isLoading={isLoggingOut}
      />

      <SessionTimeoutModal
        isOpen={showSessionTimeoutModal}
        secondsLeft={sessionTimeoutSecondsLeft}
        onStayLoggedIn={handleStayLoggedIn}
        onLogoutNow={handleSessionLogoutNow}
      />

      {/* Navigation Warning Modal */}
      <NavigationWarningModal
        isOpen={showNavigationModal}
        onClose={handleNavigationCancel}
        onConfirm={handleNavigationConfirm}
      />
    </div>
  );
};

export default DoctorDashboard;