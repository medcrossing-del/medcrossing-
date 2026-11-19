import React from "react";
import Image from "next/image";
import InitialsAvatar from "../InitialsAvatar/InitialsAvatar";
import { resolveDisplayName, isDefaultAvatarImage } from "../../utils/avatarUtils";
import {
  faHome,
  faCalendarAlt,
  faMedkit,
  faCog,
  faSignOutAlt,
  faBell,
  faVideo,
  faShoppingCart,
  faStethoscope,
  faPencilAlt,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

const Sidebar = ({ activeSection, setActiveSection, isMobile = false, userData = null, onLogout = null }) => {
  const profileImageSrc = (() => {
    const rawValue =
      userData?.profileImage || userData?.profilePicture || userData?.photoURL;

    if (!rawValue || typeof rawValue !== "string") {
      return "/images/profileavatar.svg";
    }

    const normalized = rawValue.trim();
    if (
      !normalized ||
      normalized === "null" ||
      normalized === "undefined"
    ) {
      return "/images/profileavatar.svg";
    }

    const isAllowedUrl =
      normalized.startsWith("http://") ||
      normalized.startsWith("https://") ||
      normalized.startsWith("/") ||
      normalized.startsWith("data:image/");

    return isAllowedUrl ? normalized : "/images/profileavatar.svg";
  })();
    const displayName = resolveDisplayName(userData);   

  const handleNavigation = (section) => {
    setActiveSection(section);
  };

  // This function is intended to handle appointment requests, potentially including VIP ones.
  // The provided changes modify this function to include a specific alert for VIP requests.
  const handleAppointmentRequest = (appointmentData) => {
    // Handle the appointment request - you can customize this based on your needs

    // For VIP appointments, show success message
    if (appointmentData?.isVipRequest) {
      alert(
        "🌟 Your VIP appointment request has been submitted successfully! Our support team will contact you within 24-48 hours to coordinate with the doctor.",
      );
    }

    // For regular appointments, you might want to redirect to a booking page
    // setActiveSection('appointments'); // Uncomment if you want to redirect
  };

  const styles = {
    sidebar: {
      width: isMobile ? "100%" : "293px",
      backgroundColor: "#ffffff",
      padding: isMobile ? "0" : "20px",
      boxShadow: isMobile ? "none" : "2px 0 5px rgba(0,0,0,0.1)",
      height: "100%",
      overflowY: isMobile ? "auto" : "visible",
      display: "flex",
      flexDirection: "column",
    },
    logo: {
      display: "flex",
      alignItems: "center",
      marginBottom: "30px",
      padding: isMobile ? "0 20px" : "0",
    },
    logoImg: {
      width: "40px",
      height: "40px",
      marginRight: "10px",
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
  };

  // Mobile sidebar with profile section
  if (isMobile) {
    return (
      <aside style={styles.sidebar}>
        {/* Profile Section */}
        <div
          style={{
            background: "linear-gradient(135deg, #8C181B 0%, #6B1316 100%)",
            padding: "30px 20px 25px",
            color: "white",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "15px",
              marginBottom: "15px",
            }}
          >
            <div style={{ position: "relative" }}>
              {isDefaultAvatarImage(profileImageSrc) ? (
  <InitialsAvatar
    name={displayName}
    size={60}
    border="3px solid rgba(255, 255, 255, 0.3)"
  />
) : (
  <Image
    src={profileImageSrc}
    alt="User"
    width={60}
    height={60}
    unoptimized
    style={{
      borderRadius: "50%",
      border: "3px solid rgba(255, 255, 255, 0.3)",
      objectFit: "cover",
    }}
  />
)}
              <div
                style={{
                  position: "absolute",
                  bottom: 0,
                  right: 0,
                  background: "white",
                  color: "#8C181B",
                  width: "20px",
                  height: "20px",
                  borderRadius: "50%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "10px",
                  border: "2px solid #8C181B",
                  cursor: "pointer",
                }}
                onClick={() => handleNavigation("settings")}
              >
                <FontAwesomeIcon icon={faPencilAlt} />
              </div>
            </div>
            <div style={{ flex: 1 }}>
              <h3
                style={{
                  fontFamily: "Gilroy-Bold, sans-serif",
                  fontSize: "18px",
                  margin: "0 0 3px 0",
                }}
              >
                {userData
                  ? `${userData.firstName || ""} ${userData.lastName || ""}`.trim() ||
                    userData.displayName ||
                    userData.email?.split("@")[0] ||
                    "User"
                  : "Guest"}
              </h3>
              <p
                style={{
                  fontFamily: "Gilroy-Regular, sans-serif",
                  fontSize: "13px",
                  margin: 0,
                  opacity: 0.9,
                }}
              >
                Patient
              </p>
            </div>
          </div>
        </div>

        {/* Navigation Section */}
        <nav style={{ flex: 1, padding: "20px 0", overflowY: "auto" }}>
          <ul
            className="nav flex-column"
            style={{ listStyle: "none", padding: 0, margin: 0 }}
          >
            <li className="nav-item" style={{ marginBottom: "8px", padding: "0 20px" }}>
              <button
                onClick={() => handleNavigation("dashboard")}
                className="d-flex align-items-center w-100 px-3 py-3 rounded border-0"
                style={{
                  background:
                    activeSection === "dashboard"
                      ? "linear-gradient(135deg, #F3E8E8 0%, #FFEAEA 100%)"
                      : "transparent",
                  color: activeSection === "dashboard" ? "#8C181B" : "#232323",
                  fontWeight: activeSection === "dashboard" ? 600 : 400,
                  cursor: "pointer",
                  fontSize: "15px",
                  transition: "all 0.2s ease",
                  ...(activeSection === "dashboard"
                    ? styles.bold
                    : styles.subheading),
                }}
              >
                <Image
                  src="/images/dashboard.svg"
                  alt="Dashboard"
                  width={24}
                  height={24}
                  className="me-3"
                />
                Dashboard
              </button>
            </li>
            <li className="nav-item" style={{ marginBottom: "8px", padding: "0 20px" }}>
              <button
                data-tour="tour-doctor-list-nav"
                onClick={() => handleNavigation("categories")}
                className="d-flex align-items-center w-100 px-3 py-3 rounded border-0"
                style={{
                  background:
                    activeSection === "categories"
                      ? "linear-gradient(135deg, #F3E8E8 0%, #FFEAEA 100%)"
                      : "transparent",
                  color: activeSection === "categories" ? "#8C181B" : "#232323",
                  fontWeight: activeSection === "categories" ? 600 : 400,
                  cursor: "pointer",
                  fontSize: "15px",
                  transition: "all 0.2s ease",
                  ...(activeSection === "categories"
                    ? styles.bold
                    : styles.subheading),
                }}
              >
                <Image
                  src="/images/categories.svg"
                  alt="Categories"
                  width={24}
                  height={24}
                  className="me-3"
                />
                Doctor List
              </button>
            </li>
            <li className="nav-item" style={{ marginBottom: "8px", padding: "0 20px" }}>
              <button
                onClick={() => handleNavigation("appointments")}
                className="d-flex align-items-center w-100 px-3 py-3 rounded border-0"
                style={{
                  background:
                    activeSection === "appointments"
                      ? "linear-gradient(135deg, #F3E8E8 0%, #FFEAEA 100%)"
                      : "transparent",
                  color: activeSection === "appointments" ? "#8C181B" : "#232323",
                  fontWeight: activeSection === "appointments" ? 600 : 400,
                  cursor: "pointer",
                  fontSize: "15px",
                  transition: "all 0.2s ease",
                  ...(activeSection === "appointments"
                    ? styles.bold
                    : styles.subheading),
                }}
              >
                <Image
                  src="/images/appointment.svg"
                  alt="Appointments"
                  width={24}
                  height={24}
                  className="me-3"
                />
                Appointments
              </button>
            </li>
            <li className="nav-item" style={{ marginBottom: "8px", padding: "0 20px" }}>
              <button
                onClick={() => handleNavigation("patient-meetings")}
                className="d-flex align-items-center w-100 px-3 py-3 rounded border-0"
                style={{
                  background:
                    activeSection === "patient-meetings"
                      ? "linear-gradient(135deg, #F3E8E8 0%, #FFEAEA 100%)"
                      : "transparent",
                  color: activeSection === "patient-meetings" ? "#8C181B" : "#232323",
                  fontWeight: activeSection === "patient-meetings" ? 600 : 400,
                  cursor: "pointer",
                  fontSize: "15px",
                  transition: "all 0.2s ease",
                  ...(activeSection === "patient-meetings"
                    ? styles.bold
                    : styles.subheading),
                }}
              >
                <Image
                  src="/images/meetings.svg"
                  alt="Meetings"
                  width={24}
                  height={24}
                  className="me-3"
                />
                Meetings
              </button>
            </li>
            <li className="nav-item" style={{ marginBottom: "8px", padding: "0 20px" }}>
              <button
                onClick={() => handleNavigation("medical-record")}
                className="d-flex align-items-center w-100 px-3 py-3 rounded border-0"
                style={{
                  background:
                    activeSection === "medical-record"
                      ? "linear-gradient(135deg, #F3E8E8 0%, #FFEAEA 100%)"
                      : "transparent",
                  color: activeSection === "medical-record" ? "#8C181B" : "#232323",
                  fontWeight: activeSection === "medical-record" ? 600 : 400,
                  cursor: "pointer",
                  fontSize: "15px",
                  transition: "all 0.2s ease",
                  ...(activeSection === "medical-record"
                    ? styles.bold
                    : styles.subheading),
                }}
              >
                <Image
                  src="/images/products.svg"
                  alt="Medical Record"
                  width={24}
                  height={24}
                  className="me-3"
                />
                Medical record
              </button>
            </li>
            <li className="nav-item" style={{ marginBottom: "8px", padding: "0 20px" }}>
              <button
                onClick={() => handleNavigation("doctor-prescriptions")}
                className="d-flex align-items-center w-100 px-3 py-3 rounded border-0"
                style={{
                  background:
                    activeSection === "doctor-prescriptions"
                      ? "linear-gradient(135deg, #F3E8E8 0%, #FFEAEA 100%)"
                      : "transparent",
                  color: activeSection === "doctor-prescriptions" ? "#8C181B" : "#232323",
                  fontWeight: activeSection === "doctor-prescriptions" ? 600 : 400,
                  cursor: "pointer",
                  fontSize: "15px",
                  transition: "all 0.2s ease",
                  ...(activeSection === "doctor-prescriptions"
                    ? styles.bold
                    : styles.subheading),
                }}
              >
                <Image
                  src="/images/prescription-icon.svg"
                  alt="Doctor Prescriptions"
                  width={24}
                  height={24}
                  className="me-3"
                />
                Doctor Prescriptions
              </button>
            </li>
            <li className="nav-item" style={{ marginBottom: "8px", padding: "0 20px" }}>
              <button
                onClick={() => handleNavigation("notification")}
                className="d-flex align-items-center w-100 px-3 py-3 rounded border-0"
                style={{
                  background:
                    activeSection === "notification"
                      ? "linear-gradient(135deg, #F3E8E8 0%, #FFEAEA 100%)"
                      : "transparent",
                  color: activeSection === "notification" ? "#8C181B" : "#232323",
                  fontWeight: activeSection === "notification" ? 600 : 400,
                  cursor: "pointer",
                  fontSize: "15px",
                  transition: "all 0.2s ease",
                  ...(activeSection === "notification"
                    ? styles.bold
                    : styles.subheading),
                }}
              >
                <Image
                  src="/images/notifications.svg"
                  alt="Notification"
                  width={24}
                  height={24}
                  className="me-3"
                />
                Notification
              </button>
            </li>
            <li className="nav-item" style={{ marginBottom: "8px", padding: "0 20px" }}>
              <button
                onClick={() => handleNavigation("pharmacy")}
                className="d-flex align-items-center w-100 px-3 py-3 rounded border-0"
                style={{
                  background:
                    activeSection === "pharmacy"
                      ? "linear-gradient(135deg, #F3E8E8 0%, #FFEAEA 100%)"
                      : "transparent",
                  color: activeSection === "pharmacy" ? "#8C181B" : "#232323",
                  fontWeight: activeSection === "pharmacy" ? 600 : 400,
                  cursor: "pointer",
                  fontSize: "15px",
                  transition: "all 0.2s ease",
                  ...(activeSection === "pharmacy"
                    ? styles.bold
                    : styles.subheading),
                }}
              >
                <Image
                  src="/images/product.svg"
                  alt="Pharmacy"
                  width={24}
                  height={24}
                  className="me-3"
                />
                Pharmacy
              </button>
            </li>
            <li className="nav-item" style={{ marginBottom: "8px", padding: "0 20px" }}>
              <button
                onClick={() => handleNavigation("medical-record")}
                className="d-flex align-items-center w-100 px-3 py-3 rounded border-0"
                style={{
                  background:
                    activeSection === "medical-record"
                      ? "linear-gradient(135deg, #F3E8E8 0%, #FFEAEA 100%)"
                      : "transparent",
                  color: activeSection === "medical-record" ? "#8C181B" : "#232323",
                  fontWeight: activeSection === "medical-record" ? 600 : 400,
                  cursor: "pointer",
                  fontSize: "15px",
                  transition: "all 0.2s ease",
                  ...(activeSection === "medical-record"
                    ? styles.bold
                    : styles.subheading),
                }}
              >
                <Image
                  src="/images/products.svg"
                  alt="Medical Record"
                  width={24}
                  height={24}
                  className="me-3"
                />
                Medical Record
              </button>
            </li>
            <li className="nav-item" style={{ marginBottom: "8px", padding: "0 20px" }}>
              <button
                onClick={() => handleNavigation("doctor-prescriptions")}
                className="d-flex align-items-center w-100 px-3 py-3 rounded border-0"
                style={{
                  background:
                    activeSection === "doctor-prescriptions"
                      ? "linear-gradient(135deg, #F3E8E8 0%, #FFEAEA 100%)"
                      : "transparent",
                  color: activeSection === "doctor-prescriptions" ? "#8C181B" : "#232323",
                  fontWeight: activeSection === "doctor-prescriptions" ? 600 : 400,
                  cursor: "pointer",
                  fontSize: "15px",
                  transition: "all 0.2s ease",
                  ...(activeSection === "doctor-prescriptions"
                    ? styles.bold
                    : styles.subheading),
                }}
              >
                <Image
                  src="/images/prescription-icon.svg"
                  alt="Doctor Prescriptions"
                  width={24}
                  height={24}
                  className="me-3"
                />
                Doctor Prescriptions
              </button>
            </li>
            <li className="nav-item" style={{ marginBottom: "8px", padding: "0 20px" }}>
              <button
                onClick={() => handleNavigation("medication-reminder")}
                className="d-flex align-items-center w-100 px-3 py-3 rounded border-0"
                style={{
                  background:
                    activeSection === "medication-reminder"
                      ? "linear-gradient(135deg, #F3E8E8 0%, #FFEAEA 100%)"
                      : "transparent",
                  color: activeSection === "medication-reminder" ? "#8C181B" : "#232323",
                  fontWeight: activeSection === "medication-reminder" ? 600 : 400,
                  cursor: "pointer",
                  fontSize: "15px",
                  transition: "all 0.2s ease",
                  ...(activeSection === "medication-reminder"
                    ? styles.bold
                    : styles.subheading),
                }}
              >
                <Image
                  src="/images/medicationreminder1.svg"
                  alt="Medication Reminder"
                  width={24}
                  height={24}
                  className="me-3"
                />
                Medication Reminders
              </button>
            </li>
            <li className="nav-item" style={{ marginBottom: "8px", padding: "0 20px" }}>
              <button
                onClick={() => handleNavigation("consultation-requests")}
                className="d-flex align-items-center w-100 px-3 py-3 rounded border-0"
                style={{
                  background:
                    activeSection === "consultation-requests"
                      ? "linear-gradient(135deg, #F3E8E8 0%, #FFEAEA 100%)"
                      : "transparent",
                  color: activeSection === "consultation-requests" ? "#8C181B" : "#232323",
                  fontWeight: activeSection === "consultation-requests" ? 600 : 400,
                  cursor: "pointer",
                  fontSize: "15px",
                  transition: "all 0.2s ease",
                  position: "relative",
                  ...(activeSection === "consultation-requests"
                    ? styles.bold
                    : styles.subheading),
                }}
              >
                <div
                  style={{
                    position: "relative",
                    display: "flex",
                    alignItems: "center",
                  }}
                >
                  <Image
                    src="/images/appointment.svg"
                    alt="VIP Consultations"
                    width={24}
                    height={24}
                    className="me-3"
                  />
                  {/* VIP Star Badge */}
                  <span
                    style={{
                      position: "absolute",
                      top: "-2px",
                      left: "16px",
                      backgroundColor: "#FFD700",
                      color: "#000",
                      fontSize: "9px",
                      fontWeight: "bold",
                      padding: "1px 3px",
                      borderRadius: "50%",
                      minWidth: "14px",
                      height: "14px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      boxShadow: "0 1px 3px rgba(255, 215, 0, 0.5)",
                    }}
                  >
                    ⭐
                  </span>
                </div>
                VIP Consultations
              </button>
            </li>
            <li className="nav-item" style={{ marginBottom: "8px", padding: "0 20px" }}>
              <button
                onClick={() => handleNavigation("settings")}
                className="d-flex align-items-center w-100 px-3 py-3 rounded border-0"
                style={{
                  background:
                    activeSection === "settings"
                      ? "linear-gradient(135deg, #F3E8E8 0%, #FFEAEA 100%)"
                      : "transparent",
                  color: activeSection === "settings" ? "#8C181B" : "#232323",
                  fontWeight: activeSection === "settings" ? 600 : 400,
                  cursor: "pointer",
                  fontSize: "15px",
                  transition: "all 0.2s ease",
                  ...(activeSection === "settings"
                    ? styles.bold
                    : styles.subheading),
                }}
              >
                <Image
                  src="/images/setting.svg"
                  alt="Settings"
                  width={24}
                  height={24}
                  className="me-3"
                />
                Settings
              </button>
            </li>
          </ul>
        </nav>

        {/* Logout Button */}
        <div
          style={{
            padding: "20px",
            borderTop: "1px solid #F0F0F0",
          }}
        >
          <button
            onClick={onLogout}
            className="d-flex align-items-center justify-content-center w-100 px-3 py-3 rounded border-0"
            style={{
              background: "#232323",
              color: "white",
              fontFamily: "Gilroy-SemiBold, sans-serif",
              fontSize: "15px",
              cursor: "pointer",
              transition: "all 0.2s ease",
            }}
          >
            <FontAwesomeIcon
              icon={faSignOutAlt}
              style={{ marginRight: "10px", fontSize: "16px" }}
            />
            {userData ? "Log Out" : "Log In"}
          </button>
        </div>
      </aside>
    );
  }

  // Desktop sidebar (unchanged)

  // Desktop sidebar (unchanged)
  return (
    <aside style={styles.sidebar}>
      <div style={styles.logo}>
        <Image
          src="/images/medcrossing-original-logo.png"
          alt="Medcrossing"
          width={170}
          height={48}
          className="nav-logo-img"
        />
      </div>
      <nav>
        <ul className="nav flex-column">
          <li className="nav-item mb-4">
            <button
              onClick={() => handleNavigation("dashboard")}
              className="d-flex align-items-center w-100 px-3 py-2 rounded border-0"
              style={{
                background:
                  activeSection === "dashboard" ? "#f3e8e8" : "transparent",
                color: "rgba(0, 0, 0, 1)",
                fontWeight: activeSection === "dashboard" ? 600 : 400,
                textDecoration: "none",
                cursor: "pointer",
                ...(activeSection === "dashboard"
                  ? styles.bold
                  : styles.subheading),
              }}
            >
              <Image
                src="/images/dashboard.svg"
                alt="Dashboard"
                width={20}
                height={20}
                className="me-3"
              />
              Dashboard
            </button>
          </li>
          <li className="nav-item mb-4">
            <button
              data-tour="tour-doctor-list-nav"
              onClick={() => handleNavigation("categories")}
              className="d-flex align-items-center w-100 px-3 py-2 rounded border-0"
              style={{
                background:
                  activeSection === "categories" ? "#f3e8e8" : "transparent",
                color: "rgba(0, 0, 0, 1)",
                fontWeight: activeSection === "categories" ? 600 : 400,
                textDecoration: "none",
                cursor: "pointer",
                ...(activeSection === "categories"
                  ? styles.bold
                  : styles.subheading),
              }}
            >
              <Image
                src="/images/categories.svg"
                alt="Categories"
                width={20}
                height={20}
                className="me-3"
              />
              Doctor List
            </button>
          </li>
          <li className="nav-item mb-4">
            <button
              onClick={() => handleNavigation("appointments")}
              className="d-flex align-items-center w-100 px-3 py-2 rounded border-0"
              style={{
                background:
                  activeSection === "appointments" ? "#f3e8e8" : "transparent",
                color: "rgba(0, 0, 0, 1)",
                fontWeight: activeSection === "appointments" ? 600 : 400,
                textDecoration: "none",
                cursor: "pointer",
                ...(activeSection === "appointments"
                  ? styles.bold
                  : styles.subheading),
              }}
            >
              <Image
                src="/images/appointment.svg"
                alt="Appointments"
                width={20}
                height={20}
                className="me-3"
              />
              Appointments
            </button>
          </li>
          <li className="nav-item mb-4">
            <button
              onClick={() => handleNavigation("patient-meetings")}
              className="d-flex align-items-center w-100 px-3 py-2 rounded border-0"
              style={{
                background:
                  activeSection === "patient-meetings"
                    ? "#f3e8e8"
                    : "transparent",
                color: "rgba(0, 0, 0, 1)",
                fontWeight: activeSection === "patient-meetings" ? 600 : 400,
                textDecoration: "none",
                cursor: "pointer",
                ...(activeSection === "patient-meetings"
                  ? styles.bold
                  : styles.subheading),
              }}
            >
              <Image
                src="/images/meetings.svg"
                alt="Meetings"
                width={20}
                height={20}
                className="me-3"
              />
              Meetings
            </button>
          </li>
          <li className="nav-item mb-4">
            <button
              onClick={() => handleNavigation("medical-record")}
              className="d-flex align-items-center w-100 px-3 py-2 rounded border-0"
              style={{
                background:
                  activeSection === "medical-record"
                    ? "#f3e8e8"
                    : "transparent",
                color: "rgba(0, 0, 0, 1)",
                fontWeight: activeSection === "medical-record" ? 600 : 400,
                textDecoration: "none",
                cursor: "pointer",
                ...(activeSection === "medical-record"
                  ? styles.bold
                  : styles.subheading),
              }}
            >
              <Image
                src="/images/products.svg"
                alt="Medical record"
                width={20}
                height={20}
                className="me-3"
              />
              Medical record
            </button>
          </li>
          <li className="nav-item mb-4">
            <button
              onClick={() => handleNavigation("doctor-prescriptions")}
              className="d-flex align-items-center w-100 px-3 py-2 rounded border-0"
              style={{
                background:
                  activeSection === "doctor-prescriptions"
                    ? "#f3e8e8"
                    : "transparent",
                color: "rgba(0, 0, 0, 1)",
                fontWeight: activeSection === "doctor-prescriptions" ? 600 : 400,
                textDecoration: "none",
                cursor: "pointer",
                ...(activeSection === "doctor-prescriptions"
                  ? styles.bold
                  : styles.subheading),
              }}
            >
              <Image
                src="/images/prescription-icon.svg"
                alt="Doctor Prescriptions"
                width={20}
                height={20}
                className="me-3"
              />
              Doctor Prescriptions
            </button>
          </li>
          <li className="nav-item mb-4">
            <button
              onClick={() => handleNavigation("notification")}
              className="d-flex align-items-center w-100 px-3 py-2 rounded border-0"
              style={{
                background:
                  activeSection === "notification" ? "#f3e8e8" : "transparent",
                color: "rgba(0, 0, 0, 1)",
                fontWeight: activeSection === "notification" ? 600 : 400,
                textDecoration: "none",
                cursor: "pointer",
                ...(activeSection === "notification"
                  ? styles.bold
                  : styles.subheading),
              }}
            >
              <Image
                src="/images/notifications.svg"
                alt="Notification"
                width={20}
                height={20}
                className="me-3"
              />
              Notification
            </button>
          </li>
          <li className="nav-item mb-4">
            <button
              onClick={() => handleNavigation("pharmacy")}
              className="d-flex align-items-center w-100 px-3 py-2 rounded border-0"
              style={{
                background:
                  activeSection === "pharmacy" ? "#f3e8e8" : "transparent",
                color: "rgba(0, 0, 0, 1)",
                fontWeight: activeSection === "pharmacy" ? 600 : 400,
                textDecoration: "none",
                cursor: "pointer",
                ...(activeSection === "pharmacy"
                  ? styles.bold
                  : styles.subheading),
              }}
            >
              <Image
                src="/images/product.svg"
                alt="Pharmacy"
                width={20}
                height={20}
                className="me-3"
              />
              Pharmacy
            </button>
          </li>
          <li className="nav-item mb-4">
            <button
              onClick={() => handleNavigation("medication-reminder")}
              className="d-flex align-items-center w-100 px-3 py-2 rounded border-0"
              style={{
                background:
                  activeSection === "medication-reminder"
                    ? "#f3e8e8"
                    : "transparent",
                color: "rgba(0, 0, 0, 1)",
                fontWeight: activeSection === "medication-reminder" ? 600 : 400,
                textDecoration: "none",
                cursor: "pointer",
                ...(activeSection === "medication-reminder"
                  ? styles.bold
                  : styles.subheading),
              }}
            >
              <Image
                src="/images/medicationreminder1.svg"
                alt="Medication Reminder"
                width={20}
                height={20}
                className="me-3"
              />
              Medication Reminders
            </button>
          </li>

          <li className="nav-item mb-4">
            <button
              onClick={() => handleNavigation("consultation-requests")}
              className="d-flex align-items-center w-100 px-3 py-2 rounded border-0"
              style={{
                background:
                  activeSection === "consultation-requests"
                    ? "#f3e8e8"
                    : "transparent",
                color: "rgba(0, 0, 0, 1)",
                fontWeight:
                  activeSection === "consultation-requests" ? 600 : 400,
                textDecoration: "none",
                cursor: "pointer",
                ...(activeSection === "consultation-requests"
                  ? styles.bold
                  : styles.subheading),
                position: "relative",
              }}
            >
              <div
                style={{
                  position: "relative",
                  display: "flex",
                  alignItems: "center",
                }}
              >
                <Image
                  src="/images/appointment.svg"
                  alt="VIP Consultations"
                  width={20}
                  height={20}
                  className="me-3"
                />
                {/* VIP Star Badge */}
                <span
                  style={{
                    position: "absolute",
                    top: "-2px",
                    left: "14px",
                    backgroundColor: "#FFD700",
                    color: "#000",
                    fontSize: "8px",
                    fontWeight: "bold",
                    padding: "1px 3px",
                    borderRadius: "50%",
                    minWidth: "12px",
                    height: "12px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    boxShadow: "0 1px 3px rgba(255, 215, 0, 0.5)",
                  }}
                >
                  ⭐
                </span>
              </div>
              VIP Consultations
            </button>
          </li>

          <li className="nav-item">
            <button
              onClick={() => handleNavigation("settings")}
              className="d-flex align-items-center w-100 px-3 py-2 rounded border-0"
              style={{
                background:
                  activeSection === "settings" ? "#f3e8e8" : "transparent",
                color: "rgba(0, 0, 0, 1)",
                fontWeight: activeSection === "settings" ? 600 : 400,
                textDecoration: "none",
                cursor: "pointer",
                ...(activeSection === "settings"
                  ? styles.bold
                  : styles.subheading),
              }}
            >
              <Image
                src="/images/setting.svg"
                alt="Settings"
                width={20}
                height={20}
                className="me-3"
              />
              Settings
            </button>
          </li>
        </ul>
      </nav>
    </aside>
  );
};

export default Sidebar;