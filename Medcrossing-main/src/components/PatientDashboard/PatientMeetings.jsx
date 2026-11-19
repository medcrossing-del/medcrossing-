import React, { useState, useEffect } from "react";
import Image from "next/image";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faCalendar,
  faClock,
  faVideoCamera,
  faUser,
  faDollarSign,
  faCalendarTimes,
  faCalendarCheck,
} from "@fortawesome/free-solid-svg-icons";
import { getAppointmentsByPatient, getDoctorById } from "../../lib/firestore";
import { useNotifications } from "../../contexts/NotificationContext";
import { updateExpiredMeetings, getExpiredMeetings, isMeetingActive, isMeetingExpired } from "../../lib/expiredMeetings";
import { 
  checkMeetingAuthorization, 
  getMeetingRuntimeStatus,
  initiateMeetingAutoTermination, 
  logMeetingAccess,
  formatRemainingMeetingTime,
  getMeetingWarningThresholdSeconds,
  getMeetingDuration,
} from "../../lib/meetingRestrictions";
import DoctorAppointmentBooking from "../DoctorProfile/DoctorAppointmentBooking";

// Helper function to get doctor initials for placeholder
const getDoctorInitials = (doctorName, firstName, lastName) => {
  if (firstName && lastName) {
    return (firstName.charAt(0) + lastName.charAt(0)).toUpperCase();
  }
  if (doctorName) {
    // Remove "Dr." prefix if present
    const cleanName = doctorName.replace(/^Dr\.?\s*/i, "");
    const parts = cleanName.split(" ").filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
    }
    return (parts[0]?.charAt(0) || "D").toUpperCase() + "R";
  }
  return "DR";
};

// Helper function to check if profile image is valid (not a dummy/stock image)
const isValidProfileImage = (imageUrl) => {
  if (!imageUrl || imageUrl.trim() === "") return false;
  const dummyImagePatterns = [
    "randomuser.me", "placeholder.com", "placehold.it", "via.placeholder",
    "picsum.photos", "unsplash.com/photos", "images.unsplash.com", "pravatar.cc",
    "ui-avatars.com", "robohash.org", "cloudflare-ipfs.com",
    "/images/doctor.svg", "/images/doctor1.svg", "/images/doctor2.svg",
    "/images/doctor3.svg", "/images/doctor4.svg", "/images/doctor5.svg",
    "/images/doctor6.svg", "/images/doctor7.svg",
    "default-doctor", "dummy", "placeholder", "stock-photo", "sample-doctor",
  ];
  const lowerUrl = imageUrl.toLowerCase();
  return !dummyImagePatterns.some(pattern => lowerUrl.includes(pattern));
};

// Professional placeholder component for doctor image
const DoctorImagePlaceholder = ({ name, firstName, lastName, size = 60 }) => (
  <div
    style={{
      width: `${size}px`,
      height: `${size}px`,
      borderRadius: size > 80 ? "12px" : "50%",
      background: "linear-gradient(135deg, #912427 0%, #B22222 100%)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      flexShrink: 0,
    }}
  >
    <span
      style={{
        fontSize: `${Math.floor(size / 2.5)}px`,
        fontWeight: "bold",
        color: "#ffffff",
        fontFamily: "Gilroy-Bold, sans-serif",
        textShadow: "0 1px 2px rgba(0,0,0,0.2)",
      }}
    >
      {getDoctorInitials(name, firstName, lastName)}
    </span>
  </div>
);

const PatientMeetings = ({ styles }) => {
  const [appointments, setAppointments] = useState([]);
  const [expiredMeetings, setExpiredMeetings] = useState([]);
  const [completedMeetings, setCompletedMeetings] = useState([]);
  const [activeTab, setActiveTab] = useState("active"); // "active", "completed", or "expired"
  const [loading, setLoading] = useState(true);
  const [mounted, setMounted] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [isTablet, setIsTablet] = useState(false);
  const [meetingRuntime, setMeetingRuntime] = useState({});
  const [rescheduleModal, setRescheduleModal] = useState({
    open: false,
    appointmentId: "",
    doctorName: "",
    doctorId: "",
    doctorData: null,
    isVipDoctor: false,
    originalTimezone: "Asia/Karachi",
    date: "",
    time: "",
  });
  const [rescheduleSubmitting, setRescheduleSubmitting] = useState(false);
  const { showSuccess, showError, showWarning } = useNotifications();
  const runtimeIntervalsRef = React.useRef({});

  const toInputTime = (timeValue) => {
    const raw = String(timeValue || "").trim().toUpperCase();
    if (!raw) return "";

    if (/^\d{2}:\d{2}$/.test(raw)) {
      return raw;
    }

    const match = raw.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/);
    if (!match) return "";

    let hours = Number(match[1]);
    const minutes = match[2];
    const period = match[3];

    if (period === "PM" && hours !== 12) hours += 12;
    if (period === "AM" && hours === 12) hours = 0;

    return `${String(hours).padStart(2, "0")}:${minutes}`;
  };

  const toTwelveHourTime = (timeValue) => {
    const raw = String(timeValue || "").trim();
    if (!raw) return "";

    const match24 = raw.match(/^(\d{1,2}):(\d{2})$/);
    if (!match24) return raw.toUpperCase();

    let hours = Number(match24[1]);
    const minutes = match24[2];
    const period = hours >= 12 ? "PM" : "AM";
    hours = hours % 12;
    if (hours === 0) hours = 12;
    return `${hours}:${minutes} ${period}`;
  };

  const resolveMeetingOutcomeType = (meeting) => {
    const explicitOutcome = String(meeting?.participationOutcome || "").trim().toLowerCase();
    if (explicitOutcome) return explicitOutcome;

    const rawStatus = String(meeting?.status || "").trim().toLowerCase();
    if (rawStatus === "doctor_no_show") return "doctor_no_show";
    if (Boolean(meeting?.patientNoShow)) return "patient_no_show";
    if (Boolean(meeting?.doctorNoShow) && !Boolean(meeting?.patientNoShow)) return "doctor_no_show";
    return "";
  };

  const decorateMeetingRecord = (meeting) => {
    const rawStatus = String(meeting?.status || "confirmed").trim().toLowerCase();
    const meetingOutcome = resolveMeetingOutcomeType(meeting);
    const uiStatus = rawStatus === "doctor_no_show" ? "expired" : rawStatus;

    const defaultPatientNotice =
      meetingOutcome === "doctor_no_show"
        ? "Doctor did not join the meeting. You can reschedule this appointment at no additional cost."
        : meetingOutcome === "patient_no_show"
          ? "You did not join the meeting. This appointment expired and is not eligible for refund."
          : uiStatus === "expired"
            ? "This appointment has expired."
            : "";

    return {
      ...meeting,
      status: uiStatus,
      rawStatus,
      meetingOutcome,
      rescheduleEligible: Boolean(meeting?.rescheduleEligible || meetingOutcome === "doctor_no_show"),
      refundPolicy: String(meeting?.refundPolicy || "").trim().toLowerCase(),
      patientNotice: String(meeting?.patientNotice || defaultPatientNotice),
      doctorNotice: String(meeting?.doctorNotice || ""),
      doctorNoShow: Boolean(meeting?.doctorNoShow || meetingOutcome === "doctor_no_show"),
      patientNoShow: Boolean(meeting?.patientNoShow || meetingOutcome === "patient_no_show"),
    };
  };

  const resolveDoctorRescheduleContext = (meeting) => {
    const appointmentData = meeting?.appointmentData || {};
    const doctorId = String(appointmentData?.doctorId || meeting?.doctorId || "").trim();
    const normalizedDoctorName = String(
      meeting?.doctorName || appointmentData?.doctorName || "",
    )
      .replace(/^Dr\.?\s*/i, "")
      .trim();
    const doctorNameParts = normalizedDoctorName.split(" ").filter(Boolean);

    const firstName =
      String(
        meeting?.doctorFirstName ||
          appointmentData?.doctorFirstName ||
          doctorNameParts[0] ||
          "Doctor",
      ).trim() || "Doctor";
    const lastName =
      String(
        meeting?.doctorLastName ||
          appointmentData?.doctorLastName ||
          doctorNameParts.slice(1).join(" ") ||
          "",
      ).trim();

    const displayName = normalizedDoctorName
      ? `Dr. ${normalizedDoctorName}`
      : `Dr. ${firstName}${lastName ? ` ${lastName}` : ""}`;

    return {
      doctorId,
      doctorData: {
        id: doctorId,
        firstName,
        lastName,
        fullName: displayName,
        specialityDisplay:
          appointmentData?.specialty ||
          appointmentData?.specialityDisplay ||
          appointmentData?.specialization ||
          "",
      },
      isVipDoctor: Boolean(
        appointmentData?.isVipDoctor ||
          appointmentData?.vipDoctor ||
          appointmentData?.doctorType === "vip",
      ),
      originalTimezone:
        String(appointmentData?.originalTimezone || "").trim() ||
        "Asia/Karachi",
    };
  };

  const handleRescheduleSlotSelected = (slotData) => {
    const selectedDate = String(
      slotData?.selectedDate || slotData?.appointmentDate || "",
    ).trim();
    const selectedTime = String(
      slotData?.selectedTime || slotData?.appointmentTime || "",
    ).trim();

    setRescheduleModal((prev) => ({
      ...prev,
      date: selectedDate || prev.date,
      time: selectedTime ? toInputTime(selectedTime) : prev.time,
    }));
  };

  const openFreeRescheduleModal = (meeting) => {
    if (!meeting?.rescheduleEligible && meeting?.meetingOutcome !== "doctor_no_show") {
      showWarning(
        "Reschedule Not Available",
        "Free reschedule is only available when doctor missed the meeting.",
      );
      return;
    }

    const rescheduleContext = resolveDoctorRescheduleContext(meeting);
    if (!rescheduleContext.doctorId) {
      showError(
        "Doctor Availability Missing",
        "Unable to load doctor slots for this appointment. Please contact support.",
      );
      return;
    }

    setRescheduleModal({
      open: true,
      appointmentId: meeting.id,
      doctorName: meeting.doctorName || "Doctor",
      doctorId: rescheduleContext.doctorId,
      doctorData: rescheduleContext.doctorData,
      isVipDoctor: rescheduleContext.isVipDoctor,
      originalTimezone: rescheduleContext.originalTimezone,
      date: String(meeting.appointmentDate || ""),
      time: toInputTime(meeting.appointmentTime || meeting.time),
    });
  };

  const closeRescheduleModal = () => {
    if (rescheduleSubmitting) return;
    setRescheduleModal({
      open: false,
      appointmentId: "",
      doctorName: "",
      doctorId: "",
      doctorData: null,
      isVipDoctor: false,
      originalTimezone: "Asia/Karachi",
      date: "",
      time: "",
    });
  };

  const submitFreeReschedule = async () => {
    if (!rescheduleModal.doctorId) {
      showError(
        "Doctor Availability Missing",
        "Unable to verify doctor schedule for this reschedule request.",
      );
      return;
    }

    if (!rescheduleModal.appointmentId || !rescheduleModal.date || !rescheduleModal.time) {
      showWarning("Missing Details", "Please select a date and time for rescheduling.");
      return;
    }

    const userData = localStorage.getItem("userData");
    if (!userData) {
      showError("Authentication Error", "Please login again to continue.");
      return;
    }

    const selectedDateTime = new Date(`${rescheduleModal.date}T${rescheduleModal.time}:00`);
    if (Number.isNaN(selectedDateTime.getTime())) {
      showError("Invalid Schedule", "Please choose a valid date and time.");
      return;
    }

    setRescheduleSubmitting(true);

    try {
      const user = JSON.parse(userData);
      const response = await fetch("/api/appointments/reschedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          appointmentId: rescheduleModal.appointmentId,
          actorEmail: user.email,
          actorType: "patient",
          newAppointmentDate: rescheduleModal.date,
          newAppointmentTime: toTwelveHourTime(rescheduleModal.time),
          originalTimezone: rescheduleModal.originalTimezone || "Asia/Karachi",
        }),
      });

      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload?.ok) {
        showError(
          "Reschedule Failed",
          payload?.reason || "Unable to reschedule appointment right now.",
        );
        return;
      }

      showSuccess(
        "Rescheduled Successfully",
        `Your appointment with ${rescheduleModal.doctorName} has been rescheduled with no additional payment.`,
      );

      closeRescheduleModal();
      setTimeout(() => {
        window.location.reload();
      }, 600);
    } catch (error) {
      console.error("Free reschedule error:", error);
      showError("Reschedule Failed", "Something went wrong while rescheduling.");
    } finally {
      setRescheduleSubmitting(false);
    }
  };

  const clearMeetingRuntime = React.useCallback((appointmentId) => {
    const runtime = runtimeIntervalsRef.current[appointmentId];
    if (runtime?.countdown) clearInterval(runtime.countdown);
    if (runtime?.heartbeat) clearInterval(runtime.heartbeat);
    if (runtime?.termination) clearTimeout(runtime.termination);
    delete runtimeIntervalsRef.current[appointmentId];
  }, []);

  useEffect(() => {
    return () => {
      Object.keys(runtimeIntervalsRef.current).forEach((appointmentId) => {
        clearMeetingRuntime(appointmentId);
      });
    };
  }, [clearMeetingRuntime]);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Check screen size
  useEffect(() => {
    const checkScreenSize = () => {
      const width = window.innerWidth;
      setIsMobile(width < 768);
      setIsTablet(width >= 768 && width < 1024);
    };

    checkScreenSize();
    window.addEventListener("resize", checkScreenSize);
    return () => window.removeEventListener("resize", checkScreenSize);
  }, []);

  useEffect(() => {
    const fetchMeetings = async () => {
      try {
        if (typeof window === "undefined") {
          setLoading(false);
          return;
        }

        const userData = localStorage.getItem("userData");
        if (!userData) {
          setLoading(false);
          return;
        }

        const user = JSON.parse(userData);
        const userEmail = user.email;

        // First, update any expired meetings
        await updateExpiredMeetings(userEmail);

        // Fetch all appointments for this patient
        const appointmentsResult = await getAppointmentsByPatient(userEmail);

        if (appointmentsResult.success) {
          // Filter to only include active meetings (not expired, cancelled, or completed)
          const activeMeetingsOnly = appointmentsResult.appointments.filter((appointment) => {
            const status = String(appointment.status || "").trim().toLowerCase();
            const outcome = String(appointment.participationOutcome || "").trim().toLowerCase();
            return (
              (appointment.meetLink || appointment.eventUrl) &&
              status !== "cancelled" &&
              status !== "completed" &&
              status !== "expired" &&
              status !== "doctor_no_show" &&
              outcome !== "doctor_no_show" &&
              outcome !== "patient_no_show"
            );
          });


          // Filter to only include completed meetings
          const completedMeetingsOnly = appointmentsResult.appointments.filter((appointment) => {
            const status = String(appointment.status || "").trim().toLowerCase();
            return (appointment.meetLink || appointment.eventUrl) && status === "completed";
          });

          // Filter to only include expired meetings
          const expiredMeetingsOnly = appointmentsResult.appointments.filter((appointment) => {
            const status = String(appointment.status || "").trim().toLowerCase();
            const outcome = String(appointment.participationOutcome || "").trim().toLowerCase();
            return (
              (appointment.meetLink || appointment.eventUrl) &&
              (status === "expired" ||
                status === "doctor_no_show" ||
                outcome === "doctor_no_show" ||
                outcome === "patient_no_show" ||
                outcome === "both_absent")
            );
          });


          // Process each active meeting to get doctor details and format data
          const activeMeetingsWithDoctors = await Promise.all(
            activeMeetingsOnly.map(async (meeting) => {
              try {
                const doctorResult = await getDoctorById(meeting.doctorId);
                const doctor = doctorResult.success
                  ? doctorResult.doctor
                  : null;

                // Format date properly
                let formattedDate;
                if (
                  meeting.appointmentDate &&
                  meeting.appointmentDate !== "unknown"
                ) {
                  try {
                    const appointmentDate = new Date(
                      meeting.appointmentDate,
                    );
                    if (!isNaN(appointmentDate.getTime())) {
                      formattedDate = appointmentDate.toLocaleDateString(
                        "en-US",
                        {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        },
                      );
                    } else {
                      throw new Error("Invalid appointment date");
                    }
                  } catch (dateError) {
                    formattedDate = new Date(
                      meeting.createdAt,
                    ).toLocaleDateString("en-US", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    });
                  }
                } else {
                  formattedDate = new Date(
                    meeting.createdAt,
                  ).toLocaleDateString("en-US", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  });
                }

                // Get appointment time
                const appointmentTime =
                  meeting.appointmentTime &&
                  meeting.appointmentTime !== "unknown"
                    ? meeting.appointmentTime
                    : "11:00 AM";

                // Get doctor name with fallbacks
                let doctorName = "Dr. Unknown";
                if (doctor) {
                  doctorName =
                    doctor.fullName ||
                    (doctor.firstName && doctor.lastName
                      ? `${doctor.firstName} ${doctor.lastName}`
                      : null) ||
                    doctor.name ||
                    `Dr. ${doctor.firstName || "Unknown"}`;
                  if (!doctorName.startsWith("Dr.")) {
                    doctorName = `Dr. ${doctorName}`;
                  }
                } else if (meeting.doctorName) {
                  doctorName = meeting.doctorName.startsWith("Dr.")
                    ? meeting.doctorName
                    : `Dr. ${meeting.doctorName}`;
                } else if (meeting.doctor) {
                  doctorName = meeting.doctor.startsWith("Dr.")
                    ? meeting.doctor
                    : `Dr. ${meeting.doctor}`;
                }

                return {
                  id:
                    meeting.id ||
                    meeting.appointmentId ||
                    meeting.paymentIntentId,
                  patientName: meeting.patientName || "Unknown Patient",
                  doctorName: doctor
                    ? `Dr. ${doctor.fullName || doctor.firstName + " " + doctor.lastName || doctor.name}`
                    : meeting.doctorName || "Dr. Unknown",
                  doctorImage: doctor?.profileImage || null,
                  doctorFirstName: doctor?.firstName || "",
                  doctorLastName: doctor?.lastName || "",
                  date: formattedDate,
                  time: appointmentTime,
                  startsAt: appointmentTime,
                  duration: meeting.duration || "15 Min",
                  amount: meeting.amount || 5000,
                  currency: meeting.currency || "usd",
                  meetLink: meeting.meetLink,
                  eventUrl: meeting.eventUrl,
                  status: meeting.status || "confirmed",
                  appointmentDate: meeting.appointmentDate,
                  appointmentTime: meeting.appointmentTime,
                  appointmentData: meeting,
                  isActive: isMeetingActive(meeting.appointmentDate, meeting.appointmentTime, meeting.duration, meeting),
                  isExpired: isMeetingExpired(meeting.appointmentDate, meeting.appointmentTime, meeting.duration, meeting)
                };
              } catch (error) {
                console.error(
                  "Error fetching doctor details for active meeting:",
                  meeting.id,
                  error,
                );

                // Return meeting with fallback data
                return {
                  id:
                    meeting.id ||
                    meeting.appointmentId ||
                    meeting.paymentIntentId,
                  patientName: meeting.patientName || "Unknown Patient",
                  doctorName:
                    meeting.doctorName || meeting.doctor || "Dr. Unknown",
                  doctorImage: null,
                  doctorFirstName: "",
                  doctorLastName: "",
                  date: new Date(
                    meeting.appointmentDate || meeting.createdAt,
                  ).toLocaleDateString("en-US", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  }),
                  time: meeting.appointmentTime || "11:00 AM",
                  startsAt: meeting.appointmentTime || "11:00 AM",
                  duration: meeting.duration || "15 Min",
                  amount: meeting.amount || 5000,
                  currency: meeting.currency || "usd",
                  meetLink: meeting.meetLink,
                  eventUrl: meeting.eventUrl,
                  status: meeting.status || "confirmed",
                  appointmentDate: meeting.appointmentDate,
                  appointmentTime: meeting.appointmentTime,
                  appointmentData: meeting,
                  isActive: isMeetingActive(meeting.appointmentDate, meeting.appointmentTime, meeting.duration, meeting),
                  isExpired: isMeetingExpired(meeting.appointmentDate, meeting.appointmentTime, meeting.duration, meeting)
                };
              }
            }),
          );

          // Process each expired meeting to get doctor details and format data
          const expiredMeetingsWithDoctors = await Promise.all(
            expiredMeetingsOnly.map(async (meeting) => {
              try {
                const doctorResult = await getDoctorById(meeting.doctorId);
                const doctor = doctorResult.success
                  ? doctorResult.doctor
                  : null;

                // Format date properly
                let formattedDate;
                if (
                  meeting.appointmentDate &&
                  meeting.appointmentDate !== "unknown"
                ) {
                  try {
                    const appointmentDate = new Date(
                      meeting.appointmentDate,
                    );
                    if (!isNaN(appointmentDate.getTime())) {
                      formattedDate = appointmentDate.toLocaleDateString(
                        "en-US",
                        {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        },
                      );
                    } else {
                      throw new Error("Invalid appointment date");
                    }
                  } catch (dateError) {
                    formattedDate = new Date(
                      meeting.createdAt,
                    ).toLocaleDateString("en-US", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    });
                  }
                } else {
                  formattedDate = new Date(
                    meeting.createdAt,
                  ).toLocaleDateString("en-US", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  });
                }

                // Get appointment time
                const appointmentTime =
                  meeting.appointmentTime &&
                  meeting.appointmentTime !== "unknown"
                    ? meeting.appointmentTime
                    : "11:00 AM";

                // Get doctor name with fallbacks
                let doctorName = "Dr. Unknown";
                if (doctor) {
                  doctorName =
                    doctor.fullName ||
                    (doctor.firstName && doctor.lastName
                      ? `${doctor.firstName} ${doctor.lastName}`
                      : null) ||
                    doctor.name ||
                    `Dr. ${doctor.firstName || "Unknown"}`;
                  if (!doctorName.startsWith("Dr.")) {
                    doctorName = `Dr. ${doctorName}`;
                  }
                } else if (meeting.doctorName) {
                  doctorName = meeting.doctorName.startsWith("Dr.")
                    ? meeting.doctorName
                    : `Dr. ${meeting.doctorName}`;
                } else if (meeting.doctor) {
                  doctorName = meeting.doctor.startsWith("Dr.")
                    ? meeting.doctor
                    : `Dr. ${meeting.doctor}`;
                }

                return {
                  id:
                    meeting.id ||
                    meeting.appointmentId ||
                    meeting.paymentIntentId,
                  patientName: meeting.patientName || "Unknown Patient",
                  doctorName: doctor
                    ? `Dr. ${doctor.fullName || doctor.firstName + " " + doctor.lastName || doctor.name}`
                    : meeting.doctorName || "Dr. Unknown",
                  doctorImage: doctor?.profileImage || null,
                  doctorFirstName: doctor?.firstName || "",
                  doctorLastName: doctor?.lastName || "",
                  date: formattedDate,
                  time: appointmentTime,
                  startsAt: appointmentTime,
                  duration: meeting.duration || "15 Min",
                  amount: meeting.amount || 5000,
                  currency: meeting.currency || "usd",
                  meetLink: meeting.meetLink,
                  eventUrl: meeting.eventUrl,
                  status: meeting.status || "confirmed",
                  appointmentDate: meeting.appointmentDate,
                  appointmentTime: meeting.appointmentTime,
                  appointmentData: meeting,
                  isActive: isMeetingActive(meeting.appointmentDate, meeting.appointmentTime, meeting.duration, meeting),
                  isExpired: isMeetingExpired(meeting.appointmentDate, meeting.appointmentTime, meeting.duration, meeting)
                };
              } catch (error) {
                console.error(
                  "Error fetching doctor details for expired meeting:",
                  meeting.id,
                  error,
                );

                // Return meeting with fallback data
                return {
                  id:
                    meeting.id ||
                    meeting.appointmentId ||
                    meeting.paymentIntentId,
                  patientName: meeting.patientName || "Unknown Patient",
                  doctorName:
                    meeting.doctorName || meeting.doctor || "Dr. Unknown",
                  doctorImage: null,
                  doctorFirstName: "",
                  doctorLastName: "",
                  date: new Date(
                    meeting.appointmentDate || meeting.createdAt,
                  ).toLocaleDateString("en-US", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  }),
                  time: meeting.appointmentTime || "11:00 AM",
                  startsAt: meeting.appointmentTime || "11:00 AM",
                  duration: meeting.duration || "15 Min",
                  amount: meeting.amount || 5000,
                  currency: meeting.currency || "usd",
                  meetLink: meeting.meetLink,
                  eventUrl: meeting.eventUrl,
                  status: meeting.status || "confirmed",
                  appointmentDate: meeting.appointmentDate,
                  appointmentTime: meeting.appointmentTime,
                  appointmentData: meeting,
                  isActive: isMeetingActive(meeting.appointmentDate, meeting.appointmentTime, meeting.duration, meeting),
                  isExpired: isMeetingExpired(meeting.appointmentDate, meeting.appointmentTime, meeting.duration, meeting)
                };
              }
            }),
          );

          // Process each completed meeting to get doctor details and format data
          const completedMeetingsWithDoctors = await Promise.all(
            completedMeetingsOnly.map(async (meeting) => {
              try {
                const doctorResult = await getDoctorById(meeting.doctorId);
                const doctor = doctorResult.success
                  ? doctorResult.doctor
                  : null;

                // Format date properly
                let formattedDate;
                if (
                  meeting.appointmentDate &&
                  meeting.appointmentDate !== "unknown"
                ) {
                  try {
                    const appointmentDate = new Date(
                      meeting.appointmentDate,
                    );
                    if (!isNaN(appointmentDate.getTime())) {
                      formattedDate = appointmentDate.toLocaleDateString(
                        "en-US",
                        {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        },
                      );
                    } else {
                      throw new Error("Invalid appointment date");
                    }
                  } catch (dateError) {
                    formattedDate = new Date(
                      meeting.createdAt,
                    ).toLocaleDateString("en-US", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    });
                  }
                } else {
                  formattedDate = new Date(
                    meeting.createdAt,
                  ).toLocaleDateString("en-US", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  });
                }

                // Get appointment time
                const appointmentTime =
                  meeting.appointmentTime &&
                  meeting.appointmentTime !== "unknown"
                    ? meeting.appointmentTime
                    : "11:00 AM";

                // Get doctor name with fallbacks
                let doctorName = "Dr. Unknown";
                if (doctor) {
                  doctorName =
                    doctor.fullName ||
                    (doctor.firstName && doctor.lastName
                      ? `${doctor.firstName} ${doctor.lastName}`
                      : null) ||
                    doctor.name ||
                    `Dr. ${doctor.firstName || "Unknown"}`;
                  if (!doctorName.startsWith("Dr.")) {
                    doctorName = `Dr. ${doctorName}`;
                  }
                } else if (meeting.doctorName) {
                  doctorName = meeting.doctorName.startsWith("Dr.")
                    ? meeting.doctorName
                    : `Dr. ${meeting.doctorName}`;
                } else if (meeting.doctor) {
                  doctorName = meeting.doctor.startsWith("Dr.")
                    ? meeting.doctor
                    : `Dr. ${meeting.doctor}`;
                }

                return {
                  id:
                    meeting.id ||
                    meeting.appointmentId ||
                    meeting.paymentIntentId,
                  patientName: meeting.patientName || "Unknown Patient",
                  doctorName: doctor
                    ? `Dr. ${doctor.fullName || doctor.firstName + " " + doctor.lastName || doctor.name}`
                    : meeting.doctorName || "Dr. Unknown",
                  doctorImage: doctor?.profileImage || null,
                  doctorFirstName: doctor?.firstName || "",
                  doctorLastName: doctor?.lastName || "",
                  date: formattedDate,
                  time: appointmentTime,
                  startsAt: appointmentTime,
                  duration: meeting.duration || "15 Min",
                  amount: meeting.amount || 5000,
                  currency: meeting.currency || "usd",
                  meetLink: meeting.meetLink,
                  eventUrl: meeting.eventUrl,
                  status: meeting.status || "completed",
                  appointmentDate: meeting.appointmentDate,
                  appointmentTime: meeting.appointmentTime,
                  isActive: false,
                  isExpired: false
                };
              } catch (error) {
                console.error(
                  "Error fetching doctor details for completed meeting:",
                  meeting.id,
                  error,
                );

                // Return meeting with fallback data
                return {
                  id:
                    meeting.id ||
                    meeting.appointmentId ||
                    meeting.paymentIntentId,
                  patientName: meeting.patientName || "Unknown Patient",
                  doctorName:
                    meeting.doctorName || meeting.doctor || "Dr. Unknown",
                  doctorImage: null,
                  doctorFirstName: "",
                  doctorLastName: "",
                  date: new Date(
                    meeting.appointmentDate || meeting.createdAt,
                  ).toLocaleDateString("en-US", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  }),
                  time: meeting.appointmentTime || "11:00 AM",
                  startsAt: meeting.appointmentTime || "11:00 AM",
                  duration: meeting.duration || "15 Min",
                  amount: meeting.amount || 5000,
                  currency: meeting.currency || "usd",
                  meetLink: meeting.meetLink,
                  eventUrl: meeting.eventUrl,
                  status: meeting.status || "completed",
                  appointmentDate: meeting.appointmentDate,
                  appointmentTime: meeting.appointmentTime,
                  isActive: false,
                  isExpired: false
                };
              }
            }),
          );


          setAppointments(activeMeetingsWithDoctors.map(decorateMeetingRecord));
          setCompletedMeetings(completedMeetingsWithDoctors.map(decorateMeetingRecord));
          setExpiredMeetings(expiredMeetingsWithDoctors.map(decorateMeetingRecord));
        } else {
          console.error("Failed to fetch meetings:", appointmentsResult.error);
          setAppointments([]);
          setCompletedMeetings([]);
          setExpiredMeetings([]);
        }
      } catch (error) {
        console.error("Error in fetchMeetings:", error);
        setAppointments([]);
        setCompletedMeetings([]);
        setExpiredMeetings([]);
      }

      setLoading(false);
    };

    if (mounted) {
      fetchMeetings();

      // Set up real-time monitoring for meeting expiration
      const intervalId = setInterval(async () => {

        const userData = localStorage.getItem("userData");
        if (userData) {
          const user = JSON.parse(userData);
          const expiredResult = await updateExpiredMeetings(user.email);

          if (expiredResult.success && expiredResult.expiredCount > 0) {
            // Refresh the meetings list if any meetings expired
            fetchMeetings();
          }
        }
      }, 30000); // Check every 30 seconds

      return () => clearInterval(intervalId);
    }
  }, [mounted]);

  const handleJoinMeeting = async (meetLink, eventUrl, doctorName, appointmentId) => {
    try {
      // Get current user email
      const userData = localStorage.getItem("userData");
      if (!userData) {
        showError("Authentication Error", "Please log in to join the meeting.");
        return;
      }

      const user = JSON.parse(userData);
      const userEmail = user.email;

      if (!appointmentId) {
        showError("Meeting Error", "Invalid appointment id.");
        return;
      }

      // Check meeting authorization from server
      const authResult = await checkMeetingAuthorization(
        appointmentId,
        userEmail,
        "patient",
      );

      if (!authResult.authorized) {
        showError("Access Denied", authResult.reason);
        await logMeetingAccess(appointmentId, userEmail, "patient", "unauthorized_attempt");
        return;
      }

      // Prefer meetLink over eventUrl
      const meetingUrl = authResult.secureMeetingUrl || meetLink || eventUrl;
      if (!meetingUrl || !authResult.secureMeetingUrl) {
        showError(
          "Meeting Link Not Available",
          "The meeting link is not available yet. Please try again later."
        );
        return;
      }

      // Log successful access
      await logMeetingAccess(appointmentId, userEmail, "patient", "join");


      // Open meeting in new window with restrictions
      window.open(meetingUrl, "_blank", "noopener,noreferrer,width=1200,height=800");

      clearMeetingRuntime(appointmentId);
      const warningThreshold = getMeetingWarningThresholdSeconds();
      const sessionDurationMinutes = Number(
        authResult.durationMinutes || getMeetingDuration(),
      );
      let remainingSeconds = Number(
        authResult.remainingSeconds || sessionDurationMinutes * 60,
      );
      let warningDisplayed = false;

      setMeetingRuntime((prev) => ({
        ...prev,
        [appointmentId]: {
          remainingSeconds,
          isEndingSoon: remainingSeconds <= warningThreshold,
          ended: false,
        },
      }));

      const countdown = setInterval(() => {
        remainingSeconds = Math.max(0, remainingSeconds - 1);

        if (!warningDisplayed && remainingSeconds > 0 && remainingSeconds <= warningThreshold) {
          warningDisplayed = true;
          showError(
            "Meeting Ending Soon",
            "Session will end in less than 3 minutes.",
          );
        }

        setMeetingRuntime((prev) => ({
          ...prev,
          [appointmentId]: {
            remainingSeconds,
            isEndingSoon: remainingSeconds <= warningThreshold,
            ended: remainingSeconds <= 0,
          },
        }));

        if (remainingSeconds <= 0) {
          clearMeetingRuntime(appointmentId);
        }
      }, 1000);

      const heartbeat = setInterval(async () => {
        const status = await getMeetingRuntimeStatus(
          appointmentId,
          userEmail,
          "patient",
          "heartbeat",
        );

        if (!status.ok) {
          return;
        }

        if (status.ended || !status.active) {
          clearMeetingRuntime(appointmentId);
          setMeetingRuntime((prev) => ({
            ...prev,
            [appointmentId]: {
              remainingSeconds: 0,
              isEndingSoon: true,
              ended: true,
            },
          }));
          showSuccess("Meeting Ended", "This meeting session has concluded.");
        }
      }, 30000);

      const terminationTimer = initiateMeetingAutoTermination(
        appointmentId,
        sessionDurationMinutes,
        userEmail,
        "patient",
        authResult.meetingEndsAt,
      );

      runtimeIntervalsRef.current[appointmentId] = {
        countdown,
        heartbeat,
        termination: terminationTimer,
      };

      showSuccess(
        "Joining Secure Meeting",
        `Opening secure ${sessionDurationMinutes}-minute Google Meet session with ${doctorName}. Meeting will auto-end at scheduled end time.`
      );

    } catch (error) {
      console.error("❌ Error joining meeting:", error);
      showError("Meeting Error", "Failed to join the meeting. Please try again.");
    }
  };

  const formatAmount = (amount, currency) => {
    const actualAmount = amount / 100; // Convert from cents
    if (currency && currency.toUpperCase() === "PKR") {
      return `Rs. ${Math.round(actualAmount * (280)).toLocaleString()}`;
    }
    return `$${actualAmount.toFixed(2)}`;
  };

  if (!mounted || loading) {
    return (
      <div
        style={{
          backgroundColor: "#ffffff",
          borderRadius: "16px",
          padding: isMobile ? "20px" : "30px",
          boxShadow: "0 4px 20px rgba(140, 24, 27, 0.1)",
          border: "1px solid #f0f0f0",
          textAlign: "center",
          margin: isMobile ? "10px" : "20px 0",
        }}
      >
        <div
          style={{
            backgroundColor: "#8C181B",
            color: "white",
            padding: isMobile ? "15px" : "20px",
            borderRadius: "12px",
            marginBottom: "20px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "12px",
            fontFamily: "Gilroy-Bold, sans-serif",
            fontSize: isMobile ? "16px" : "18px",
            fontWeight: "700",
          }}
        >
          <FontAwesomeIcon icon={faVideoCamera} />
          Loading Video Consultations...
        </div>
        <div style={{ 
          color: "#666", 
          fontFamily: "Gilroy-Medium, sans-serif",
          fontSize: "16px" 
        }}>
          Please wait while we fetch your scheduled meetings
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        backgroundColor: "#ffffff",
        borderRadius: "16px",
        padding: "0",
        boxShadow: "0 4px 20px rgba(140, 24, 27, 0.1)",
        border: "1px solid #f0f0f0",
        overflow: "hidden",
        margin: isMobile ? "10px" : "20px 0",
      }}
    >
      {/* Professional Header */}
      <div
        style={{
          backgroundColor: "#8C181B",
          color: "white",
          padding: isMobile ? "20px" : "25px 30px",
          display: "flex",
          flexDirection: isMobile ? "column" : "row",
          justifyContent: "space-between",
          alignItems: isMobile ? "flex-start" : "center",
          marginBottom: "30px",
          gap: isMobile ? "15px" : "0"
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "15px" }}>
          <div
            style={{
              backgroundColor: "rgba(255, 255, 255, 0.15)",
              padding: "12px",
              borderRadius: "12px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <FontAwesomeIcon 
              icon={faVideoCamera} 
              style={{ fontSize: isMobile ? "20px" : "24px" }} 
            />
          </div>
          <div>
            <h2
              style={{
                fontSize: isMobile ? "18px" : "22px",
                fontWeight: "700",
                margin: "0",
                fontFamily: "Gilroy-Bold, sans-serif",
                letterSpacing: "0.5px",
              }}
            >
              Video Consultations
            </h2>
            <p
              style={{
                fontSize: isMobile ? "13px" : "14px",
                margin: "4px 0 0 0",
                opacity: "0.9",
                fontFamily: "Gilroy-Medium, sans-serif",
              }}
            >
              Secure online meetings with your healthcare providers
            </p>
          </div>
        </div>

        {/* Tab Navigation */}
        <div style={{
          display: "flex",
          backgroundColor: "#f8f9fa",
          borderRadius: "12px",
          padding: "4px",
          gap: "4px",
          flexWrap: "wrap"
        }}>
          <button
            onClick={() => setActiveTab("active")}
            style={{
              padding: isMobile ? "8px 12px" : "10px 16px",
              borderRadius: "8px",
              border: "none",
              fontSize: isMobile ? "12px" : "14px",
              fontWeight: "600",
              cursor: "pointer",
              backgroundColor: activeTab === "active" ? "#8C181B" : "transparent",
              color: activeTab === "active" ? "white" : "#666",
              transition: "all 0.3s ease",
              display: "flex",
              alignItems: "center",
              gap: "6px"
            }}
          >
            <FontAwesomeIcon icon={faCalendarCheck} />
            Active ({appointments.length})
          </button>
          <button
            onClick={() => setActiveTab("completed")}
            style={{
              padding: isMobile ? "8px 12px" : "10px 16px",
              borderRadius: "8px",
              border: "none",
              fontSize: isMobile ? "12px" : "14px",
              fontWeight: "600",
              cursor: "pointer",
              backgroundColor: activeTab === "completed" ? "#8C181B" : "transparent",
              color: activeTab === "completed" ? "white" : "#666",
              transition: "all 0.3s ease",
              display: "flex",
              alignItems: "center",
              gap: "6px"
            }}
          >
            <FontAwesomeIcon icon={faCalendarCheck} />
            Completed ({completedMeetings.length})
          </button>
          <button
            onClick={() => setActiveTab("expired")}
            style={{
              padding: isMobile ? "8px 12px" : "10px 16px",
              borderRadius: "8px",
              border: "none",
              fontSize: isMobile ? "12px" : "14px",
              fontWeight: "600",
              cursor: "pointer",
              backgroundColor: activeTab === "expired" ? "#8C181B" : "transparent",
              color: activeTab === "expired" ? "white" : "#666",
              transition: "all 0.3s ease",
              display: "flex",
              alignItems: "center",
              gap: "6px"
            }}
          >
            <FontAwesomeIcon icon={faCalendarTimes} />
            Expired ({expiredMeetings.length})
          </button>
        </div>
      </div>

      {/* Content Area */}
      <div style={{ padding: isMobile ? "20px" : "30px" }}>
        {/* Meeting List */}
        {loading ? (
          <div
            style={{
              textAlign: "center",
              padding: "40px 20px",
            }}
          >
            <p
              style={{
                color: "#666",
                fontSize: "16px",
                ...(styles?.subheading || {}),
              }}
            >
              Loading meetings...
            </p>
          </div>
        ) : activeTab === "active" ? (
          appointments.length === 0 ? (
            <div
              style={{
                textAlign: "center",
                padding: isMobile ? "40px 20px" : "60px 40px",
                backgroundColor: "#f8f9fa",
                borderRadius: "16px",
                border: "2px dashed #ddd",
              }}
            >
              <FontAwesomeIcon
                icon={faVideoCamera}
                style={{
                  fontSize: "48px",
                  color: "#ddd",
                  marginBottom: "20px",
                }}
              />
              <h3
                style={{
                  fontSize: isMobile ? "18px" : "20px",
                  marginBottom: "10px",
                  fontWeight: "600",
                  color: "#666",
                  fontFamily: "Gilroy-Bold, sans-serif",
                }}
              >
                No active video consultations
              </h3>
              <p
                style={{
                  fontSize: isMobile ? "14px" : "16px",
                  color: "#999",
                  fontFamily: "Gilroy-Medium, sans-serif",
                }}
              >
                Your upcoming video meetings will appear here
              </p>
            </div>
          ) : (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: isMobile ? "20px" : "25px",
              }}
            >
              {appointments.map((meeting, index) => (
                <div
                  key={meeting.id}
                  style={{
                    backgroundColor: "#fff",
                    border: "2px solid #f1f3f4",
                    borderRadius: "20px",
                    padding: isMobile ? "20px" : "30px",
                    boxShadow: "0 8px 24px rgba(0,0,0,0.08)",
                    transition: "all 0.3s ease",
                    position: "relative",
                    overflow: "hidden",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.boxShadow =
                      "0 12px 32px rgba(0,0,0,0.12)";
                    e.currentTarget.style.transform = "translateY(-2px)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.boxShadow =
                      "0 8px 24px rgba(0,0,0,0.08)";
                    e.currentTarget.style.transform = "translateY(0)";
                  }}
                >
                  {/* Status Indicator */}
                  <div
                    style={{
                      position: "absolute",
                      top: "0",
                      right: "0",
                      backgroundColor: meeting.status === "scheduled" ? "#28a745" : meeting.isExpired ? "#dc3545" : "#ffc107",
                      color: "white",
                      padding: "6px 12px",
                      borderRadius: "0 16px 0 12px",
                      fontSize: "11px",
                      fontWeight: "700",
                      fontFamily: "Gilroy-Bold, sans-serif",
                      textTransform: "uppercase",
                      letterSpacing: "0.5px",
                    }}
                  >
                    {meeting.isExpired ? "Expired" : meeting.status}
                  </div>

                  <div
                    style={{
                      display: "flex",
                      flexDirection: isMobile ? "column" : "row",
                      gap: isMobile ? "20px" : "25px",
                      alignItems: isMobile ? "flex-start" : "center",
                    }}
                  >
                    {/* Doctor Image & Info */}
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "20px",
                        flex: "1",
                      }}
                    >
                      <div
                        style={{
                          width: isMobile ? "70px" : "85px",
                          height: isMobile ? "70px" : "85px",
                          borderRadius: "16px",
                          overflow: "hidden",
                          border: "3px solid #8C181B",
                          boxShadow: "0 4px 12px rgba(140, 24, 27, 0.2)",
                          flexShrink: 0,
                        }}
                      >
                        {isValidProfileImage(meeting.doctorImage) ? (
                          <Image
                            src={meeting.doctorImage}
                            alt={meeting.doctorName}
                            width={85}
                            height={85}
                            style={{
                              width: "100%",
                              height: "100%",
                              objectFit: "cover",
                            }}
                          />
                        ) : (
                          <DoctorImagePlaceholder 
                            name={meeting.doctorName}
                            firstName={meeting.doctorFirstName}
                            lastName={meeting.doctorLastName}
                            size={isMobile ? 70 : 85}
                          />
                        )}
                      </div>
                      <div style={{ flex: "1" }}>
                        <h3
                          style={{
                            fontSize: isMobile ? "17px" : "20px",
                            fontWeight: "700",
                            color: "#2c3e50",
                            margin: "0 0 6px 0",
                            fontFamily: "Gilroy-Bold, sans-serif",
                          }}
                        >
                          {meeting.doctorName}
                        </h3>
                        <p
                          style={{
                            fontSize: isMobile ? "14px" : "15px",
                            color: "#8C181B",
                            margin: "0 0 8px 0",
                            fontWeight: "600",
                            fontFamily: "Gilroy-Medium, sans-serif",
                          }}
                        >
                          {meeting.specialty}
                        </p>
                        <div
                          style={{
                            display: "flex",
                            flexWrap: "wrap",
                            gap: "12px",
                            fontSize: "13px",
                            color: "#666",
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                            <FontAwesomeIcon icon={faCalendar} style={{ color: "#8C181B" }} />
                            <span style={{ fontFamily: "Gilroy-Medium, sans-serif" }}>
                              {meeting.date}
                            </span>
                          </div>
                          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                            <FontAwesomeIcon icon={faClock} style={{ color: "#8C181B" }} />
                            <span style={{ fontFamily: "Gilroy-Medium, sans-serif" }}>
                              {meeting.time}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Meeting Details Cards */}
                    <div
                      style={{
                        display: "flex",
                        flexDirection: isMobile ? "row" : "column",
                        gap: "12px",
                        alignItems: "center",
                      }}
                    >
                      <div
                        style={{
                          backgroundColor: "#f8f9fa",
                          padding: "10px 16px",
                          borderRadius: "10px",
                          textAlign: "center",
                          border: "1px solid #e9ecef",
                          minWidth: "90px",
                        }}
                      >
                        <div
                          style={{
                            fontSize: "11px",
                            color: "#666",
                            marginBottom: "4px",
                            fontFamily: "Gilroy-Medium, sans-serif",
                            textTransform: "uppercase",
                            letterSpacing: "0.5px",
                          }}
                        >
                          Duration
                        </div>
                        <div
                          style={{
                            fontSize: "14px",
                            fontWeight: "700",
                            color: "#333",
                            fontFamily: "Gilroy-Bold, sans-serif",
                          }}
                        >
                          {meetingRuntime[meeting.id]?.ended
                            ? "Ended"
                            : meetingRuntime[meeting.id]?.remainingSeconds > 0
                              ? formatRemainingMeetingTime(meetingRuntime[meeting.id].remainingSeconds)
                              : meeting.duration}
                        </div>
                        {meetingRuntime[meeting.id]?.isEndingSoon && !meetingRuntime[meeting.id]?.ended && (
                          <div style={{ fontSize: "10px", color: "#8C181B", marginTop: "4px", fontWeight: "700" }}>
                            Ending soon
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Join Meeting Button */}
                    <div
                      style={{
                        display: "flex",
                        justifyContent: isMobile ? "stretch" : "center",
                        alignItems: "center",
                      }}
                    >
                      <button
                        onClick={() =>
                          handleJoinMeeting(
                            meeting.meetLink,
                            meeting.eventUrl,
                            meeting.doctorName,
                            meeting.id
                          )
                        }
                        disabled={(!meeting.meetLink && !meeting.eventUrl) || meeting.isExpired || meetingRuntime[meeting.id]?.ended}
                        style={{
                          background: meeting.meetLink || meeting.eventUrl
                            ? "linear-gradient(135deg, #8C181B 0%, #a01f23 100%)"
                            : "#6c757d",
                          color: "white",
                          border: "none",
                          borderRadius: "12px",
                          padding: isMobile ? "14px 24px" : "16px 28px",
                          fontSize: isMobile ? "14px" : "15px",
                          fontWeight: "700",
                          fontFamily: "Gilroy-Bold, sans-serif",
                          cursor: meeting.meetLink || meeting.eventUrl ? "pointer" : "not-allowed",
                          transition: "all 0.3s ease",
                          display: "flex",
                          alignItems: "center",
                          gap: "10px",
                          width: isMobile ? "100%" : "auto",
                          justifyContent: "center",
                          boxShadow: meeting.meetLink || meeting.eventUrl
                            ? "0 4px 15px rgba(140, 24, 27, 0.3)"
                            : "0 2px 8px rgba(108, 117, 125, 0.3)",
                          textTransform: "uppercase",
                          letterSpacing: "0.5px",
                          opacity: meeting.meetLink || meeting.eventUrl ? 1 : 0.6,
                        }}
                        onMouseEnter={(e) => {
                          if (meeting.meetLink || meeting.eventUrl) {
                            e.target.style.transform = "translateY(-2px)";
                            e.target.style.boxShadow = "0 6px 20px rgba(140, 24, 27, 0.4)";
                          }
                        }}
                        onMouseLeave={(e) => {
                          if (meeting.meetLink || meeting.eventUrl) {
                            e.target.style.transform = "translateY(0)";
                            e.target.style.boxShadow = "0 4px 15px rgba(140, 24, 27, 0.3)";
                          }
                        }}
                      >
                        <FontAwesomeIcon icon={faVideoCamera} />
                          {meetingRuntime[meeting.id]?.ended
                            ? "Session Ended"
                            : (meeting.meetLink || meeting.eventUrl)
                              ? "Join Now"
                              : "Link Pending"}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : activeTab === "completed" ? (
          // Completed Meetings Tab
          completedMeetings.length === 0 ? (
            <div
              style={{
                textAlign: "center",
                padding: isMobile ? "40px 20px" : "60px 40px",
                backgroundColor: "#f8f9fa",
                borderRadius: "16px",
                border: "2px dashed #ddd",
              }}
            >
              <FontAwesomeIcon
                icon={faVideoCamera}
                style={{
                  fontSize: "48px",
                  color: "#ddd",
                  marginBottom: "20px",
                }}
              />
              <h3
                style={{
                  fontSize: isMobile ? "18px" : "20px",
                  marginBottom: "10px",
                  fontWeight: "600",
                  color: "#666",
                  fontFamily: "Gilroy-Bold, sans-serif",
                }}
              >
                No completed video consultations
              </h3>
              <p
                style={{
                  fontSize: isMobile ? "14px" : "16px",
                  color: "#999",
                  fontFamily: "Gilroy-Medium, sans-serif",
                }}
              >
                Your completed video meetings will appear here
              </p>
            </div>
          ) : (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: isMobile ? "20px" : "25px",
              }}
            >
              {completedMeetings.map((meeting, index) => (
                <div
                  key={meeting.id}
                  style={{
                    backgroundColor: "#f0f8f0",
                    border: "2px solid #4caf50",
                    borderRadius: "20px",
                    padding: isMobile ? "20px" : "30px",
                    boxShadow: "0 8px 24px rgba(76, 175, 80, 0.15)",
                    transition: "all 0.3s ease",
                    position: "relative",
                    overflow: "hidden",
                  }}
                >
                  {/* Status Indicator */}
                  <div
                    style={{
                      position: "absolute",
                      top: "0",
                      right: "0",
                      backgroundColor: "#4caf50",
                      color: "white",
                      padding: "6px 12px",
                      borderRadius: "0 16px 0 12px",
                      fontSize: "11px",
                      fontWeight: "700",
                      fontFamily: "Gilroy-Bold, sans-serif",
                      textTransform: "uppercase",
                      letterSpacing: "0.5px",
                    }}
                  >
                    Completed
                  </div>

                  <div
                    style={{
                      display: "flex",
                      flexDirection: isMobile ? "column" : "row",
                      gap: isMobile ? "20px" : "25px",
                      alignItems: isMobile ? "flex-start" : "center",
                    }}
                  >
                    {/* Doctor Image & Info */}
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "20px",
                        flex: "1",
                      }}
                    >
                      <div
                        style={{
                          width: isMobile ? "70px" : "85px",
                          height: isMobile ? "70px" : "85px",
                          borderRadius: "16px",
                          overflow: "hidden",
                          border: "3px solid #4caf50",
                          boxShadow: "0 4px 12px rgba(76, 175, 80, 0.3)",
                          flexShrink: 0,
                        }}
                      >
                        {isValidProfileImage(meeting.doctorImage) ? (
                          <Image
                            src={meeting.doctorImage}
                            alt={meeting.doctorName}
                            width={85}
                            height={85}
                            style={{
                              width: "100%",
                              height: "100%",
                              objectFit: "cover",
                            }}
                          />
                        ) : (
                          <DoctorImagePlaceholder 
                            name={meeting.doctorName}
                            firstName={meeting.doctorFirstName}
                            lastName={meeting.doctorLastName}
                            size={isMobile ? 70 : 85}
                          />
                        )}
                      </div>
                      <div style={{ flex: "1" }}>
                        <h3
                          style={{
                            fontSize: isMobile ? "17px" : "20px",
                            fontWeight: "700",
                            color: "#2c3e50",
                            margin: "0 0 6px 0",
                            fontFamily: "Gilroy-Bold, sans-serif",
                          }}
                        >
                          {meeting.doctorName}
                        </h3>
                        <p
                          style={{
                            fontSize: isMobile ? "14px" : "15px",
                            color: "#4caf50",
                            margin: "0 0 8px 0",
                            fontWeight: "600",
                            fontFamily: "Gilroy-Medium, sans-serif",
                          }}
                        >
                          {meeting.specialty}
                        </p>
                        <div
                          style={{
                            display: "flex",
                            flexWrap: "wrap",
                            gap: "12px",
                            fontSize: "13px",
                            color: "#666",
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                            <FontAwesomeIcon icon={faCalendar} style={{ color: "#4caf50" }} />
                            <span style={{ fontFamily: "Gilroy-Medium, sans-serif" }}>
                              {meeting.date}
                            </span>
                          </div>
                          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                            <FontAwesomeIcon icon={faClock} style={{ color: "#4caf50" }} />
                            <span style={{ fontFamily: "Gilroy-Medium, sans-serif" }}>
                              {meeting.time}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Meeting Details Cards */}
                    <div
                      style={{
                        display: "flex",
                        flexDirection: isMobile ? "row" : "column",
                        gap: "12px",
                        alignItems: "center",
                      }}
                    >
                      <div
                        style={{
                          backgroundColor: "#c8e6c9",
                          padding: "10px 16px",
                          borderRadius: "10px",
                          textAlign: "center",
                          border: "1px solid #a5d6a7",
                          minWidth: "90px",
                        }}
                      >
                        <div
                          style={{
                            fontSize: "11px",
                            color: "#2e7d32",
                            marginBottom: "4px",
                            fontFamily: "Gilroy-Medium, sans-serif",
                            textTransform: "uppercase",
                            letterSpacing: "0.5px",
                          }}
                        >
                          Duration
                        </div>
                        <div
                          style={{
                            fontSize: "14px",
                            fontWeight: "700",
                            color: "#333",
                            fontFamily: "Gilroy-Bold, sans-serif",
                          }}
                        >
                          {meeting.duration}
                        </div>
                      </div>
                    </div>

                    {/* Completed Status */}
                    <div
                      style={{
                        display: "flex",
                        justifyContent: isMobile ? "stretch" : "center",
                        alignItems: "center",
                      }}
                    >
                      <div
                        style={{
                          background: "#4caf50",
                          color: "white",
                          border: "none",
                          borderRadius: "12px",
                          padding: isMobile ? "14px 24px" : "16px 28px",
                          fontSize: isMobile ? "14px" : "15px",
                          fontWeight: "700",
                          fontFamily: "Gilroy-Bold, sans-serif",
                          display: "flex",
                          alignItems: "center",
                          gap: "10px",
                          width: isMobile ? "100%" : "auto",
                          justifyContent: "center",
                          boxShadow: "0 4px 15px rgba(76, 175, 80, 0.3)",
                          textTransform: "uppercase",
                          letterSpacing: "0.5px",
                        }}
                      >
                        <FontAwesomeIcon icon={faCalendarCheck} />
                        Completed
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : (
          // Expired Meetings Tab
          expiredMeetings.length === 0 ? (
            <div
              style={{
                textAlign: "center",
                padding: isMobile ? "40px 20px" : "60px 40px",
                backgroundColor: "#f8f9fa",
                borderRadius: "16px",
                border: "2px dashed #ddd",
              }}
            >
              <FontAwesomeIcon
                icon={faVideoCamera}
                style={{
                  fontSize: "48px",
                  color: "#ddd",
                  marginBottom: "20px",
                }}
              />
              <h3
                style={{
                  fontSize: isMobile ? "18px" : "20px",
                  marginBottom: "10px",
                  fontWeight: "600",
                  color: "#666",
                  fontFamily: "Gilroy-Bold, sans-serif",
                }}
              >
                No expired video consultations
              </h3>
              <p
                style={{
                  fontSize: isMobile ? "14px" : "16px",
                  color: "#999",
                  fontFamily: "Gilroy-Medium, sans-serif",
                }}
              >
                Your expired video meetings will appear here
              </p>
            </div>
          ) : (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: isMobile ? "20px" : "25px",
              }}
            >
              {expiredMeetings.map((meeting, index) => {
                const isDoctorNoShow =
                  meeting.meetingOutcome === "doctor_no_show" ||
                  meeting.rawStatus === "doctor_no_show" ||
                  (meeting.doctorNoShow && !meeting.patientNoShow);
                const isPatientNoShow =
                  meeting.meetingOutcome === "patient_no_show" ||
                  meeting.patientNoShow;

                const statusLabel = isDoctorNoShow
                  ? "Doctor Missed"
                  : isPatientNoShow
                    ? "No Show"
                    : "Expired";
                const statusColor = isDoctorNoShow
                  ? "#c77d00"
                  : isPatientNoShow
                    ? "#b42318"
                    : "#6c757d";
                const statusBg = isDoctorNoShow
                  ? "#fff4db"
                  : isPatientNoShow
                    ? "#fee4e2"
                    : "#e2e3e5";
                const statusBorder = isDoctorNoShow
                  ? "#ffe8ad"
                  : isPatientNoShow
                    ? "#fecdc9"
                    : "#d6d8db";

                const patientMessage =
                  meeting.patientNotice ||
                  (isDoctorNoShow
                    ? "Doctor did not join the meeting. You can reschedule this appointment at no additional cost."
                    : isPatientNoShow
                      ? "You did not join the meeting. This appointment expired and is not eligible for refund."
                      : "This appointment has expired.");

                return (
                <div
                  key={meeting.id}
                  style={{
                    backgroundColor: "#fdfdfd",
                    border: "2px solid #e0e0e0",
                    borderRadius: "20px",
                    padding: isMobile ? "20px" : "30px",
                    boxShadow: "0 4px 16px rgba(0,0,0,0.06)",
                    transition: "all 0.3s ease",
                    position: "relative",
                    overflow: "hidden",
                    opacity: "0.85"
                  }}
                >
                  {/* Status Indicator */}
                  <div
                    style={{
                      position: "absolute",
                      top: "0",
                      right: "0",
                      backgroundColor: statusBg,
                      color: statusColor,
                      border: `1px solid ${statusBorder}`,
                      padding: "6px 12px",
                      borderRadius: "0 16px 0 12px",
                      fontSize: "11px",
                      fontWeight: "700",
                      fontFamily: "Gilroy-Bold, sans-serif",
                      textTransform: "uppercase",
                      letterSpacing: "0.5px",
                    }}
                  >
                    {statusLabel}
                  </div>

                  <div
                    style={{
                      display: "flex",
                      flexDirection: isMobile ? "column" : "row",
                      gap: isMobile ? "20px" : "25px",
                      alignItems: isMobile ? "flex-start" : "center",
                    }}
                  >
                    {/* Doctor Image & Info */}
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "20px",
                        flex: "1",
                      }}
                    >
                      <div
                        style={{
                          width: isMobile ? "70px" : "85px",
                          height: isMobile ? "70px" : "85px",
                          borderRadius: "16px",
                          overflow: "hidden",
                          border: "3px solid #ccc",
                          boxShadow: "0 4px 12px rgba(0, 0, 0, 0.1)",
                          flexShrink: 0,
                        }}
                      >
                        {isValidProfileImage(meeting.doctorImage) ? (
                          <Image
                            src={meeting.doctorImage}
                            alt={meeting.doctorName}
                            width={85}
                            height={85}
                            style={{
                              width: "100%",
                              height: "100%",
                              objectFit: "cover",
                            }}
                          />
                        ) : (
                          <DoctorImagePlaceholder 
                            name={meeting.doctorName}
                            firstName={meeting.doctorFirstName}
                            lastName={meeting.doctorLastName}
                            size={isMobile ? 70 : 85}
                          />
                        )}
                      </div>
                      <div style={{ flex: "1" }}>
                        <h3
                          style={{
                            fontSize: isMobile ? "17px" : "20px",
                            fontWeight: "700",
                            color: "#555",
                            margin: "0 0 6px 0",
                            fontFamily: "Gilroy-Bold, sans-serif",
                          }}
                        >
                          {meeting.doctorName}
                        </h3>
                        <p
                          style={{
                            fontSize: isMobile ? "14px" : "15px",
                            color: "#999",
                            margin: "0 0 8px 0",
                            fontWeight: "600",
                            fontFamily: "Gilroy-Medium, sans-serif",
                          }}
                        >
                          {meeting.specialty}
                        </p>
                        <div
                          style={{
                            display: "flex",
                            flexWrap: "wrap",
                            gap: "12px",
                            fontSize: "13px",
                            color: "#888",
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                            <FontAwesomeIcon icon={faCalendar} style={{ color: "#aaa" }} />
                            <span style={{ fontFamily: "Gilroy-Medium, sans-serif" }}>
                              {meeting.date}
                            </span>
                          </div>
                          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                            <FontAwesomeIcon icon={faClock} style={{ color: "#aaa" }} />
                            <span style={{ fontFamily: "Gilroy-Medium, sans-serif" }}>
                              {meeting.time}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Meeting Details Cards */}
                    <div
                      style={{
                        display: "flex",
                        flexDirection: isMobile ? "row" : "column",
                        gap: "12px",
                        alignItems: "center",
                      }}
                    >
                      <div
                        style={{
                          backgroundColor: "#f0f0f0",
                          padding: "10px 16px",
                          borderRadius: "10px",
                          textAlign: "center",
                          border: "1px solid #e0e0e0",
                          minWidth: "90px",
                        }}
                      >
                        <div
                          style={{
                            fontSize: "11px",
                            color: "#888",
                            marginBottom: "4px",
                            fontFamily: "Gilroy-Medium, sans-serif",
                            textTransform: "uppercase",
                            letterSpacing: "0.5px",
                          }}
                        >
                          Duration
                        </div>
                        <div
                          style={{
                            fontSize: "14px",
                            fontWeight: "700",
                            color: "#333",
                            fontFamily: "Gilroy-Bold, sans-serif",
                          }}
                        >
                          {meeting.duration}
                        </div>
                      </div>

                    </div>
                  </div>

                  <div
                    style={{
                      marginTop: "18px",
                      backgroundColor: isDoctorNoShow
                        ? "#fffaeb"
                        : isPatientNoShow
                          ? "#fff1f3"
                          : "#f8f9fa",
                      border: `1px solid ${statusBorder}`,
                      borderRadius: "12px",
                      padding: "12px 14px",
                    }}
                  >
                    <div
                      style={{
                        fontSize: "13px",
                        fontWeight: "700",
                        color: statusColor,
                        marginBottom: "4px",
                        fontFamily: "Gilroy-Bold, sans-serif",
                        textTransform: "uppercase",
                        letterSpacing: "0.4px",
                      }}
                    >
                      {isDoctorNoShow ? "Doctor No-Show" : isPatientNoShow ? "Patient No-Show" : "Meeting Update"}
                    </div>
                    <div
                      style={{
                        fontSize: "14px",
                        color: "#495057",
                        lineHeight: "1.45",
                        fontFamily: "Gilroy-Medium, sans-serif",
                      }}
                    >
                      {patientMessage}
                    </div>
                  </div>

                  {isDoctorNoShow && meeting.rescheduleEligible && (
                    <div style={{ marginTop: "14px", display: "flex", justifyContent: isMobile ? "stretch" : "flex-end" }}>
                      <button
                        onClick={() => openFreeRescheduleModal(meeting)}
                        style={{
                          background: "linear-gradient(135deg, #1f7a8c 0%, #2d9cdb 100%)",
                          color: "white",
                          border: "none",
                          borderRadius: "10px",
                          padding: isMobile ? "12px 16px" : "10px 18px",
                          fontSize: "13px",
                          fontWeight: "700",
                          fontFamily: "Gilroy-Bold, sans-serif",
                          cursor: "pointer",
                          width: isMobile ? "100%" : "auto",
                          boxShadow: "0 4px 14px rgba(31, 122, 140, 0.28)",
                          textTransform: "uppercase",
                          letterSpacing: "0.4px",
                        }}
                      >
                        Reschedule Free
                      </button>
                    </div>
                  )}
                </div>
              )})}
            </div>
          )
        )}
      </div>

      {rescheduleModal.open && (
        <div
          onClick={closeRescheduleModal}
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(15, 23, 42, 0.45)",
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "center",
            zIndex: 1200,
            padding: isMobile ? "10px" : "24px",
            overflowY: "auto",
            WebkitOverflowScrolling: "touch",
          }}
        >
          <div
            onClick={(event) => event.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: isMobile ? "100%" : "560px",
              backgroundColor: "#ffffff",
              borderRadius: "16px",
              border: "1px solid #e2e8f0",
              boxShadow: "0 14px 40px rgba(15, 23, 42, 0.22)",
              padding: isMobile ? "18px" : "22px",
              maxHeight: isMobile ? "calc(100dvh - 20px)" : "calc(100vh - 48px)",
              overflowY: "auto",
              overscrollBehavior: "contain",
            }}
          >
            <h3
              style={{
                margin: 0,
                fontSize: "20px",
                color: "#0f172a",
                fontFamily: "Gilroy-Bold, sans-serif",
              }}
            >
              Free Reschedule
            </h3>
            <p
              style={{
                marginTop: "8px",
                marginBottom: "16px",
                fontSize: "14px",
                lineHeight: "1.5",
                color: "#475569",
                fontFamily: "Gilroy-Medium, sans-serif",
              }}
            >
              Doctor did not join this session. Pick a new slot and your appointment with {rescheduleModal.doctorName || "the doctor"} will be moved without additional payment.
            </p>

            <DoctorAppointmentBooking
              doctorData={rescheduleModal.doctorData}
              onTimeSlotSelected={handleRescheduleSlotSelected}
              selectedDate={rescheduleModal.date}
              selectedTime={toTwelveHourTime(rescheduleModal.time)}
              isVipDoctor={rescheduleModal.isVipDoctor}
              isEmbedded={true}
              showHeader={false}
              dateLabel="Select New Appointment Date"
              datePlaceholder="Choose available date"
            />

            {rescheduleModal.date && rescheduleModal.time && (
              <div
                style={{
                  marginTop: "12px",
                  border: "1px solid #dbeafe",
                  backgroundColor: "#f8fbff",
                  borderRadius: "10px",
                  padding: "10px 12px",
                  fontFamily: "Gilroy-Medium, sans-serif",
                  fontSize: "13px",
                  color: "#1e3a8a",
                }}
              >
                Selected Slot: {rescheduleModal.date} at {toTwelveHourTime(rescheduleModal.time)}
              </div>
            )}

            <div
              style={{
                marginTop: "16px",
                fontSize: "12px",
                color: "#64748b",
                fontFamily: "Gilroy-Medium, sans-serif",
              }}
            >
              Timezone: {Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"}
            </div>

            <div
              style={{
                marginTop: "20px",
                display: "flex",
                flexDirection: isMobile ? "column" : "row",
                justifyContent: "flex-end",
                gap: "10px",
              }}
            >
              <button
                onClick={closeRescheduleModal}
                disabled={rescheduleSubmitting}
                style={{
                  border: "1px solid #cbd5e1",
                  backgroundColor: "#ffffff",
                  color: "#334155",
                  borderRadius: "10px",
                  padding: "10px 14px",
                  fontSize: "13px",
                  fontWeight: "700",
                  fontFamily: "Gilroy-Bold, sans-serif",
                  cursor: rescheduleSubmitting ? "not-allowed" : "pointer",
                }}
              >
                Cancel
              </button>
              <button
                onClick={submitFreeReschedule}
                disabled={rescheduleSubmitting || !rescheduleModal.date || !rescheduleModal.time}
                style={{
                  border: "none",
                  background: "linear-gradient(135deg, #1f7a8c 0%, #2d9cdb 100%)",
                  color: "#ffffff",
                  borderRadius: "10px",
                  padding: "10px 14px",
                  fontSize: "13px",
                  fontWeight: "700",
                  fontFamily: "Gilroy-Bold, sans-serif",
                  cursor: rescheduleSubmitting ? "not-allowed" : "pointer",
                  opacity: rescheduleSubmitting || !rescheduleModal.date || !rescheduleModal.time ? 0.75 : 1,
                }}
              >
                {rescheduleSubmitting ? "Rescheduling..." : "Confirm Reschedule"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PatientMeetings;
