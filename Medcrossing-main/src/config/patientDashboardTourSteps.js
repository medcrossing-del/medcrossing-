/**
 * Onboarding tour steps for a patient's first visit to /patient-dashboard.
 *
 * `target` selectors correspond to the data-tour attributes added to:
 *  - src/components/Sidebar/Sidebar.jsx        ("Doctor List" nav button, both
 *                                                mobile and desktop render paths)
 *  - src/app/find-doctor/page.jsx               (search filters card, first doctor's
 *                                                "Book Appointment" button)
 *  - src/components/DoctorProfile/DoctorProfile.jsx
 *                                                ("Select Time Slot" trigger, the
 *                                                 time-slot modal body, "Request
 *                                                 Appointment" button)
 *
 * `setActiveSection` is passed in from patient-dashboard/page.jsx so a step can
 * put the dashboard into the right section before searching for its target
 * (e.g. jumping to "categories" for the welcome step, so the user lands
 * somewhere sensible even if the tour starts mid-page).
 */
export function buildPatientDashboardTourSteps({ setActiveSection, isGuest = false }) {
  return [
    {
      id: "welcome",
      placement: "center",
      advanceOn: "next",
      title: "Welcome to MedCrossing 👋",
      content: isGuest
        ? "Let's walk through how to book your first appointment — you can browse and book as a guest, and we'll only ask you to verify your email right before confirming. You can skip this anytime."
        : "Let's walk through how to book your first appointment — it only takes a minute. You can skip this anytime.",
onEnter: () => setActiveSection("categories"),
    },
    {
      id: "open-doctor-list",
      target: '[data-tour="tour-doctor-list-nav"]',
      placement: "right",
      advanceOn: "click",
      title: "Find a doctor",
      content:
        "Tap “Doctor List” to browse every available doctor, or search by specialty.",
      onEnter: () => setActiveSection("categories"),
    },
    {
      id: "search-filters",
      target: '[data-tour="tour-doctor-search"]',
      placement: "bottom",
      advanceOn: "next",
      title: "Search & filter",
      content:
        "Narrow the list by the type of care you need, or search a doctor by name. VIP doctors are for concierge-style consultations coordinated by our support team.",
    },
    {
      id: "pick-a-doctor",
      target: '[data-tour="tour-doctor-card-book"]',
      placement: "top",
      advanceOn: "click",
      title: "Choose a doctor",
      content:
        "Each card shows the doctor's specialty, fee, and next available slot. Tap “Book Appointment” to open their profile and continue.",
    },
    {
      id: "select-time-slot",
      target: '[data-tour="tour-select-time-slot"]',
      placement: "bottom",
      advanceOn: "click",
      title: "Pick a time",
      content:
        "Tap here to see the doctor's open slots for the next few days.",
    },
    {
      id: "time-slot-grid",
      target: '[data-tour="tour-time-slots"]',
      placement: "top",
      advanceOn: "next",
      title: "Choose your slot",
      content:
        "Pick any available date and time, then tap “Confirm Selection.” Each slot is 15 minutes.",
    },
    {
      id: "request-appointment",
      target: '[data-tour="tour-request-appointment"]',
      placement: "top",
      advanceOn: "next",
      title: "Almost done",
      content: isGuest
        ? "Add a short reason for your visit, then tap “Request Appointment.” Since you're browsing as a guest, we'll first ask you to quickly verify your email — then you'll continue to secure payment to confirm your booking."
        : "Add a short reason for your visit, then tap “Request Appointment.” You'll be taken to a secure payment page to confirm your booking — nothing is charged until then.",
    },
  ];
}