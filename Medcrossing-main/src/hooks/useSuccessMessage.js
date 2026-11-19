
"use client";
import { useState, useCallback } from "react";

export const useSuccessMessage = () => {
  const [successMessage, setSuccessMessage] = useState({
    message: "",
    isVisible: false
  });

  const showSuccessMessage = useCallback((message) => {
    setSuccessMessage({
      message,
      isVisible: true
    });
  }, []);

  const hideSuccessMessage = useCallback(() => {
    setSuccessMessage(prev => ({
      ...prev,
      isVisible: false
    }));
  }, []);

  return {
    successMessage,
    showSuccessMessage,
    hideSuccessMessage
  };
};
