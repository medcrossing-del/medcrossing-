"use client";
import React from "react";

const TermsTestControls = () => {
  const resetTermsAgreement = () => {
    localStorage.removeItem("medcrossing_terms_agreed");
    localStorage.removeItem("medcrossing_terms_date");
    alert("Terms agreement reset! Please refresh the page to see the modal again.");
  };

  const checkAgreementStatus = () => {
    const hasAgreed = localStorage.getItem("medcrossing_terms_agreed");
    const agreementDate = localStorage.getItem("medcrossing_terms_date");
    
    if (hasAgreed && agreementDate) {
      alert(`Terms agreed on: ${new Date(agreementDate).toLocaleString()}`);
    } else {
      alert("No terms agreement found.");
    }
  };

  // Only show in development mode
  if (process.env.NODE_ENV !== 'development') {
    return null;
  }

  return (
    <div style={{
      position: 'fixed',
      bottom: '20px',
      right: '20px',
      background: '#fff',
      border: '2px solid #8C181B',
      borderRadius: '8px',
      padding: '10px',
      boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
      zIndex: 10000,
      fontSize: '12px'
    }}>
      <div style={{ marginBottom: '8px', fontWeight: 'bold', color: '#8C181B' }}>
        Terms Modal Test Controls
      </div>
      <button
        onClick={resetTermsAgreement}
        style={{
          background: '#8C181B',
          color: 'white',
          border: 'none',
          padding: '5px 10px',
          borderRadius: '4px',
          cursor: 'pointer',
          marginRight: '5px',
          fontSize: '11px'
        }}
      >
        Reset Agreement
      </button>
      <button
        onClick={checkAgreementStatus}
        style={{
          background: '#666',
          color: 'white',
          border: 'none',
          padding: '5px 10px',
          borderRadius: '4px',
          cursor: 'pointer',
          fontSize: '11px'
        }}
      >
        Check Status
      </button>
    </div>
  );
};

export default TermsTestControls;