
"use client";
import { useEffect, useRef, useState } from 'react';

export const useBeforeUnload = (shouldPrevent = true, message = "Are you sure you want to leave? You'll need to log in again to access your account.") => {
  const shouldPreventRef = useRef(shouldPrevent);
  const [showNavigationModal, setShowNavigationModal] = useState(false);
  const [pendingNavigation, setPendingNavigation] = useState(null);
  
  useEffect(() => {
    shouldPreventRef.current = shouldPrevent;
  }, [shouldPrevent]);

  useEffect(() => {
    const handleBeforeUnload = (e) => {
      if (shouldPreventRef.current) {
        e.preventDefault();
        e.returnValue = message;
        return message;
      }
    };

    const handlePopState = (e) => {
      if (shouldPreventRef.current) {
        // Always show modal when browser back button is pressed
        // Push state back to prevent actual navigation
        window.history.pushState(null, null, window.location.pathname);
        setShowNavigationModal(true);
        setPendingNavigation('back');
      }
    };

    // Add initial history state to handle back button - do this after a short delay
    // to ensure the page is fully loaded
    setTimeout(() => {
      window.history.pushState(null, null, window.location.pathname);
    }, 100);
    
    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('popstate', handlePopState);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('popstate', handlePopState);
    };
  }, [message]);

  const handleNavigationConfirm = () => {
    // Clear all auth data when user confirms leaving
    localStorage.removeItem("userData");
    localStorage.removeItem("firebaseUser");
    localStorage.removeItem("medcrossing_notifications");
    localStorage.removeItem("consultationRequest");
    
    // Remove dashboard body class
    if (typeof document !== "undefined") {
      document.body.classList.remove("patient-dashboard-active");
    }
    
    // Redirect to login
    window.location.href = "/login";
  };

  const handleNavigationCancel = () => {
    setShowNavigationModal(false);
    setPendingNavigation(null);
  };

  return {
    showNavigationModal,
    handleNavigationConfirm,
    handleNavigationCancel
  };
};
