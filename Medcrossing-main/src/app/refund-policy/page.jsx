"use client";
import React from "react";

const RefundPolicy = () => {
  return (
    <div className="refund-container">
      <div className="container">
        <div className="refund-content">
          <h1>Refund Policy</h1>
          <p className="last-updated">Last updated: {new Date().toLocaleDateString()}</p>

          <section>
            <h2>1. Overview</h2>
            <p>
              At MedCrossing, we strive to provide exceptional healthcare services and ensure patient satisfaction. This Refund Policy outlines the circumstances under which refunds may be issued for services booked through our platform.
            </p>
            <p>
              We understand that healthcare needs can change, and we aim to be fair and reasonable in our refund policies while ensuring healthcare providers are compensated for their time and expertise.
            </p>
          </section>

          <section>
            <h2>2. Consultation Services Refund Policy</h2>
            
            <h3>2.1 Full Refund Eligibility</h3>
            <p>You are eligible for a full refund in the following circumstances:</p>
            <ul>
              <li><strong>Cancellation 24+ hours in advance:</strong> Full refund when cancelled at least 24 hours before scheduled appointment</li>
              <li><strong>Provider cancellation:</strong> If the healthcare provider cancels the appointment for any reason</li>
              <li><strong>Technical failure:</strong> If technical issues on our platform prevent the consultation from taking place</li>
              <li><strong>Provider no-show:</strong> If the healthcare provider fails to attend the scheduled appointment</li>
              <li><strong>Platform downtime:</strong> If our platform is unavailable during your scheduled consultation time</li>
              <li><strong>Incorrect provider credentials:</strong> If we discover the provider's credentials are invalid or misrepresented</li>
            </ul>

            <h3>2.2 Partial Refund Eligibility</h3>
            <p>You may be eligible for a partial refund (50% of consultation fee) in these situations:</p>
            <ul>
              <li><strong>Cancellation 12-24 hours in advance:</strong> 50% refund for cancellations made 12-24 hours before appointment</li>
              <li><strong>Shortened consultation:</strong> If consultation is significantly shorter than scheduled due to provider-related issues</li>
              <li><strong>Technical difficulties:</strong> If technical issues significantly impact but don't prevent the consultation</li>
            </ul>

            <h3>2.3 No Refund Circumstances</h3>
            <p>Refunds will not be provided in the following situations:</p>
            <ul>
              <li><strong>Patient no-show:</strong> Failure to attend scheduled appointment without prior cancellation</li>
              <li><strong>Late cancellation:</strong> Cancellations made less than 12 hours before appointment</li>
              <li><strong>Completed consultation:</strong> After consultation has been completed, regardless of satisfaction</li>
              <li><strong>Disagreement with medical advice:</strong> Refunds not provided due to disagreement with provider's medical opinion</li>
              <li><strong>Patient technical issues:</strong> Technical problems on the patient's end (internet, device issues)</li>
              <li><strong>Change of mind:</strong> Simple change of mind after consultation has begun</li>
            </ul>
          </section>

          <section>
            <h2>3. Prescription Services</h2>
            <ul>
              <li><strong>Digital prescriptions:</strong> No refunds once prescription is issued and sent</li>
              <li><strong>Prescription consultation:</strong> Follows standard consultation refund policy</li>
              <li><strong>Rejected prescriptions:</strong> Full refund if prescription is denied by healthcare provider</li>
            </ul>
          </section>

          <section>
            <h2>4. Specialized Services</h2>
            
            <h3>4.1 Mental Health Services</h3>
            <ul>
              <li>Same refund policy as general consultations</li>
              <li>Understanding that mental health appointments may require more flexible scheduling</li>
              <li>Crisis intervention services are non-refundable once initiated</li>
            </ul>

            <h3>4.2 Follow-up Appointments</h3>
            <ul>
              <li>Follow-up appointments included in treatment packages follow the same cancellation policy</li>
              <li>Unused follow-ups may be refunded if original treatment plan changes significantly</li>
            </ul>

            <h3>4.3 Package Deals and Subscriptions</h3>
            <ul>
              <li><strong>Unused services:</strong> Prorated refunds for unused portions of packages</li>
              <li><strong>Subscription services:</strong> Cancellation at any time with refund for unused period</li>
              <li><strong>Bundle discounts:</strong> Refunds calculated at individual service rates, not package rates</li>
            </ul>
          </section>

          <section>
            <h2>5. Emergency and Urgent Care</h2>
            <ul>
              <li><strong>Emergency consultations:</strong> No refunds once emergency consultation begins</li>
              <li><strong>Urgent care:</strong> Standard refund policy applies if cancelled sufficiently in advance</li>
              <li><strong>After-hours services:</strong> May have different cancellation requirements due to premium pricing</li>
            </ul>
          </section>

          <section>
            <h2>6. Refund Process</h2>
            
            <h3>6.1 How to Request a Refund</h3>
            <ol>
              <li><strong>Online Request:</strong> Submit refund request through your account dashboard</li>
              <li><strong>Email:</strong> Send refund request to refunds@medcrossing.com</li>
              <li><strong>Phone:</strong> Call our customer service at +1 (555) 123-4567</li>
              <li><strong>Required Information:</strong>
                <ul>
                  <li>Appointment confirmation number</li>
                  <li>Date and time of appointment</li>
                  <li>Healthcare provider name</li>
                  <li>Reason for refund request</li>
                  <li>Supporting documentation if applicable</li>
                </ul>
              </li>
            </ol>

            <h3>6.2 Refund Timeline</h3>
            <ul>
              <li><strong>Review period:</strong> 3-5 business days to review refund request</li>
              <li><strong>Processing time:</strong> 5-10 business days for approved refunds</li>
              <li><strong>Payment method:</strong> Refunds issued to original payment method</li>
              <li><strong>Notification:</strong> Email confirmation once refund is processed</li>
            </ul>

            <h3>6.3 Refund Methods</h3>
            <ul>
              <li><strong>Credit card:</strong> 3-5 business days</li>
              <li><strong>Debit card:</strong> 5-10 business days</li>
              <li><strong>Bank transfer:</strong> 5-7 business days</li>
              <li><strong>Digital wallets:</strong> 1-3 business days</li>
            </ul>
          </section>

          <section>
            <h2>7. Platform Credit and Alternative Compensation</h2>
            <p>In some cases, we may offer alternatives to monetary refunds:</p>
            <ul>
              <li><strong>Platform credit:</strong> Credit applied to your account for future services</li>
              <li><strong>Free rescheduling:</strong> Complimentary rescheduling of cancelled appointments</li>
              <li><strong>Service upgrades:</strong> Upgraded services at no additional cost</li>
              <li><strong>Extended consultation time:</strong> Additional time with healthcare provider</li>
            </ul>
          </section>

          <section>
            <h2>8. Insurance and Third-Party Payments</h2>
            <ul>
              <li><strong>Insurance claims:</strong> Refunds for insurance-covered services may require coordination with insurance provider</li>
              <li><strong>HSA/FSA payments:</strong> Refunds to Health Savings Accounts may take additional processing time</li>
              <li><strong>Employer-sponsored benefits:</strong> Refunds through employer health benefits follow specific procedures</li>
            </ul>
          </section>

          <section>
            <h2>9. Dispute Resolution</h2>
            
            <h3>9.1 Customer Service</h3>
            <p>Our customer service team is available to resolve refund disputes:</p>
            <ul>
              <li><strong>Phone:</strong> +1 (555) 123-4567</li>
              <li><strong>Email:</strong> support@medcrossing.com</li>
              <li><strong>Hours:</strong> Monday-Friday 8 AM - 8 PM, Saturday-Sunday 9 AM - 5 PM</li>
            </ul>

            <h3>9.2 Escalation Process</h3>
            <ol>
              <li>Initial customer service review</li>
              <li>Supervisor review for complex cases</li>
              <li>Management review for unresolved disputes</li>
              <li>Third-party mediation if necessary</li>
            </ol>
          </section>

          <section>
            <h2>10. Special Circumstances</h2>
            
            <h3>10.1 Medical Emergencies</h3>
            <p>
              If you experience a medical emergency that prevents you from attending your appointment, we will work with you to provide appropriate accommodation, which may include full refunds or rescheduling.
            </p>

            <h3>10.2 Natural Disasters and Force Majeure</h3>
            <p>
              In cases of natural disasters, pandemics, or other force majeure events that affect service delivery, special refund considerations will be made on a case-by-case basis.
            </p>

            <h3>10.3 Provider Licensing Issues</h3>
            <p>
              If a healthcare provider's license is suspended or revoked after your appointment, you may be eligible for a refund even after service completion.
            </p>
          </section>

          <section>
            <h2>11. Refund Policy Updates</h2>
            <p>
              This refund policy may be updated periodically. Changes will be communicated through:
            </p>
            <ul>
              <li>Email notifications to registered users</li>
              <li>Platform notifications</li>
              <li>Updated posting on our website</li>
            </ul>
            <p>
              Users will have 30 days to review changes before they take effect.
            </p>
          </section>

          <section>
            <h2>12. Contact Information</h2>
            <p>
              For refund requests, questions, or concerns:
            </p>
            <ul>
              <li><strong>Refund Department:</strong> refunds@medcrossing.com</li>
              <li><strong>Customer Service:</strong> +1 (555) 123-4567</li>
              <li><strong>Billing Inquiries:</strong> billing@medcrossing.com</li>
              <li><strong>Address:</strong> [Your Company Address]</li>
            </ul>
          </section>

          <section>
            <h2>13. Legal and Regulatory Compliance</h2>
            <p>
              This refund policy complies with applicable consumer protection laws and healthcare regulations. Patients in certain jurisdictions may have additional rights under local laws.
            </p>
          </section>

          <div className="policy-acknowledgment">
            <p><strong>By using MedCrossing services, you acknowledge that you have read, understood, and agree to this Refund Policy. This policy is part of our Terms and Conditions and is binding upon all users of our platform.</strong></p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RefundPolicy;