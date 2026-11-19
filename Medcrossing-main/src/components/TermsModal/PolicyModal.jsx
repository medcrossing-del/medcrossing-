"use client";
import React from "react";
import "./PolicyModal.scss";

const PolicyModal = ({ isOpen, onClose, type, title }) => {
  if (!isOpen) return null;

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      onClose();
    }
  };

  React.useEffect(() => {
    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = "hidden";
      return () => {
        document.removeEventListener('keydown', handleKeyDown);
        document.body.style.overflow = "unset";
      };
    }
  }, [isOpen]);

  const getContent = () => {
    switch (type) {
      case 'terms':
        return (
          <div className="policy-content">
            <h3>Terms & Conditions</h3>
            <div className="policy-section">
              <h4>1. Acceptance of Terms</h4>
              <p>By accessing and using MedCrossing, you accept and agree to be bound by the terms and provision of this agreement.</p>
            </div>
            
            <div className="policy-section">
              <h4>2. Medical Services</h4>
              <p>MedCrossing is a platform that connects patients with licensed healthcare providers. We do not provide medical advice, diagnosis, or treatment directly. All medical consultations are provided by licensed healthcare professionals.</p>
            </div>
            
            <div className="policy-section">
              <h4>3. User Responsibilities</h4>
              <ul>
                <li>Provide accurate and complete information</li>
                <li>Maintain the confidentiality of your account</li>
                <li>Use the platform only for lawful purposes</li>
                <li>Follow healthcare provider instructions</li>
              </ul>
            </div>
            
            <div className="policy-section">
              <h4>4. Emergency Situations</h4>
              <p className="emergency-notice">
                <strong>IMPORTANT:</strong> MedCrossing is not intended for emergency medical situations. 
                In case of a medical emergency, immediately call your local emergency services (911, 999, etc.) 
                or visit the nearest emergency room.
              </p>
            </div>
            
            <div className="policy-section">
              <h4>5. Professional Standards</h4>
              <p>All healthcare providers on our platform maintain valid medical licenses and follow established medical ethics and standards of care.</p>
            </div>
            
            <div className="policy-section">
              <h4>6. Platform Availability</h4>
              <p>While we strive to maintain continuous service, MedCrossing may experience downtime for maintenance, updates, or due to technical issues.</p>
            </div>
            
            <div className="policy-section">
              <h4>7. Limitation of Liability</h4>
              <p>MedCrossing acts as a facilitator between patients and healthcare providers. We are not liable for the medical advice, treatment, or outcomes provided by healthcare professionals.</p>
            </div>
            
            <div className="policy-section">
              <h4>8. Modification of Terms</h4>
              <p>We reserve the right to modify these terms at any time. Users will be notified of significant changes and may be required to accept updated terms.</p>
            </div>
          </div>
        );
        
      case 'privacy':
        return (
          <div className="policy-content">
            <h3>Privacy Policy</h3>
            <div className="policy-section">
              <h4>1. Information We Collect</h4>
              <ul>
                <li>Personal identification information (name, email, phone number)</li>
                <li>Medical history and health information</li>
                <li>Payment and billing information</li>
                <li>Usage data and platform interactions</li>
              </ul>
            </div>
            
            <div className="policy-section">
              <h4>2. How We Use Your Information</h4>
              <p>Your information is used to:</p>
              <ul>
                <li>Facilitate medical consultations</li>
                <li>Process payments and billing</li>
                <li>Improve our services</li>
                <li>Communicate important updates</li>
                <li>Ensure platform security</li>
              </ul>
            </div>
            
            <div className="policy-section">
              <h4>3. HIPAA Compliance</h4>
              <p>MedCrossing is committed to protecting your health information in accordance with HIPAA (Health Insurance Portability and Accountability Act) and other applicable privacy laws.</p>
            </div>
            
            <div className="policy-section">
              <h4>4. Data Sharing</h4>
              <p>We do not sell your personal information. We may share your information with:</p>
              <ul>
                <li>Healthcare providers for consultation purposes</li>
                <li>Payment processors for transaction handling</li>
                <li>Legal authorities when required by law</li>
                <li>Service providers who assist in platform operations</li>
              </ul>
            </div>
            
            <div className="policy-section">
              <h4>5. Data Security</h4>
              <p>We implement industry-standard security measures including encryption, secure servers, and regular security audits to protect your information.</p>
            </div>
            
            <div className="policy-section">
              <h4>6. Your Rights</h4>
              <p>You have the right to:</p>
              <ul>
                <li>Access your personal information</li>
                <li>Request corrections to your data</li>
                <li>Request deletion of your account</li>
                <li>Opt-out of non-essential communications</li>
              </ul>
            </div>
            
            <div className="policy-section">
              <h4>7. Cookies and Tracking</h4>
              <p>We use cookies and similar technologies to enhance your experience, analyze usage patterns, and improve our services.</p>
            </div>
          </div>
        );
        
      case 'refund':
        return (
          <div className="policy-content">
            <h3>Refund Policy</h3>
            <div className="policy-section">
              <h4>1. Consultation Refunds</h4>
              <p>Refunds for medical consultations are evaluated on a case-by-case basis and may be granted in the following situations:</p>
              <ul>
                <li>Technical issues preventing the consultation</li>
                <li>Provider cancellation with less than 24 hours notice</li>
                <li>Significant platform downtime affecting your appointment</li>
              </ul>
            </div>
            
            <div className="policy-section">
              <h4>2. Subscription Services</h4>
              <p>For subscription-based services:</p>
              <ul>
                <li>Full refund available within 7 days of initial subscription</li>
                <li>Pro-rated refunds for cancelled subscriptions</li>
                <li>No refund for partially used subscription periods after 7 days</li>
              </ul>
            </div>
            
            <div className="policy-section">
              <h4>3. Refund Process</h4>
              <p>To request a refund:</p>
              <ol>
                <li>Contact our support team within 30 days of the transaction</li>
                <li>Provide your transaction ID and reason for refund request</li>
                <li>Allow 5-10 business days for review and processing</li>
                <li>Approved refunds will be credited to your original payment method</li>
              </ol>
            </div>
            
            <div className="policy-section">
              <h4>4. Non-Refundable Items</h4>
              <p>The following are generally non-refundable:</p>
              <ul>
                <li>Completed consultations</li>
                <li>Prescription fees (separate from consultation)</li>
                <li>Third-party service charges</li>
                <li>Administrative or processing fees</li>
              </ul>
            </div>
            
            <div className="policy-section">
              <h4>5. Chargeback Policy</h4>
              <p>If you initiate a chargeback instead of contacting us directly, your account may be suspended pending resolution of the dispute.</p>
            </div>
            
            <div className="policy-section">
              <h4>6. Contact Information</h4>
              <p>For refund requests or questions, contact our support team at:</p>
              <ul>
                <li>Email: support@medcrossing.com</li>
                <li>Phone: 1-800-MEDCROSS</li>
                <li>Hours: Monday-Friday, 9 AM - 6 PM EST</li>
              </ul>
            </div>
          </div>
        );
        
      default:
        return <div>Content not found</div>;
    }
  };

  return (
    <div className="policy-modal-overlay" onClick={onClose}>
      <div className="policy-modal" onClick={(e) => e.stopPropagation()}>
        <div className="policy-modal-header">
          <h2>{title}</h2>
          <button className="close-button" onClick={onClose}>
            <span>&times;</span>
          </button>
        </div>
        
        <div className="policy-modal-content">
          {getContent()}
        </div>
        
        <div className="policy-modal-footer">
          <button className="close-btn" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default PolicyModal;