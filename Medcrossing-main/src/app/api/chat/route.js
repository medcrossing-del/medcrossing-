
import { NextResponse } from 'next/server';

export async function POST(request) {
  try {
    const { message, conversation = [] } = await request.json();

    if (!message) {
      return NextResponse.json(
        { error: 'Message is required' },
        { status: 400 }
      );
    }

    const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
    
    if (!apiKey) {
      return NextResponse.json(
        { error: 'API key not configured' },
        { status: 500 }
      );
    }

    // Build optimized conversation history - only last 3 exchanges for token efficiency
    const recentConversation = conversation.slice(-6); // Last 3 user + 3 AI messages
    
    let conversationText = `You are MedCrossing AI - intelligent healthcare assistant for MedCrossing platform.

CORE RULES:
1. ONLY answer medical/healthcare OR MedCrossing platform queries
2. Reject off-topic questions: "I specialize in healthcare. Ask about medical concerns or MedCrossing services."
3. Max 150 words - be concise and actionable
4. Give specific navigation instructions using actual website pages
5. Support English & Roman Urdu

WEBSITE NAVIGATION GUIDE:

📍 FIND DOCTORS:
- Landing Page: Fill "Find Doctor" form (search by specialty, name, location)
- Direct link: /find-doctor
- After login: Patient Dashboard → "Categories" section → Browse all doctors

📍 PATIENT DASHBOARD SECTIONS (after login):
- Dashboard: Overview, vitals, health summary
- Appointments: View/manage appointments, book consultations
- Categories: Search and find doctors by specialty
- Medical Records: EMR, health history, documents
- Products: Browse pharmacy items
- Meetings: Video consultations history
- Consultation Requests: Track consultation status
- Settings: Profile, preferences, notifications
- Medication Reminder: Track prescriptions & reminders

📍 KEY PAGES:
- Patient Dashboard - Guest landing page and full patient portal
- /find-doctor - Doctor search & filters
- /patient-dashboard - Full patient portal
- /products - Pharmacy/medical supplies
- /contact - Support & help

RESPONSE FORMAT:
When user asks about features → Give navigation path but not exact ,you only give the name of navigation but not exact path
Example: "To book appointment: Login → Patient Dashboard → Appointments section → Book New"

Context:
`;

    // Add only recent conversation for efficiency
    recentConversation.forEach(msg => {
      conversationText += `${msg.role === 'user' ? 'User' : 'AI'}: ${msg.content}\n`;
    });

    conversationText += `User: ${message}\nAI:`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: conversationText
                }
              ]
            }
          ],
          generationConfig: {
            temperature: 0.5, // Lower for more focused responses
            maxOutputTokens: 200, // Reduced from 500 for concise answers
            topP: 0.75,
            topK: 30,
            stopSequences: ["User:", "AI:"] // Stop at conversation markers
          }
        })
      }
    );

    if (!response.ok) {
      throw new Error(`Gemini API error: ${response.status}`);
    }

    const data = await response.json();
    
    if (!data.candidates || !data.candidates[0] || !data.candidates[0].content) {
      throw new Error('Invalid response from Gemini API');
    }

    let reply = data.candidates[0].content.parts[0].text.trim();

    // Smart disclaimer - only for specific medical advice
    const needsDisclaimer = /\b(take|use|try|treatment|medication|drug|dosage|cure|therapy)\b/i.test(reply);
    
    if (needsDisclaimer) {
      reply += "\n\n⚠️ Consult a doctor for proper diagnosis and treatment.";
    }

    return NextResponse.json({ reply });

  } catch (error) {
    console.error('Chat API Error:', error);
    return NextResponse.json(
      { 
        reply: "I apologize, but I'm experiencing technical difficulties. Please try again later or contact our support team for assistance with your healthcare needs." 
      },
      { status: 500 }
    );
  }
}
