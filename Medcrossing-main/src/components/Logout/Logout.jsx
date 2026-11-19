
import React, { useState } from "react";
import { signOutUser } from "../../lib/auth";
import SuccessMessage from "../SuccessMessage/SuccessMessage";
import LogoutModal from "../LogoutModal/LogoutModal";
import { useSuccessMessage } from "../../hooks/useSuccessMessage";

import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faSignOutAlt } from '@fortawesome/free-solid-svg-icons';

const Logout = ({ className = "", style = {} }) => {
  const { showSuccessMessage } = useSuccessMessage();
  const [showModal, setShowModal] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleLogoutClick = () => {
    setShowModal(true);
  };

  const handleConfirmLogout = async () => {
    setIsLoading(true);
    
    try {
      await signOutUser();
      // Clear localStorage
      localStorage.removeItem("userData");
      localStorage.removeItem("firebaseUser");
      // Remove body class to show navbar again
      if (typeof document !== 'undefined') {
        document.body.classList.remove('patient-dashboard-active');
      }
      // Trigger storage event for layout update
      window.dispatchEvent(new Event('storage'));
      // Show success message
      showSuccessMessage("Logged out successfully!");
      // Redirect to login page
      window.location.href = "/login";
    } catch (error) {
      console.error("Logout error:", error);
      alert("Error during logout. Please try again.");
      setIsLoading(false);
    }
  };

  const handleCloseModal = () => {
    if (!isLoading) {
      setShowModal(false);
    }
  };

  return (
    <>
      <button
        className={`btn text-danger ${className}`}
        onClick={handleLogoutClick}
        style={{
          transition: "all 0.3s ease",
          borderRadius: "8px",
          border: "none",
          background: "transparent",
          ...style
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
          className="me-2" 
          style={{ fontSize: "16px" }}
        />
        Logout
      </button>

      <LogoutModal
        isOpen={showModal}
        onClose={handleCloseModal}
        onConfirm={handleConfirmLogout}
        isLoading={isLoading}
      />
    </>
  );
};

export default Logout;
