let google;

// Dynamic import for server-side compatibility
const getGoogle = async () => {
  if (!google) {
    const { google: googleLib } = await import("googleapis");
    google = googleLib;
  }
  return google;
};

/**
 * Creates a Google JWT client using environment variables for secure authentication
 * @param {string} delegatedUser - The email of the user to impersonate
 * @returns {google.auth.JWT} Authenticated JWT client
 */
export async function createGoogleJWTClient(delegatedUser) {
  const google = await getGoogle();
  // Validate required environment variables
  const requiredEnvVars = [
    "GOOGLE_WORKSPACE_CLIENT_EMAIL",
    "GOOGLE_WORKSPACE_PRIVATE_KEY",
    "GOOGLE_WORKSPACE_FROM_EMAIL",
  ];

  const missingVars = requiredEnvVars.filter(
    (varName) => !process.env[varName],
  );
  if (missingVars.length > 0) {
    console.error(
      `❌ Missing environment variables: ${missingVars.join(", ")}`,
    );
    throw new Error(
      `Missing required environment variables: ${missingVars.join(", ")}`,
    );
  }

  // Check if this looks like a valid service account email
  const serviceEmail = process.env.GOOGLE_WORKSPACE_CLIENT_EMAIL;
  if (
    !serviceEmail.includes("@") ||
    !serviceEmail.includes(".iam.gserviceaccount.com")
  ) {
    console.error(`❌ Invalid service account email format: ${serviceEmail}`);
    throw new Error(
      "GOOGLE_WORKSPACE_CLIENT_EMAIL must be a valid service account email ending with .iam.gserviceaccount.com",
    );
  }

  // Get credentials from environment variables
  const serviceAccountKey = {
    type: process.env.GOOGLE_WORKSPACE_TYPE || "service_account",
    project_id: process.env.GOOGLE_WORKSPACE_PROJECT_ID,
    private_key_id: process.env.GOOGLE_WORKSPACE_PRIVATE_KEY_ID,
    private_key: process.env.GOOGLE_WORKSPACE_PRIVATE_KEY,
    client_email: process.env.GOOGLE_WORKSPACE_CLIENT_EMAIL,
    client_id: process.env.GOOGLE_WORKSPACE_CLIENT_ID,
    auth_uri:
      process.env.GOOGLE_WORKSPACE_AUTH_URI ||
      "https://accounts.google.com/o/oauth2/auth",
    token_uri:
      process.env.GOOGLE_WORKSPACE_TOKEN_URI ||
      "https://oauth2.googleapis.com/token",
    auth_provider_x509_cert_url:
      process.env.GOOGLE_WORKSPACE_AUTH_PROVIDER_X509_CERT_URL ||
      "https://www.googleapis.com/oauth2/v1/certs",
    client_x509_cert_url: process.env.GOOGLE_WORKSPACE_CERT_URL,
    universe_domain:
      process.env.GOOGLE_WORKSPACE_UNIVERSE_DOMAIN || "googleapis.com",
  };

  // Validate private key format
  if (
    !serviceAccountKey.private_key ||
    !serviceAccountKey.private_key.includes("-----BEGIN PRIVATE KEY-----")
  ) {
    throw new Error("Invalid private key format in environment variable");
  }

  // Process the private key to handle newlines properly
  const processedPrivateKey = serviceAccountKey.private_key.replace(
    /\\n/g,
    "\n",
  );

  // Create JWT client with domain-wide delegation
  const jwtClient = new google.auth.JWT({
    email: serviceAccountKey.client_email,
    key: processedPrivateKey,
    scopes: [
      "https://www.googleapis.com/auth/gmail.send",
      "https://www.googleapis.com/auth/gmail.compose",
    ],
    subject: delegatedUser || process.env.GOOGLE_WORKSPACE_FROM_EMAIL,
  });

  return jwtClient;
}

/**
 * Creates an authenticated Gmail service instance
 * @param {string} delegatedUser - The email of the user to impersonate
 * @returns {Promise<{gmail: any, jwtClient: google.auth.JWT}>} Gmail service and JWT client
 */
export async function createGmailService(delegatedUser) {
  try {
    const google = await getGoogle();
    const jwtClient = await createGoogleJWTClient(delegatedUser);

    // Authorize the JWT client
    await jwtClient.authorize();

    // Create Gmail service
    const gmail = google.gmail({ version: "v1", auth: jwtClient });

    return { gmail, jwtClient };
  } catch (error) {
    console.error("❌ Gmail service creation failed:", error.message);
    throw error;
  }
}

// Create email message
const createEmailMessage = (to, subject, htmlContent, fromEmail = null) => {
  const from =
    fromEmail ||
    process.env.GOOGLE_WORKSPACE_FROM_EMAIL ||
    process.env.GOOGLE_WORKSPACE_ADMIN_EMAIL;

  const emailLines = [
    `From: "MedCrossing Team" <${from}>`,
    `To: ${to}`,
    `Subject: ${subject}`,
    "Content-Type: text/html; charset=utf-8",
    "MIME-Version: 1.0",
    "",
    htmlContent,
  ];

  const email = emailLines.join("\r\n");
  return Buffer.from(email)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
};

/**
 * Sends an email using Gmail API with Google Workspace
 * @param {Object} options - Email options
 * @param {string} options.from - From email address
 * @param {string} options.to - To email address
 * @param {string} options.subject - Email subject
 * @param {string} options.htmlBody - HTML email body
 * @returns {Promise<Object>} Email send result
 */
export const sendGmailEmail = async ({ from, to, subject, htmlBody }) => {
  try {

    // Validate environment variables first
    const requiredEnvVars = [
      'GOOGLE_SERVICE_ACCOUNT_CLIENT_EMAIL',
      'GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY',
      'GOOGLE_DELEGATED_USER_EMAIL'
    ];

    for (const envVar of requiredEnvVars) {
      if (!process.env[envVar]) {
        console.error(`❌ Missing required environment variable: ${envVar}`);
        throw new Error(`Missing required environment variable: ${envVar}`);
      }
    }


    const auth = await createGoogleJWTClient();

    const gmail = google.gmail({ version: 'v1', auth });

    // Validate email parameters
    if (!to || !subject || !htmlBody) {
      throw new Error(
        "Missing required email parameters: to, subject, or htmlBody",
      );
    }

    // Check if Google Workspace credentials are properly configured

    const hasValidCredentials =
      process.env.GOOGLE_WORKSPACE_PRIVATE_KEY &&
      !process.env.GOOGLE_WORKSPACE_PRIVATE_KEY.includes("REPLACE_WITH") &&
      process.env.GOOGLE_WORKSPACE_CLIENT_EMAIL &&
      !process.env.GOOGLE_WORKSPACE_CLIENT_EMAIL.includes("REPLACE_WITH") &&
      process.env.GOOGLE_WORKSPACE_FROM_EMAIL &&
      !process.env.GOOGLE_WORKSPACE_FROM_EMAIL.includes("REPLACE_WITH");

    if (!hasValidCredentials) {
      console.error(
        "❌ Google Workspace credentials are not properly configured",
      );
      throw new Error(
        "Google Workspace credentials are not properly configured",
      );
    }

    // Create Gmail service with domain delegation
    const { gmail: actualGmailService } = await createGmailService(from);

    // Create email message
    const emailContent = createEmailMessage(to, subject, htmlBody, from);


    // Send the email
    const response = await actualGmailService.users.messages.send({
      userId: "me",
      requestBody: {
        raw: emailContent,
      },
    });


    const messageId = response.data.id;

    return {
      success: true,
      messageId: messageId,
      method: "google_workspace_gmail_api",
      sentAt: new Date().toISOString(),
      recipient: to,
      subject: subject,
      note: "Real email sent using Google Workspace Gmail API",
      patientEmailSent: true,
      doctorEmailSent: false,
      demoMode: false,
      error: null,
    };
  } catch (error) {
    console.error("❌ Google Workspace Gmail API error:", error);
    console.error("❌ Error details:", {
      message: error.message,
      code: error.code,
      status: error.status,
      response: error.response?.data,
      stack: error.stack,
    });

    // Check for specific authorization errors
    if (error.message?.includes("unauthorized_client") || error.code === 401) {
      console.error("❌ DOMAIN-WIDE DELEGATION NOT CONFIGURED");
      console.error("❌ Please follow these steps to fix:");
      console.error(
        "1. Go to Google Workspace Admin Console (admin.google.com)",
      );
      console.error(
        "2. Navigate to Security > API Controls > Domain-wide Delegation",
      );
      console.error(
        "3. Click 'Add new' and enter your service account client ID:",
      );
      console.error(
        `   Client ID: ${process.env.GOOGLE_WORKSPACE_CLIENT_ID || "Check your service account"}`,
      );
      console.error("4. Add these OAuth Scopes:");
      console.error("   https://www.googleapis.com/auth/gmail.send");
      console.error("   https://www.googleapis.com/auth/gmail.compose");
      console.error("5. Save and wait a few minutes for propagation");

      return {
        success: false,
        error: "Domain-wide delegation not configured for service account",
        details:
          "Service account needs domain-wide delegation in Google Workspace Admin Console",
        method: "google_workspace_gmail_api_failed",
        setupInstructions: {
          step1: "Go to admin.google.com",
          step2: "Security > API Controls > Domain-wide Delegation",
          step3: "Add new delegation",
          clientId: process.env.GOOGLE_WORKSPACE_CLIENT_ID,
          scopes: [
            "https://www.googleapis.com/auth/gmail.send",
            "https://www.googleapis.com/auth/gmail.compose",
          ],
        },
      };
    }

    return {
      success: false,
      error: error.message || "Google Workspace Gmail API request failed",
      details: error.response?.data || error,
      method: "google_workspace_gmail_api_failed",
    };
  }
};