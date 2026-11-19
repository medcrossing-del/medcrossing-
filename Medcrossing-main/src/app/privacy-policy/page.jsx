"use client";
import React from "react";

const PrivacyPolicy = () => {
  return (
    <div className="privacy-container">
      <div className="container">
        <div className="privacy-content">
          <h1>Privacy Policy</h1>
          <p className="last-updated">Last updated: {new Date().toLocaleDateString()}</p>

          <section>
            <h2>1. Introduction</h2>
            <p>
              At MedCrossing, we are committed to protecting your privacy and ensuring the security of your personal health information. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our healthcare platform.
            </p>
            <p>
              We comply with applicable healthcare privacy laws, including HIPAA (Health Insurance Portability and Accountability Act) where applicable, and other relevant data protection regulations.
            </p>
          </section>

          <section>
            <h2>2. Information We Collect</h2>
            
            <h3>2.1 Personal Information</h3>
            <ul>
              <li>Name, date of birth, gender</li>
              <li>Contact information (email, phone number, address)</li>
              <li>Emergency contact information</li>
              <li>Government-issued ID information for verification</li>
              <li>Insurance information</li>
              <li>Payment and billing information</li>
            </ul>

            <h3>2.2 Health Information</h3>
            <ul>
              <li>Medical history and current health conditions</li>
              <li>Symptoms and health concerns</li>
              <li>Medications and allergies</li>
              <li>Consultation notes and treatment plans</li>
              <li>Lab results and medical reports</li>
              <li>Mental health information</li>
            </ul>

            <h3>2.3 Technical Information</h3>
            <ul>
              <li>IP address and device information</li>
              <li>Browser type and version</li>
              <li>Usage patterns and platform interaction data</li>
              <li>Cookies and similar technologies</li>
              <li>Log files and analytics data</li>
            </ul>

            <h3>2.4 Communication Data</h3>
            <ul>
              <li>Messages between patients and healthcare providers</li>
              <li>Customer support communications</li>
              <li>Appointment scheduling communications</li>
              <li>Consultation recordings (with explicit consent)</li>
            </ul>
          </section>

          <section>
            <h2>3. How We Use Your Information</h2>
            
            <h3>3.1 Healthcare Services</h3>
            <ul>
              <li>Facilitating medical consultations and appointments</li>
              <li>Enabling healthcare providers to deliver appropriate care</li>
              <li>Managing your health records and medical history</li>
              <li>Coordinating care between multiple healthcare providers</li>
              <li>Sending appointment reminders and health notifications</li>
            </ul>

            <h3>3.2 Platform Operations</h3>
            <ul>
              <li>Creating and managing user accounts</li>
              <li>Processing payments and billing</li>
              <li>Providing customer support</li>
              <li>Improving our services and user experience</li>
              <li>Ensuring platform security and preventing fraud</li>
            </ul>

            <h3>3.3 Legal and Compliance</h3>
            <ul>
              <li>Complying with healthcare regulations and laws</li>
              <li>Responding to legal requests and court orders</li>
              <li>Protecting against legal liability</li>
              <li>Ensuring healthcare provider licensing verification</li>
            </ul>
          </section>

          <section>
            <h2>4. Information Sharing and Disclosure</h2>
            
            <h3>4.1 Healthcare Providers</h3>
            <p>
              We share your health information with licensed healthcare providers on our platform who are involved in your care. This sharing is essential for providing medical services and is done with your consent.
            </p>

            <h3>4.2 Service Providers</h3>
            <p>
              We may share information with trusted third-party service providers who assist us in operating our platform, including:
            </p>
            <ul>
              <li>Cloud hosting and data storage providers</li>
              <li>Payment processing companies</li>
              <li>IT security and maintenance providers</li>
              <li>Customer support services</li>
            </ul>

            <h3>4.3 Legal Requirements</h3>
            <p>
              We may disclose your information when required by law, including:
            </p>
            <ul>
              <li>Court orders and legal proceedings</li>
              <li>Government investigations</li>
              <li>Public health requirements</li>
              <li>Reporting of communicable diseases</li>
              <li>Child or elder abuse reporting</li>
            </ul>

            <h3>4.4 Emergency Situations</h3>
            <p>
              In medical emergencies, we may share necessary health information with emergency responders or medical facilities to protect your health and safety.
            </p>
          </section>

          <section>
            <h2>5. Data Security</h2>
            <p>
              We implement comprehensive security measures to protect your information:
            </p>
            <ul>
              <li><strong>Encryption:</strong> All data is encrypted in transit and at rest</li>
              <li><strong>Access Controls:</strong> Strict access controls limit who can view your information</li>
              <li><strong>Secure Infrastructure:</strong> We use secure, HIPAA-compliant cloud infrastructure</li>
              <li><strong>Regular Audits:</strong> Regular security audits and vulnerability assessments</li>
              <li><strong>Staff Training:</strong> All staff receive privacy and security training</li>
              <li><strong>Incident Response:</strong> Comprehensive incident response procedures</li>
            </ul>
          </section>

          <section>
            <h2>6. Your Privacy Rights</h2>
            
            <h3>6.1 Access Rights</h3>
            <ul>
              <li>Right to access your personal and health information</li>
              <li>Right to request copies of your medical records</li>
              <li>Right to know who has accessed your information</li>
            </ul>

            <h3>6.2 Correction Rights</h3>
            <ul>
              <li>Right to request corrections to inaccurate information</li>
              <li>Right to add clarifications to your medical records</li>
            </ul>

            <h3>6.3 Deletion Rights</h3>
            <ul>
              <li>Right to request deletion of your account and data</li>
              <li>Note: Some medical records may be retained as required by law</li>
            </ul>

            <h3>6.4 Restriction Rights</h3>
            <ul>
              <li>Right to request restrictions on how your information is used</li>
              <li>Right to opt-out of certain communications</li>
            </ul>

            <h3>6.5 Portability Rights</h3>
            <ul>
              <li>Right to receive your data in a portable format</li>
              <li>Right to transfer your data to another healthcare provider</li>
            </ul>
          </section>

          <section>
            <h2>7. Cookies and Tracking Technologies</h2>
            <p>
              We use cookies and similar technologies to:
            </p>
            <ul>
              <li>Remember your login preferences</li>
              <li>Analyze platform usage and performance</li>
              <li>Provide personalized user experience</li>
              <li>Ensure platform security</li>
            </ul>
            <p>
              You can control cookie settings through your browser preferences. However, disabling certain cookies may affect platform functionality.
            </p>
          </section>

          <section>
            <h2>8. Data Retention</h2>
            <p>
              We retain your information for as long as necessary to:
            </p>
            <ul>
              <li>Provide ongoing healthcare services</li>
              <li>Comply with legal and regulatory requirements</li>
              <li>Resolve disputes and enforce agreements</li>
              <li>Maintain medical record integrity</li>
            </ul>
            <p>
              Medical records are typically retained for 7-10 years or as required by applicable laws. Account information may be retained for a shorter period after account closure.
            </p>
          </section>

          <section>
            <h2>9. International Data Transfers</h2>
            <p>
              If you are located outside our primary operating jurisdiction, your information may be transferred to and processed in countries with different privacy laws. We ensure appropriate safeguards are in place for international transfers.
            </p>
          </section>

          <section>
            <h2>10. Children's Privacy</h2>
            <p>
              Our services are not directed to children under 13. We do not knowingly collect personal information from children under 13 without parental consent. For users between 13-18, we require parental or guardian consent for account creation.
            </p>
          </section>

          <section>
            <h2>11. Changes to Privacy Policy</h2>
            <p>
              We may update this Privacy Policy periodically. We will notify you of significant changes through:
            </p>
            <ul>
              <li>Email notifications</li>
              <li>Platform notifications</li>
              <li>Updated posting date on this page</li>
            </ul>
            <p>
              Continued use of our services after changes constitutes acceptance of the updated policy.
            </p>
          </section>

          <section>
            <h2>12. Contact Information</h2>
            <p>
              For privacy-related questions, concerns, or to exercise your rights, contact us:
            </p>
            <ul>
              <li><strong>Privacy Officer:</strong> privacy@medcrossing.com</li>
              <li><strong>Phone:</strong> +1 (555) 123-4567</li>
              <li><strong>Address:</strong> [Your Company Address]</li>
              <li><strong>Data Protection Officer:</strong> dpo@medcrossing.com</li>
            </ul>
          </section>

          <section>
            <h2>13. Complaints and Regulatory Contact</h2>
            <p>
              If you believe your privacy rights have been violated, you may file a complaint with:
            </p>
            <ul>
              <li>Our Privacy Officer (contact information above)</li>
              <li>Relevant healthcare regulatory authorities</li>
              <li>Data protection authorities in your jurisdiction</li>
            </ul>
          </section>

          <div className="acknowledgment-section">
            <p><strong>By using MedCrossing, you acknowledge that you have read and understood this Privacy Policy and agree to the collection, use, and disclosure of your information as described herein.</strong></p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PrivacyPolicy;