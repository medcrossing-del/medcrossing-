
"use client";
import React, { createContext, useContext } from "react";
import { useGlobalLoading } from "../hooks/useGlobalLoading";
import GlobalLoading from "../components/GlobalLoading/GlobalLoading";

const GlobalLoadingContext = createContext();

export const GlobalLoadingProvider = ({ children }) => {
  const loadingState = useGlobalLoading();

  return (
    <GlobalLoadingContext.Provider value={loadingState}>
      {children}
      <GlobalLoading 
        isVisible={loadingState.isLoading}
        message={loadingState.loadingMessage}
      />
    </GlobalLoadingContext.Provider>
  );
};

export const useGlobalLoadingContext = () => {
  const context = useContext(GlobalLoadingContext);
  if (!context) {
    throw new Error("useGlobalLoadingContext must be used within a GlobalLoadingProvider");
  }
  return context;
};
