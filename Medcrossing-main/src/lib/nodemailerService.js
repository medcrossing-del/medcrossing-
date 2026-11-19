import nodemailer from "nodemailer";

const SMTP_USER = process.env.GMAIL_SMTP_USER;
const SMTP_PASSWORD = process.env.GMAIL_SMTP_APP_PASSWORD;
const FROM_NAME = process.env.EMAIL_FROM_NAME || "MedCrossing";
const CONTACT_RECIPIENT = process.env.CONTACT_RECIPIENT_EMAIL || SMTP_USER;

const escapeHtml = (value = "") =>
  String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[character]));

const getTransporter = () => {
  if (!SMTP_USER || !SMTP_PASSWORD) {
    throw new Error("Gmail SMTP is not configured. Set GMAIL_SMTP_USER and GMAIL_SMTP_APP_PASSWORD.");
  }

  return nodemailer.createTransport({
    host: process.env.GMAIL_SMTP_HOST || "smtp.gmail.com",
    port: Number(process.env.GMAIL_SMTP_PORT || 465),
    secure: process.env.GMAIL_SMTP_SECURE !== "false",
    auth: {
      user: SMTP_USER,
      pass: SMTP_PASSWORD,
    },
  });
};

const sendMail = async ({ to, subject, html, emailType, attachments }) => {
  try {
    const info = await getTransporter().sendMail({
      from: `"${FROM_NAME}" <${SMTP_USER}>`,
      to,
      replyTo: SMTP_USER,
      subject,
      html,
      ...(attachments?.length ? { attachments } : {}),
    });

    return {
      success: true,
      messageId: info.messageId,
      method: "nodemailer-gmail-smtp",
      sentAt: new Date().toISOString(),
      recipient: to,
      emailType,
    };
  } catch (error) {
    console.error(`Error sending ${emailType} email via Gmail SMTP:`, error);
    return {
      success: false,
      error: error.message,
      method: "nodemailer-gmail-smtp",
      emailType,
    };
  }
};

const getDoctorName = (doctorData) =>
  `${doctorData.firstName || ""} ${doctorData.lastName || ""}`.trim() || "Doctor";

export const sendContactMessageToAdmin = (contactData) =>
  sendMail({
    to: CONTACT_RECIPIENT,
    subject: `Contact form: ${contactData.subject}`,
    emailType: "contact_form",
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 640px; color: #333;">
        <h2 style="color: #8C181B;">New MedCrossing contact message</h2>
        <p><strong>Name:</strong> ${escapeHtml(contactData.name)}</p>
        <p><strong>Email:</strong> ${escapeHtml(contactData.email)}</p>
        <p><strong>Phone:</strong> ${escapeHtml(contactData.phone)}</p>
        <p><strong>Subject:</strong> ${escapeHtml(contactData.subject)}</p>
        <hr />
        <p style="white-space: pre-wrap;">${escapeHtml(contactData.message)}</p>
      </div>
    `,
  });

export const sendAdminPatientEmail = ({ patient, subject, message }) =>
  sendMail({
    to: patient.email,
    subject,
    emailType: "admin_patient_email",
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 640px; color: #333;">
        <h2 style="color: #8C181B;">Message from MedCrossing</h2>
        <p>Dear ${escapeHtml(patient.name || "Patient")},</p>
        <p style="white-space: pre-wrap;">${escapeHtml(message)}</p>
        <p>Best regards,<br><strong>MedCrossing Team</strong></p>
      </div>
    `,
  });

export const sendDoctorApplicationApprovedEmail = (doctorData) => {
  const doctorName = escapeHtml(getDoctorName(doctorData));
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://medcrossing.com").replace(/\/+$/, "");
  const loginUrl = `${appUrl}/login?type=doctor`;

  return sendMail({
    to: doctorData.email,
    subject: "Welcome to MedCrossing",
    emailType: "doctor_application_approved",
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333;">
        <div style="background: linear-gradient(135deg, #8B1B1D 0%, #A52A2A 100%); color: #fff; padding: 28px 20px; text-align: center;">
          <h1 style="margin: 0;">Welcome to MedCrossing</h1>
          <p style="margin: 8px 0 0;">Your doctor application has been approved</p>
        </div>
        <div style="padding: 28px 22px;">
          <p>Dear Dr. ${doctorName},</p>
          <p>Your application to join MedCrossing has been approved. Welcome to the platform!</p>
          <p style="text-align: center; margin: 28px 0;">
            <a href="${loginUrl}" style="display: inline-block; background: #8C181B; color: #fff; padding: 13px 24px; border-radius: 6px; text-decoration: none; font-weight: bold;">Sign In to MedCrossing</a>
          </p>
          <p>You can now sign in using the email and password you registered with.</p>
          <p>Best regards,<br><strong>MedCrossing Team</strong></p>
        </div>
      </div>
    `,
  });
};

export const sendDoctorApplicationRejectedEmail = (doctorData, reason) =>
  sendMail({
    to: doctorData.email,
    subject: "Update on Your MedCrossing Doctor Application",
    emailType: "doctor_application_rejected",
    html: `<p>Dear Dr. ${escapeHtml(getDoctorName(doctorData))},</p><p>Thank you for your interest in MedCrossing. Your application was not approved at this time.</p>${reason ? `<p><strong>Reason:</strong> ${escapeHtml(reason)}</p>` : ""}<p>Best regards,<br>MedCrossing Team</p>`,
  });

export const sendDoctorApplicationQuestionsEmail = (doctorData, message) =>
  sendMail({
    to: doctorData.email,
    subject: "Questions about your MedCrossing Doctor Application",
    emailType: "doctor_application_questions",
    html: `<p>Dear Dr. ${escapeHtml(getDoctorName(doctorData))},</p><p>Our team has a question about your doctor application:</p><p style="white-space: pre-wrap;">${escapeHtml(message)}</p><p>Please reply to this email with the requested information.</p><p>Best regards,<br>MedCrossing Team</p>`,
  });

// Emails a prescription to the patient. The HTML body carries the full
// prescription, so it is complete even when no PDF is attached.
export const sendPrescriptionEmail = ({
  patient,
  doctorName,
  doctorSpecialization,
  medications = [],
  treatmentPlan,
  date,
  pdf,
}) => {
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://medcrossing.com").replace(/\/+$/, "");
  const safe = (value) => escapeHtml(value || "Not specified");

  const medicationRows = medications
    .map(
      (medication, index) => `
        <div style="margin: 0 0 14px; padding: 14px 16px; border: 1px solid #eadada; border-radius: 10px; background: #fffafa;">
          <p style="margin: 0 0 8px; font-weight: bold; font-size: 15px;">${index + 1}. ${safe(medication.medicationName)}</p>
          <p style="margin: 2px 0;"><strong>Dosage:</strong> ${safe(medication.dosage)}</p>
          <p style="margin: 2px 0;"><strong>Frequency:</strong> ${safe(medication.frequency)}</p>
          <p style="margin: 2px 0;"><strong>Duration:</strong> ${safe(medication.duration)}</p>
          <p style="margin: 2px 0;"><strong>Instructions:</strong> ${escapeHtml(medication.instructions || "Follow the directions provided by your doctor.")}</p>
        </div>`,
    )
    .join("");

  return sendMail({
    to: patient.email,
    subject: `Your prescription from ${doctorName}`,
    emailType: "prescription",
    attachments: pdf
      ? [{ filename: pdf.fileName, content: pdf.content, contentType: "application/pdf" }]
      : undefined,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 640px; color: #333; line-height: 1.5;">
        <h2 style="color: #8C181B; margin-bottom: 4px;">Your prescription is ready</h2>
        <p>Dear ${escapeHtml(patient.name || "Patient")},</p>
        <p>
          <strong>${escapeHtml(doctorName)}</strong>${doctorSpecialization ? ` (${escapeHtml(doctorSpecialization)})` : ""}
          has issued a prescription for you${date ? ` on ${escapeHtml(date)}` : ""}.
        </p>
        ${medicationRows}
        ${treatmentPlan ? `<p><strong>Notes from your doctor:</strong><br><span style="white-space: pre-wrap;">${escapeHtml(treatmentPlan)}</span></p>` : ""}
        <p>
          ${pdf ? "A PDF copy is attached. " : ""}You can also view it any time in the
          <strong>Prescriptions</strong> section of your
          <a href="${appUrl}/patient-dashboard" style="color: #8C181B;">MedCrossing dashboard</a>.
        </p>
        <p style="font-size: 12px; color: #777;">This prescription is valid for 14 days from the date of issue. If you did not expect this email, please contact MedCrossing.</p>
        <p>Best regards,<br><strong>MedCrossing Team</strong></p>
      </div>
    `,
  });
};
