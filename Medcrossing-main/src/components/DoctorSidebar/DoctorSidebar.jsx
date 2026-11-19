import React from "react";
import Image from "next/image";

const DoctorSidebar = ({
  activeSection,
  setActiveSection,
  isMobile = false,
}) => {
  const handleNavigation = (section) => {
    setActiveSection(section);
  };

  const styles = {
    sidebar: {
      width: isMobile ? "100%" : "293px",
      backgroundColor: "#ffffff",
      padding: "20px",
      borderRadius: "8px",
      boxShadow: isMobile ? "none" : "2px 0 5px rgba(0,0,0,0.1)",
      height: "100%",
      overflowY: isMobile ? "auto" : "visible",
    },
    logo: {
      display: "flex",
      alignItems: "center",
      marginBottom: "30px",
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

  return (
    <aside style={styles.sidebar}>
      <div style={styles.logo}>
        <Image
          src="/images/navlogo1.svg"
          alt="Medcrossing Logo"
          width={150}
          height={40}
          className="nav-logo-img"
        />
      </div>
      <nav>
        <ul className="nav flex-column">
          <li className="nav-item mb-4">
            <button
              onClick={() => handleNavigation("dashboard")}
              className="d-flex align-items-center w-100 px-3 py-2"
              style={{
                background:
                  activeSection === "dashboard" ? "#f3e8e8" : "transparent",
                color: "rgba(0, 0, 0, 1)",
                fontWeight: activeSection === "dashboard" ? 600 : 400,
                textDecoration: "none",
                cursor: "pointer",
                border: "1px solid rgba(139, 139, 139, 1)",
                borderRadius: "9px",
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
              onClick={() => handleNavigation("appointments")}
              className="d-flex align-items-center w-100 px-3 py-2"
              style={{
                background:
                  activeSection === "appointments" ? "#f3e8e8" : "transparent",
                color: "rgba(0, 0, 0, 1)",
                fontWeight: activeSection === "appointments" ? 600 : 400,
                textDecoration: "none",
                cursor: "pointer",
                border: "1px solid rgba(139, 139, 139, 1)",
                borderRadius: "9px",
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
              onClick={() => handleNavigation("meetings")}
              className="d-flex align-items-center w-100 px-3 py-2"
              style={{
                background:
                  activeSection === "meetings" ? "#f3e8e8" : "transparent",
                color: "rgba(0, 0, 0, 1)",
                fontWeight: activeSection === "meetings" ? 600 : 400,
                textDecoration: "none",
                cursor: "pointer",
                border: "1px solid rgba(139, 139, 139, 1)",
                borderRadius: "9px",
                ...(activeSection === "meetings"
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
              onClick={() => handleNavigation("patients")}
              className="d-flex align-items-center w-100 px-3 py-2"
              style={{
                background:
                  activeSection === "patients" ? "#f3e8e8" : "transparent",
                color: "rgba(0, 0, 0, 1)",
                fontWeight: activeSection === "patients" ? 600 : 400,
                textDecoration: "none",
                cursor: "pointer",
                border: "1px solid rgba(139, 139, 139, 1)",
                borderRadius: "9px",
                ...(activeSection === "patients"
                  ? styles.bold
                  : styles.subheading),
              }}
            >
              <Image
                src="/images/patients.svg"
                alt="Patients"
                width={20}
                height={20}
                className="me-3"
              />
              Patients
            </button>
          </li>
          <li className="nav-item mb-4">
            <button
              onClick={() => handleNavigation("availability")}
              className="d-flex align-items-center w-100 px-3 py-2"
              style={{
                background:
                  activeSection === "availability" ? "#f3e8e8" : "transparent",
                color: "rgba(0, 0, 0, 1)",
                fontWeight: activeSection === "availability" ? 600 : 400,
                textDecoration: "none",
                cursor: "pointer",
                border: "1px solid rgba(139, 139, 139, 1)",
                borderRadius: "9px",
                ...(activeSection === "availability"
                  ? styles.bold
                  : styles.subheading),
              }}
            >
              <Image
                src="/images/docavailability.svg"
                alt="My Availability"
                width={20}
                height={20}
                className="me-3"
              />
              My Availability
            </button>
          </li>
          <li className="nav-item mb-4">
            <button
              onClick={() => handleNavigation("emr")}
              className="d-flex align-items-center w-100 px-3 py-2"
              style={{
                background: activeSection === "emr" ? "#f3e8e8" : "transparent",
                color: "rgba(0, 0, 0, 1)",
                fontWeight: activeSection === "emr" ? 600 : 400,
                textDecoration: "none",
                cursor: "pointer",
                border: "1px solid rgba(139, 139, 139, 1)",
                borderRadius: "9px",
                ...(activeSection === "emr" ? styles.bold : styles.subheading),
              }}
            >
              <Image
                src="/images/emr.svg"
                alt="Health Record"
                width={20}
                height={20}
                className="me-3"
              />
              Health Record
            </button>
          </li>
          <li className="nav-item mb-4">
            <button
              onClick={() => handleNavigation("notes")}
              className="d-flex align-items-center w-100 px-3 py-2"
              style={{
                background:
                  activeSection === "notes" ? "#f3e8e8" : "transparent",
                color: "rgba(0, 0, 0, 1)",
                fontWeight: activeSection === "notes" ? 600 : 400,
                textDecoration: "none",
                cursor: "pointer",
                border: "1px solid rgba(139, 139, 139, 1)",
                borderRadius: "9px",
                ...(activeSection === "notes"
                  ? styles.bold
                  : styles.subheading),
              }}
            >
              <Image
                src="/images/trackorder.svg"
                alt="Notes"
                width={20}
                height={20}
                className="me-3"
              />
              Notes
            </button>
          </li>
          <li className="nav-item mb-4">
            <button
              onClick={() => handleNavigation("notifications")}
              className="d-flex align-items-center w-100 px-3 py-2"
              style={{
                background:
                  activeSection === "notifications" ? "#f3e8e8" : "transparent",
                color: "rgba(0, 0, 0, 1)",
                fontWeight: activeSection === "notifications" ? 600 : 400,
                textDecoration: "none",
                cursor: "pointer",
                border: "1px solid rgba(139, 139, 139, 1)",
                borderRadius: "9px",
                ...(activeSection === "notifications"
                  ? styles.bold
                  : styles.subheading),
              }}
            >
              <Image
                src="/images/notifications.svg"
                alt="Notifications"
                width={20}
                height={20}
                className="me-3"
              />
              Notifications
            </button>
          </li>
          <li className="nav-item mb-4">
            <button
              onClick={() => handleNavigation("calendar")}
              className="d-flex align-items-center w-100 px-3 py-2"
              style={{
                background:
                  activeSection === "calendar" ? "#f3e8e8" : "transparent",
                color: "rgba(0, 0, 0, 1)",
                fontWeight: activeSection === "calendar" ? 600 : 400,
                textDecoration: "none",
                cursor: "pointer",
                border: "1px solid rgba(139, 139, 139, 1)",
                borderRadius: "9px",
                ...(activeSection === "calendar"
                  ? styles.bold
                  : styles.subheading),
              }}
            >
              <Image
                src="/images/calendar.svg"
                alt="Google Calendar"
                width={20}
                height={20}
                className="me-3"
              />
              Google Calendar
            </button>
          </li>
          <li className="nav-item mb-4">
            <button
              onClick={() => handleNavigation("settings")}
              className="d-flex align-items-center w-100 px-3 py-2"
              style={{
                background:
                  activeSection === "settings" ? "#f3e8e8" : "transparent",
                color: "rgba(0, 0, 0, 1)",
                fontWeight: activeSection === "settings" ? 600 : 400,
                textDecoration: "none",
                cursor: "pointer",
                border: "1px solid rgba(139, 139, 139, 1)",
                borderRadius: "9px",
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

export default DoctorSidebar;
