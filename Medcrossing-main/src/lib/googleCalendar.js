
// Google Calendar API integration for doctor appointments - SERVER SIDE ONLY
// This file should only be imported in API routes or server-side code

let google;

// Lazy import to avoid client-side issues
const initializeGoogleAPIs = async () => {
  if (!google) {
    const { google: googleLib } = await import('googleapis');
    google = googleLib;
  }
  return google;
};

// Initialize Google Calendar API
const initializeCalendarAPI = async () => {
  try {
    const googleLib = await initializeGoogleAPIs();
    
    const credentials = {
      type: process.env.GOOGLE_WORKSPACE_TYPE || "service_account",
      project_id: process.env.GOOGLE_WORKSPACE_PROJECT_ID,
      private_key_id: process.env.GOOGLE_WORKSPACE_PRIVATE_KEY_ID,
      private_key: process.env.GOOGLE_WORKSPACE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
      client_email: process.env.GOOGLE_WORKSPACE_CLIENT_EMAIL,
      client_id: process.env.GOOGLE_WORKSPACE_CLIENT_ID,
      auth_uri: "https://accounts.google.com/o/oauth2/auth",
      token_uri: "https://oauth2.googleapis.com/token",
      auth_provider_x509_cert_url: "https://www.googleapis.com/oauth2/v1/certs",
      client_x509_cert_url: process.env.GOOGLE_WORKSPACE_CERT_URL
    };

    const auth = new googleLib.auth.GoogleAuth({
      credentials: credentials,
      scopes: [
        'https://www.googleapis.com/auth/calendar',
        'https://www.googleapis.com/auth/calendar.events'
      ]
    });

    return googleLib.calendar({ version: 'v3', auth });
  } catch (error) {
    console.error('❌ Error initializing Google Calendar API:', error);
    return null;
  }
};

// Create calendar event for doctor appointment
export const createCalendarEvent = async (appointmentData) => {
  // Only run on server side
  if (typeof window !== 'undefined') {
    throw new Error('createCalendarEvent can only be called on the server side');
  }

  try {

    const calendar = await initializeCalendarAPI();
    if (!calendar) {
      throw new Error('Failed to initialize Google Calendar API');
    }

    // Get doctor's email for calendar access
    let doctorEmail = appointmentData.doctorEmail || 'admin@medcrossing.com';
    
    // Parse appointment date and time
    const appointmentDate = new Date(appointmentData.appointmentDate);
    const [time, period] = appointmentData.appointmentTime.split(' ');
    const [hours, minutes] = time.split(':');
    
    let hour24 = parseInt(hours);
    if (period === 'PM' && hour24 !== 12) {
      hour24 += 12;
    } else if (period === 'AM' && hour24 === 12) {
      hour24 = 0;
    }

    // Set start time
    const startDateTime = new Date(appointmentDate);
    startDateTime.setHours(hour24, parseInt(minutes), 0, 0);

    // Set end time (15 minutes later)
    const endDateTime = new Date(startDateTime);
    endDateTime.setMinutes(endDateTime.getMinutes() + 15);

    // Create event object
    const isVipAppointment = appointmentData.isVipAppointment;
    const consultationType = isVipAppointment ? "VIP Premium Consultation" : "General Consultation";
    const vipBadge = isVipAppointment ? "🌟 VIP " : "📋 ";
    const fee = appointmentData.consultationFee || (isVipAppointment ? 300 : 2000);
    const feeDisplay = isVipAppointment ? `$${fee}` : `Rs. ${Number(fee).toLocaleString()}`;
    
    const event = {
      summary: `${vipBadge}Patient Consultation - ${appointmentData.patientName}${isVipAppointment ? " (VIP)" : ""}`,
      description: `
🏥 **MedCrossing Appointment Details**

👤 **Patient:** ${appointmentData.patientName}
📧 **Email:** ${appointmentData.patientEmail}
💊 **Consultation Type:** ${consultationType}
🕒 **Duration:** 15 minutes
💰 **Fee:** ${feeDisplay}
🆔 **Appointment ID:** ${appointmentData.appointmentId}
${isVipAppointment ? "🌟 **VIP Status:** Premium Priority Patient" : ""}

📋 **Notes:**
- Patient consultation scheduled via MedCrossing platform
- Please review patient history before appointment
- Online consultation link will be provided separately
${isVipAppointment ? "- VIP patient requires premium service level" : ""}

🔗 **MedCrossing Dashboard:** https://medcrossing.com/doctor-dashboard
      `.trim(),
      start: {
        dateTime: startDateTime.toISOString(),
        timeZone: 'America/New_York',
      },
      end: {
        dateTime: endDateTime.toISOString(),
        timeZone: 'America/New_York',
      },
      attendees: [
        {
          email: doctorEmail,
          displayName: appointmentData.doctorName || 'Doctor',
          responseStatus: 'accepted'
        },
        {
          email: appointmentData.patientEmail,
          displayName: appointmentData.patientName,
          responseStatus: 'needsAction'
        }
      ],
      reminders: {
        useDefault: false,
        overrides: [
          { method: 'email', minutes: 60 },
          { method: 'popup', minutes: 15 }
        ]
      },
      conferenceData: {
        createRequest: {
          requestId: `meet-${appointmentData.appointmentId || Date.now()}`,
          conferenceSolutionKey: {
            type: "hangoutsMeet",
          },
        },
      },
      colorId: '2',
      status: 'confirmed',
      visibility: 'default'
    };


    const response = await calendar.events.insert({
      calendarId: doctorEmail,
      resource: event,
      conferenceDataVersion: 1,
      sendUpdates: 'all'
    });

    const entryPoints = response.data?.conferenceData?.entryPoints || [];
    const videoEntry = entryPoints.find((entry) => entry.entryPointType === "video");
    const meetLink = response.data?.hangoutLink || videoEntry?.uri || null;


    return {
      success: true,
      eventId: response.data.id,
      eventLink: response.data.htmlLink,
      meetLink,
      calendarId: doctorEmail,
      message: 'Calendar event created successfully'
    };

  } catch (error) {
    console.error('❌ Error creating Google Calendar event:', error);
    
    return {
      success: false,
      error: error.message,
      details: error.response?.data || error.stack,
      message: 'Failed to create calendar event'
    };
  }
};

// Update calendar event
export const updateCalendarEvent = async (eventId, doctorEmail, updateData) => {
  if (typeof window !== 'undefined') {
    throw new Error('updateCalendarEvent can only be called on the server side');
  }

  try {

    const calendar = await initializeCalendarAPI();
    if (!calendar) {
      throw new Error('Failed to initialize Google Calendar API');
    }

    const existingEvent = await calendar.events.get({
      calendarId: doctorEmail,
      eventId: eventId
    });

    const updatedEvent = {
      ...existingEvent.data,
      ...updateData
    };

    const response = await calendar.events.update({
      calendarId: doctorEmail,
      eventId: eventId,
      resource: updatedEvent,
      sendUpdates: 'all'
    });


    return {
      success: true,
      eventId: response.data.id,
      message: 'Calendar event updated successfully'
    };

  } catch (error) {
    console.error('❌ Error updating Google Calendar event:', error);
    return {
      success: false,
      error: error.message,
      message: 'Failed to update calendar event'
    };
  }
};

// Delete calendar event
export const deleteCalendarEvent = async (eventId, doctorEmail) => {
  if (typeof window !== 'undefined') {
    throw new Error('deleteCalendarEvent can only be called on the server side');
  }

  try {

    const calendar = await initializeCalendarAPI();
    if (!calendar) {
      throw new Error('Failed to initialize Google Calendar API');
    }

    await calendar.events.delete({
      calendarId: doctorEmail,
      eventId: eventId,
      sendUpdates: 'all'
    });


    return {
      success: true,
      message: 'Calendar event deleted successfully'
    };

  } catch (error) {
    console.error('❌ Error deleting Google Calendar event:', error);
    return {
      success: false,
      error: error.message,
      message: 'Failed to delete calendar event'
    };
  }
};

// Get doctor's calendar events
export const getDoctorCalendarEvents = async (doctorEmail, startDate, endDate) => {
  if (typeof window !== 'undefined') {
    throw new Error('getDoctorCalendarEvents can only be called on the server side');
  }

  try {

    const calendar = await initializeCalendarAPI();
    if (!calendar) {
      throw new Error('Failed to initialize Google Calendar API');
    }

    const response = await calendar.events.list({
      calendarId: doctorEmail,
      timeMin: startDate.toISOString(),
      timeMax: endDate.toISOString(),
      singleEvents: true,
      orderBy: 'startTime'
    });

    return {
      success: true,
      events: response.data.items || []
    };

  } catch (error) {
    console.error('❌ Error fetching calendar events:', error);
    return {
      success: false,
      error: error.message,
      events: []
    };
  }
};
