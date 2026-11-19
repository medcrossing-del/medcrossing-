"use client";
import React from "react";

const TermsAndConditions = () => {
  return (
    <div className="terms-container">
      <div className="container">
        <div className="terms-content">
          <h1>Terms and Conditions</h1>
          <p className="last-updated">Last updated: {new Date().toLocaleDateString()}</p>

          <section>
            <h2>1. Acceptance of Terms</h2>
            <p>
              By accessing and using MedCrossing platform, you accept and agree to be bound by the terms and provision of this agreement. If you do not agree to abide by the above, please do not use this service.
            </p>
          </section>

          <section>
            <h2>2. Medical Disclaimer</h2>
            <p>
              MedCrossing is a platform that connects patients with healthcare providers. We do not provide medical advice, diagnosis, or treatment. All medical consultations and treatments are provided by licensed healthcare professionals. The platform serves as an intermediary to facilitate appointments and consultations.
            </p>
            <ul>
              <li>All medical advice provided is by licensed healthcare professionals</li>
              <li>MedCrossing does not practice medicine or provide medical services</li>
              <li>Emergency medical situations should be directed to local emergency services</li>
              <li>Users are responsible for verifying healthcare provider credentials</li>
            </ul>
          </section>

          <section>
            <h2>3. User Responsibilities</h2>
            <p>As a user of MedCrossing, you agree to:</p>
            <ul>
              <li>Provide accurate and truthful information about your health condition</li>
              <li>Maintain the confidentiality of your account credentials</li>
              <li>Use the platform only for legitimate medical consultation purposes</li>
              <li>Respect healthcare providers' time and professional expertise</li>
              <li>Pay for services as agreed upon with healthcare providers</li>
              <li>Not misuse the platform for illegal or harmful activities</li>
            </ul>
          </section>

          <section>
            <h2>4. Healthcare Provider Responsibilities</h2>
            <p>Healthcare providers using our platform agree to:</p>
            <ul>
              <li>Maintain valid medical licenses and certifications</li>
              <li>Provide professional medical services within their scope of practice</li>
              <li>Maintain patient confidentiality and privacy</li>
              <li>Follow applicable medical ethics and standards</li>
              <li>Be available during scheduled appointment times</li>
              <li>Provide accurate information about their qualifications and experience</li>
            </ul>
          </section>

          <section>
            <h2>5. Appointment and Consultation Terms</h2>
            <ul>
              <li><strong>Booking:</strong> Appointments must be booked through our platform</li>
              <li><strong>Cancellation:</strong> Cancellations must be made at least 24 hours in advance</li>
              <li><strong>No-shows:</strong> Failure to attend scheduled appointments may result in charges</li>
              <li><strong>Technical Issues:</strong> We are not responsible for technical difficulties during consultations</li>
              <li><strong>Recording:</strong> Consultations may not be recorded without explicit consent from both parties</li>
            </ul>
          </section>

          <section>
            <h2>6. Payment Terms</h2>
            <ul>
              <li>Payment is required at the time of booking or as agreed with the healthcare provider</li>
              <li>All fees are clearly displayed before confirmation</li>
              <li>Refunds are subject to our refund policy</li>
              <li>Additional charges may apply for specialized services</li>
              <li>Payment processing is handled securely through our platform</li>
            </ul>
          </section>

          <section>
            <h2>7. Privacy and Data Protection</h2>
            <p>
              We are committed to protecting your privacy and medical information. Your personal health information is handled in accordance with applicable healthcare privacy laws and our Privacy Policy. We implement appropriate security measures to protect your data.
            </p>
          </section>

          <section>
            <h2>8. Platform Availability</h2>
            <p>
              While we strive to maintain continuous service availability, we do not guarantee uninterrupted access to our platform. Scheduled maintenance and unexpected technical issues may cause temporary service interruptions.
            </p>
          </section>

          <section>
            <h2>9. Limitation of Liability</h2>
            <p>
              MedCrossing acts as an intermediary platform and is not liable for:
            </p>
            <ul>
              <li>Medical outcomes or treatment results</li>
              <li>Actions or omissions of healthcare providers</li>
              <li>Technical issues affecting consultations</li>
              <li>Misdiagnosis or delayed diagnosis</li>
              <li>Emergency situations requiring immediate medical attention</li>
            </ul>
          </section>

          <section>
            <h2>10. Intellectual Property</h2>
            <p>
              All content, trademarks, and intellectual property on the MedCrossing platform are owned by us or our licensors. Users may not reproduce, distribute, or create derivative works without explicit permission.
            </p>
          </section>

          <section>
            <h2>11. Termination</h2>
            <p>
              We reserve the right to terminate or suspend user accounts for violations of these terms, illegal activities, or misuse of the platform. Users may also terminate their accounts at any time through their account settings.
            </p>
          </section>

          <section>
            <h2>12. Governing Law</h2>
            <p>
              These terms are governed by the laws of the jurisdiction where MedCrossing operates. Any disputes shall be resolved through appropriate legal channels in the applicable jurisdiction.
            </p>
          </section>

          <section>
            <h2>13. Changes to Terms</h2>
            <p>
              We reserve the right to modify these terms at any time. Users will be notified of significant changes, and continued use of the platform constitutes acceptance of the modified terms.
            </p>
          </section>

          <section>
            <h2>14. Contact Information</h2>
            <p>
              For questions about these Terms and Conditions, please contact us at:
            </p>
            <ul>
              <li>Email: legal@medcrossing.com</li>
              <li>Phone: +1 (555) 123-4567</li>
              <li>Address: [Your Company Address]</li>
            </ul>
          </section>

          <div className="agreement-section">
            <p><strong>By using MedCrossing, you acknowledge that you have read, understood, and agree to be bound by these Terms and Conditions.</strong></p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TermsAndConditions;