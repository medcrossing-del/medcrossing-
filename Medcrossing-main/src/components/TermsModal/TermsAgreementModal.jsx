"use client";
import React, { useState, useEffect } from "react";
import Link from "next/link";
import PolicyModal from "./PolicyModal";
import "./TermsModal.scss";

const TermsAgreementModal = ({ isOpen = false, onClose = () => {} }) => {
  const [showModal, setShowModal] = useState(isOpen);
  const [isAgreed, setIsAgreed] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [currentDate, setCurrentDate] = useState("");
  const [hasScrolledToBottom, setHasScrolledToBottom] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [policyModal, setPolicyModal] = useState({ isOpen: false, type: '', title: '' });

  useEffect(() => {
    // Set current date
    setCurrentDate(new Date().toLocaleDateString("en-US", {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    }));
  }, []);

  useEffect(() => {
    setShowModal(isOpen);
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }
    
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [isOpen]);

  const handleAgree = async () => {
    if (!isAgreed) return;
    
    setIsLoading(true);
    
    try {
      // Simulate a small delay for better UX
      await new Promise(resolve => setTimeout(resolve, 500));
      
      // Store agreement in localStorage
      localStorage.setItem("medcrossing_terms_agreed", "true");
      localStorage.setItem("medcrossing_terms_date", new Date().toISOString());
      
      // Hide modal with animation
      setTimeout(() => {
        setShowModal(false);
        document.body.style.overflow = "unset";
        onClose();
      }, 200);
      
    } catch (error) {
      console.error("Error saving terms agreement:", error);
      alert("There was an error saving your agreement. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleCheckboxChange = (e) => {
    setIsAgreed(e.target.checked);
  };

  const handleScroll = (e) => {
    const element = e.target;
    const threshold = 8; // px threshold
    const maxScroll = Math.max(1, element.scrollHeight - element.clientHeight);
    const progress = Math.min(100, Math.round((element.scrollTop / maxScroll) * 100));
    const isAtBottom = element.scrollHeight - element.scrollTop <= element.clientHeight + threshold;

    setScrollProgress(progress);
    // Consider read when 90%+ or at the bottom
    if (!hasScrolledToBottom && (progress >= 90 || isAtBottom)) {
      setHasScrolledToBottom(true);
    }
  };

  // Check if content needs scrolling after mount
  useEffect(() => {
    if (showModal) {
      const contentElement = document.querySelector('.terms-modal-content');
      if (contentElement) {
        const needsScrolling = contentElement.scrollHeight > contentElement.clientHeight;
        if (!needsScrolling) {
          // If no scrolling needed, show checkbox immediately
          setHasScrolledToBottom(true);
          setScrollProgress(100);
        } else {
          // Initialize progress on mount
          const maxScroll = Math.max(1, contentElement.scrollHeight - contentElement.clientHeight);
          const progress = Math.min(100, Math.round((contentElement.scrollTop / maxScroll) * 100));
          setScrollProgress(progress);
        }
      }
    }
  }, [showModal]);

  const handleKeyDown = (e) => {
    // Prevent closing modal with Escape key
    if (e.key === 'Escape') {
      e.preventDefault();
    }
  };

  const openPolicyModal = (type, title) => {
    setPolicyModal({ isOpen: true, type, title });
  };

  const closePolicyModal = () => {
    setPolicyModal({ isOpen: false, type: '', title: '' });
  };

  useEffect(() => {
    if (showModal) {
      document.addEventListener('keydown', handleKeyDown);
      return () => {
        document.removeEventListener('keydown', handleKeyDown);
      };
    }
  }, [showModal]);

  if (!showModal) {
    return null;
  }

  return (
    <div className="terms-modal-overlay" onClick={(e) => e.stopPropagation()}>
      <div className="terms-modal">
        <div className="terms-modal-header">
          <h2>Welcome to MedCrossing</h2>
          <p>Please read and accept our terms to continue</p>
          <div className="header-date">{currentDate}</div>
          <button className="close-button" onClick={() => { setShowModal(false); onClose(); }}>
            <span>&times;</span>
          </button>
        </div>
        {/* Reading progress bar */}
        <div className="read-progress" aria-hidden="true">
          <div className="read-progress__bar" style={{ width: `${scrollProgress}%` }} />
        </div>

        <div
          className="terms-modal-content"
          onScroll={handleScroll}
          data-read={hasScrolledToBottom ? '1' : '0'}
        >
          <div className="terms-summary">
            <h3>Terms & Conditions Summary</h3>
            <div className="terms-points">
              <div className="term-point">
                <div className="point-icon">🏥</div>
                <div className="point-text">
                  <strong>Medical Services:</strong> MedCrossing connects you with licensed healthcare providers. We do not provide medical advice directly.
                </div>
              </div>
              
              <div className="term-point">
                <div className="point-icon">🔒</div>
                <div className="point-text">
                  <strong>Privacy & Security:</strong> Your health information is protected according to HIPAA and other privacy laws.
                </div>
              </div>
              
              <div className="term-point">
                <div className="point-icon">💳</div>
                <div className="point-text">
                  <strong>Payment & Refunds:</strong> Secure payments with clear refund policies for medical consultations.
                </div>
              </div>
              
              <div className="term-point">
                <div className="point-icon">⚖️</div>
                <div className="point-text">
                  <strong>Professional Standards:</strong> All healthcare providers maintain valid licenses and follow medical ethics.
                </div>
              </div>
              
              <div className="term-point">
                <div className="point-icon">🚨</div>
                <div className="point-text">
                  <strong>Emergency Notice:</strong> This platform is not for medical emergencies. Call emergency services for urgent care.
                </div>
              </div>
            </div>
          </div>
          
          <div className="terms-links">
            <p>By using MedCrossing, you agree to our:</p>
            <div className="policy-links">
              <button 
                type="button"
                onClick={() => openPolicyModal('terms', 'Terms & Conditions')}
                className="policy-link"
              >
                📋 Terms & Conditions
              </button>
              <button 
                type="button"
                onClick={() => openPolicyModal('privacy', 'Privacy Policy')}
                className="policy-link"
              >
                🛡️ Privacy Policy
              </button>
              <button 
                type="button"
                onClick={() => openPolicyModal('refund', 'Refund Policy')}
                className="policy-link"
              >
                💰 Refund Policy
              </button>
            </div>
            <div className="policy-note">
              <small>📖 Click any link above to read the full document</small>
            </div>
          </div>
        </div>
        
        <div className="terms-modal-footer">
          {!hasScrolledToBottom && (
            <div className="scroll-instruction">
              <p>📖 Please scroll down to read all terms and conditions</p>
              <div className="scroll-indicator">↓</div>
            </div>
          )}
          
          {hasScrolledToBottom && (
            <>
              <div className="agreement-checkbox">
                <label className="checkbox-container">
                  <input
                    type="checkbox"
                    checked={isAgreed}
                    onChange={handleCheckboxChange}
                    className="checkbox-input"
                    disabled={isLoading}
                  />
                  <span className="checkmark"></span>
                  <span className="checkbox-text">
                    I have read and agree to the Terms & Conditions, Privacy Policy, and Refund Policy
                  </span>
                </label>
              </div>
              
              <div className="modal-actions">
                <button
                  onClick={handleAgree}
                  disabled={!isAgreed || isLoading}
                  className={`agree-button ${(!isAgreed || isLoading) ? 'disabled' : ''}`}
                >
                  {isLoading ? (
                    <>
                      <span className="loading-spinner"></span>
                      Processing...
                    </>
                  ) : isAgreed ? (
                    'Accept & Continue to MedCrossing'
                  ) : (
                    'Please Read and Accept Terms'
                  )}
                </button>
              </div>
              
              <div className="modal-notice">
                <p>
                  <strong>Important:</strong> You must accept these terms to use MedCrossing. 
                  Your agreement will be valid for one year from {currentDate}.
                </p>
              </div>
            </>
          )}
        </div>
      </div>
      
      <PolicyModal 
        isOpen={policyModal.isOpen}
        onClose={closePolicyModal}
        type={policyModal.type}
        title={policyModal.title}
      />
    </div>
  );
};

export default TermsAgreementModal;