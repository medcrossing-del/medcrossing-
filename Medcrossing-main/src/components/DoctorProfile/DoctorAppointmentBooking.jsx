"use client";
import React, { useState, useEffect } from "react";
import {
  getDoctorAvailability,
  getDateSpecificAvailability,
  generateAvailableSlots,
  normalizeDaySchedule as normalizeAvailabilityDaySchedule,
  generateSlotsFromDaySchedule,
  categorizeSlots,
} from "../../lib/availability";
import { collection, query, where, getDocs } from "firebase/firestore";
import { db } from "../../lib/firebase";

const EMPTY_SLOT_CATEGORIES = {
  midnight: [],
  morning: [],
  afternoon: [],
  evening: [],
};

const DoctorAppointmentBooking = ({
  doctorData,
  onTimeSlotSelected,
  selectedDate: initialSelectedDate = "",
  selectedTime: initialSelectedTime = "",
  isVipDoctor = false,
  showDoctorTitle = true,
  isEmbedded = false,
  showHeader = true,
  headerTitle = "",
  headerSubtitle = "",
  dateLabel = "Select Date",
  datePlaceholder = "Choose a date",
}) => {
  const [selectedDate, setSelectedDate] = useState(initialSelectedDate);
  const [availableSlots, setAvailableSlots] = useState([]);
  const [bookedSlots, setBookedSlots] = useState([]);
  const [allSlots, setAllSlots] = useState([]);
  const [categorizedAllSlots, setCategorizedAllSlots] = useState(EMPTY_SLOT_CATEGORIES);
  const [selectedTime, setSelectedTime] = useState(initialSelectedTime);
  const [loadingSlots, setLoadingSlots] = useState(false);

  // Update local state when props change
  React.useEffect(() => {
    if (initialSelectedDate !== selectedDate) {
      setSelectedDate(initialSelectedDate);
    }
    if (initialSelectedTime !== selectedTime) {
      setSelectedTime(initialSelectedTime);
    }
  }, [initialSelectedDate, initialSelectedTime]);

  // Helper function to check if a time slot is in the past
  const isTimeSlotInPast = (selectedDate, timeSlot) => {
    try {
      // Get current time in Pakistan timezone properly
      const now = new Date();
      const pakistanNow = new Date(now.toLocaleString("en-US", {timeZone: "Asia/Karachi"}));

      // Format today's date in Pakistan timezone
      const pakistanYear = pakistanNow.getFullYear();
      const pakistanMonth = String(pakistanNow.getMonth() + 1).padStart(2, '0');
      const pakistanDay = String(pakistanNow.getDate()).padStart(2, '0');
      const today = `${pakistanYear}-${pakistanMonth}-${pakistanDay}`;


      // Parse the time slot (e.g., "9:00 AM" or "11:00 PM")
      const [time, period] = timeSlot.split(' ');
      let [hours, minutes] = time.split(':').map(Number);

      // Convert to 24-hour format
      if (period === 'PM' && hours !== 12) {
        hours += 12;
      } else if (period === 'AM' && hours === 12) {
        hours = 0;
      }

      // For overnight schedules, determine the actual date of the slot
      let actualSlotDate = selectedDate;
      
      // If slot is in late evening (PM hours), it might be from previous day
      if (selectedDate === today && period === 'PM' && hours >= 20) {
        // Late PM slots (8 PM onwards) on today's date are actually from yesterday
        // since overnight schedules span two dates
        const yesterdayDate = new Date(pakistanNow);
        yesterdayDate.setDate(pakistanNow.getDate() - 1);
        const yesterdayStr = `${yesterdayDate.getFullYear()}-${String(yesterdayDate.getMonth() + 1).padStart(2, '0')}-${String(yesterdayDate.getDate()).padStart(2, '0')}`;
        actualSlotDate = yesterdayStr;
        
      }

      // Create a Date object for the time slot
      const [year, month, day] = actualSlotDate.split('-').map(Number);
      const slotDateTime = new Date(year, month - 1, day, hours, minutes, 0, 0);


      // Check if the slot time has passed (with 5-minute buffer for booking)
      const bufferTime = 5 * 60 * 1000; // 5 minutes buffer
      const hasPassed = (pakistanNow.getTime() + bufferTime) > slotDateTime.getTime();
      
      
      return hasPassed;
    } catch (error) {
      console.error(`Error checking if time slot ${timeSlot} is in past:`, error);
      return false;
    }
  };

  const getSlotsForSchedule = (effectiveSchedule) => {
    const normalized = normalizeAvailabilityDaySchedule(effectiveSchedule, {
      enabled: false,
      is24Hours: false,
    });

    if (!normalized.enabled) {
      return [];
    }

    return generateSlotsFromDaySchedule(normalized);
  };

  // Get all dates with availability status (filtering out days with no future slots)
  const getAllDatesWithStatus = async (doctorId) => {
    try {
      // Get doctor's weekly availability template and date-specific schedules
      // Pass isVipDoctor flag to ensure we check the right collections
      const [availabilityResult, dateSpecificResult] = await Promise.all([
        getDoctorAvailability(doctorId),
        getDateSpecificAvailability(doctorId)
      ]);


      // Initialize with default schedule if no data found
      let schedule = {
        Monday: { startTime: "", startPeriod: "AM", endTime: "", endPeriod: "PM", enabled: false },
        Tuesday: { startTime: "", startPeriod: "AM", endTime: "", endPeriod: "PM", enabled: false },
        Wednesday: { startTime: "", startPeriod: "AM", endTime: "", endPeriod: "PM", enabled: false },
        Thursday: { startTime: "", startPeriod: "AM", endTime: "", endPeriod: "PM", enabled: false },
        Friday: { startTime: "", startPeriod: "AM", endTime: "", endPeriod: "PM", enabled: false },
        Saturday: { startTime: "", startPeriod: "AM", endTime: "", endPeriod: "PM", enabled: false },
        Sunday: { startTime: "", startPeriod: "AM", endTime: "", endPeriod: "PM", enabled: false }
      };

      // Override with doctor's saved schedule if available
      let weeklySchedule = {};
      if (availabilityResult.success && availabilityResult.availability && availabilityResult.availability.schedule) {
        schedule = availabilityResult.availability.schedule;
        weeklySchedule = availabilityResult.availability;
      } else {
      }

      if (!weeklySchedule || !weeklySchedule.schedule) {
        return [];
      }

      const dateSpecificSchedules = dateSpecificResult.success ? dateSpecificResult.schedules : {};


      const dates = [];

      // Get current date in Pakistan timezone (UTC+5) properly
      const now = new Date();

      // Create a proper Pakistan timezone date
      const pakistanNow = new Date(now.toLocaleString("en-US", {timeZone: "Asia/Karachi"}));


      // Check next 45 days starting from today in Pakistan timezone
      for (let i = 0; i <= 45; i++) {
        // Create date for checking properly in Pakistan timezone
        const baseDate = new Date(pakistanNow.getFullYear(), pakistanNow.getMonth(), pakistanNow.getDate());
        const checkDate = new Date(baseDate);
        checkDate.setDate(baseDate.getDate() + i);

        // Get the date string in YYYY-MM-DD format
        const year = checkDate.getFullYear();
        const month = String(checkDate.getMonth() + 1).padStart(2, '0');
        const day = String(checkDate.getDate()).padStart(2, '0');
        const dateString = `${year}-${month}-${day}`;

        // Get correct day of week - this is crucial for Wednesday Aug 13
        const dayOfWeek = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][checkDate.getDay()];


        // Check specifically for the date-specific schedules we know exist
        if (dateString === '2025-10-21' || dateString === '2025-10-22') {
        }

        let isAvailable = false;
        let hasCustomSchedule = false;
        let effectiveSchedule = null;

        // Check if this date has a date-specific schedule
        if (dateSpecificSchedules[dateString]) {
        }

        // Priority 1: Check date-specific schedule first
        if (dateSpecificSchedules[dateString]) {
          effectiveSchedule = dateSpecificSchedules[dateString];
          hasCustomSchedule = true;

          // Ensure date-specific schedule has proper periods
          if (effectiveSchedule && !effectiveSchedule.startPeriod) {
            effectiveSchedule.startPeriod = "AM";
          }
          if (effectiveSchedule && !effectiveSchedule.endPeriod) {
            effectiveSchedule.endPeriod = "PM";
          }
        } else {
          // Priority 2: Fall back to weekly template
          effectiveSchedule = schedule[dayOfWeek];
        }

        // Check if the effective schedule is valid and enabled
        if (effectiveSchedule && effectiveSchedule.enabled === true) {
          const scheduleSlots = getSlotsForSchedule(effectiveSchedule);

          // For dates other than today, always show if schedule exists and is valid
          const pakistanToday = `${pakistanNow.getFullYear()}-${String(pakistanNow.getMonth() + 1).padStart(2, '0')}-${String(pakistanNow.getDate()).padStart(2, '0')}`;

          if (dateString !== pakistanToday) {
            // Future dates - show if valid schedule exists
            isAvailable = scheduleSlots.length > 0;
          } else {
            // Today - only expose slots that are still in future
            const futureSlots = scheduleSlots.filter(
              (slot) => !isTimeSlotInPast(dateString, slot),
            );
            isAvailable = futureSlots.length > 0;
          }
        }

        // Only add dates that have future availability
        if (isAvailable) {
          // Create proper display label with Pakistan timezone date
          const displayLabel = `${dayOfWeek.substring(0, 3)} ${checkDate.toLocaleDateString('en-US', { 
            month: 'short', 
            day: 'numeric',
            timeZone: 'Asia/Karachi'
          })}${hasCustomSchedule ? ' ⭐' : ''}`;

          dates.push({
            value: dateString,
            label: displayLabel,
            hasCustomSchedule: hasCustomSchedule,
            schedule: effectiveSchedule,
            isAvailable: isAvailable,
            dayName: dayOfWeek,
            actualDate: checkDate, // Pakistan timezone date object
            scheduleSource: hasCustomSchedule ? 'date-specific' : 'weekly'
          });

        } else {
        }
      }

      return dates;
    } catch (error) {
      console.error("Error getting dates with status:", error);
      return [];
    }
  };

  const [allDates, setAllDates] = useState([]);

  // Load all dates when component mounts
  useEffect(() => {
    const loadDates = async () => {
      const currentDoctorId = doctorData?.id;
      if (!currentDoctorId) return;
      const dates = await getAllDatesWithStatus(currentDoctorId);
      setAllDates(dates);
    };

    if (doctorData?.id) {
      loadDates();
    }
  }, [doctorData?.id]);

  // Get booked slots for display using simple queries
  const getBookedSlotsForDate = async (doctorId, selectedDate) => {
    try {
      const appointmentsRef = collection(db, "appointments");

      // Use only doctorId query to avoid composite index requirement
      const q = query(appointmentsRef, where("doctorId", "==", doctorId));
      const querySnapshot = await getDocs(q);

      const bookedSlots = [];

      // Filter client-side to avoid Firebase index requirements
      querySnapshot.forEach((doc) => {
        const appointment = doc.data();
        if (appointment.appointmentDate === selectedDate && 
            appointment.status !== "cancelled" && 
            appointment.appointmentTime) {
          bookedSlots.push(appointment.appointmentTime);
        }
      });

      return bookedSlots;
    } catch (error) {
      console.error("Error fetching booked slots:", error);
      return [];
    }
  };

  // Load available time slots when date is selected
  useEffect(() => {
    const loadAvailableSlots = async () => {
      const currentDoctorId = doctorData?.id;
      if (!selectedDate || !currentDoctorId) return;

      setLoadingSlots(true);
      setSelectedTime("");

      try {
        // Generate available slots - this will auto-create default schedule for VIP doctors
        const availabilityResult = await generateAvailableSlots(currentDoctorId, selectedDate);
        // Get booked slots for display
        const bookedSlotsData = await getBookedSlotsForDate(currentDoctorId, selectedDate);


        if (availabilityResult.success) {
          const nextAvailable = availabilityResult.slots || [];
          const nextBooked = bookedSlotsData || [];
          const nextAllSlots = availabilityResult.allSlots || [];
          const nextCategorizedAllSlots =
            availabilityResult.categorizedAllSlots || categorizeSlots(nextAllSlots);

          setAvailableSlots(nextAvailable);
          setBookedSlots(nextBooked);
          setAllSlots(nextAllSlots);
          setCategorizedAllSlots(nextCategorizedAllSlots);
        } else {
          console.error(`[VIP SLOT ERROR] Error loading slots for ${isVipDoctor ? 'VIP' : 'normal'} doctor:`, availabilityResult.error);
          setAvailableSlots([]);
          setBookedSlots([]);
          setAllSlots([]);
          setCategorizedAllSlots(EMPTY_SLOT_CATEGORIES);
        }
      } catch (error) {
        console.error(`[VIP SLOT ERROR] Error loading available slots for ${isVipDoctor ? 'VIP' : 'normal'} doctor:`, error);
        setAvailableSlots([]);
        setBookedSlots([]);
        setAllSlots([]);
        setCategorizedAllSlots(EMPTY_SLOT_CATEGORIES);
      } finally {
        setLoadingSlots(false);
      }
    };

    loadAvailableSlots();
  }, [selectedDate, doctorData?.id, isVipDoctor]);

  const handleTimeSlotSelection = (slot) => {
    // Check if slot is still available before selecting
    const status = getSlotStatus(slot);
    if (status !== "available") {
      // Don't show alert, just return silently for better UX
      return;
    }

    setSelectedTime(slot);

    // Pass selected date and time back to parent component
    if (onTimeSlotSelected) {
      onTimeSlotSelected({
        selectedDate,
        selectedTime: slot,
        duration: "15 Min", // 15-minute slots
        appointmentDate: selectedDate,
        appointmentTime: slot
      });
    }
  };

  const getSlotStatus = (slot) => {
    if (bookedSlots.includes(slot)) return "booked";
    if (availableSlots.includes(slot)) return "available";
    return "unavailable";
  };

  const isSlotLocked = (slot) => {
    return bookedSlots.includes(slot);
  };

  const getSlotStyle = (slot) => {
    const status = getSlotStatus(slot);
    const isSelected = selectedTime === slot;

    const baseStyle = {
      padding: "10px",
      borderRadius: "8px",
      fontSize: "14px",
      fontFamily: "Gilroy-Medium",
      cursor: status === "available" ? "pointer" : "not-allowed",
      transition: "all 0.2s ease",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      position: "relative"
    };

    switch (status) {
      case "available":
        return {
          ...baseStyle,
          border: isSelected ? "2px solid #8C181B" : "1px solid #28a745",
          backgroundColor: isSelected ? "#f8f9fa" : "#fff",
          color: isSelected ? "#8C181B" : "#28a745",
        };
      case "booked":
        return {
          ...baseStyle,
          border: "1px solid #dc3545",
          backgroundColor: "#ffebee",
          color: "#dc3545",
          opacity: 0.7
        };
      default:
        return {
          ...baseStyle,
          border: "1px solid #ccc",
          backgroundColor: "#f5f5f5",
          color: "#999"
        };
    }
  };

  const resolvedTitle = headerTitle || "Book Appointment";
  const doctorBaseName = (
    doctorData?.fullName ||
    `${doctorData?.firstName || ""} ${doctorData?.lastName || ""}`
  )
    .replace(/^dr\.?\s+/i, "")
    .trim();
  const doctorNameForDisplay = doctorBaseName
    ? showDoctorTitle
      ? `Dr. ${doctorBaseName}`
      : doctorBaseName
    : "";
  const resolvedSubtitle =
    headerSubtitle ||
    (doctorData
      ? `Scheduling with ${doctorNameForDisplay}${doctorData.specialityDisplay || doctorData.specialization ? ` - ${doctorData.specialityDisplay || doctorData.specialization}` : ""}`
      : "");

  const containerStyle = isEmbedded
    ? {
        backgroundColor: "transparent",
        padding: 0,
        borderRadius: 0,
        boxShadow: "none",
        marginTop: 0,
      }
    : {
        backgroundColor: "#ffffff",
        padding: "20px",
        borderRadius: "12px",
        boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
        marginTop: "20px",
      };

  const slotCategorySections = [
    { key: "midnight", label: "Midnight" },
    { key: "morning", label: "Morning" },
    { key: "afternoon", label: "Afternoon" },
    { key: "evening", label: "Evening" },
  ].filter(({ key }) => (categorizedAllSlots[key] || []).length > 0);

  return (
    <div style={containerStyle}>
      {showHeader && (
        <div style={{ marginBottom: "20px" }}>
          <h5 style={{ 
            fontFamily: "Gilroy-Bold", 
            marginBottom: "10px",
            color: "#333"
          }}>
            {resolvedTitle}
          </h5>
          {resolvedSubtitle && (
            <p style={{
              fontFamily: "Gilroy-Regular",
              fontSize: "14px",
              color: "#666",
              margin: 0
            }}>
              {resolvedSubtitle}
            </p>
          )}
        </div>
      )}

      {/* Date Selection */}
      <div style={{ marginBottom: "20px" }}>
        <label style={{ 
          display: "block", 
          marginBottom: "8px", 
          fontFamily: "Gilroy-Medium",
          color: "#333"
        }}>
          {dateLabel}
        </label>
        <select
          value={selectedDate}
          onChange={(e) => {
            setSelectedDate(e.target.value);
            setSelectedTime(""); // Reset selected time when date changes
          }}
          style={{
            width: "100%",
            padding: "10px",
            border: "1px solid #ddd",
            borderRadius: "8px",
            fontSize: "14px",
            fontFamily: "Gilroy-Regular"
          }}
        >
          <option value="">{datePlaceholder}</option>
          {allDates.map((date, index) => (
            <option key={`${date.value}-${index}`} value={date.value}>
              {date.label}
            </option>
          ))}
        </select>
      </div>

      {/* Time Slots */}
      {selectedDate && (
        <div style={{ marginBottom: "20px" }}>
          <div style={{ 
            display: "flex", 
            alignItems: "center", 
            justifyContent: "space-between",
            marginBottom: "8px" 
          }}>
            <label style={{ 
              fontFamily: "Gilroy-Medium",
              color: "#333",
              margin: 0
            }}>
              {allDates.find(d => d.value === selectedDate)?.isAvailable 
                ? `Available Time Slots for ${allDates.find(d => d.value === selectedDate)?.dayName || 'Selected Day'} (15 minutes each)` 
                : `No Appointments Available for ${allDates.find(d => d.value === selectedDate)?.dayName || 'this day'}`
              }
            </label>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", marginTop: "5px" }}>
              {allDates.find(d => d.value === selectedDate)?.hasCustomSchedule && (
                <span style={{
                  fontSize: "12px",
                  backgroundColor: "#e8f5e8",
                  color: "#28a745",
                  padding: "2px 8px",
                  borderRadius: "4px",
                  fontFamily: "Gilroy-Medium"
                }}>
                  ⭐ Custom Schedule
                </span>
              )}
              {doctorData && (
                <span style={{
                  fontSize: "12px",
                  backgroundColor: isVipDoctor ? "#fff3cd" : "#f8f9fa",
                  color: isVipDoctor ? "#856404" : "#666",
                  padding: "2px 8px",
                  borderRadius: "4px",
                  fontFamily: "Gilroy-Regular",
                  border: isVipDoctor ? "1px solid #ffeaa7" : "none"
                }}>
                  {isVipDoctor ? "⭐ VIP " : ""}{doctorNameForDisplay || "Doctor"}'s Availability
                </span>
              )}
            </div>
          </div>

          {/* Check if the selected date is available */}
          {!allDates.find(d => d.value === selectedDate)?.isAvailable ? (
            <div style={{ 
              textAlign: "center", 
              padding: "30px", 
              backgroundColor: "#f8f9fa",
              borderRadius: "8px",
              border: "1px solid #e9ecef"
            }}>
              <div style={{ 
                fontSize: "48px",
                marginBottom: "15px"
              }}>
                📅
              </div>
              <h4 style={{ 
                color: "#6c757d",
                fontFamily: "Gilroy-Medium",
                marginBottom: "10px",
                fontSize: "18px"
              }}>
                No Appointments Available
              </h4>
              <p style={{ 
                color: "#6c757d",
                fontFamily: "Gilroy-Regular",
                fontSize: "14px",
                margin: 0
              }}>
                The doctor is not available on {allDates.find(d => d.value === selectedDate)?.dayName || 'this day'}. Please choose another date.
              </p>
            </div>
          ) : loadingSlots ? (
            <div style={{ textAlign: "center", padding: "20px" }}>
              Loading available times...
            </div>
          ) : allSlots.length > 0 ? (
            <>
              <div style={{
                marginBottom: "15px",
                maxHeight: isEmbedded ? "min(40vh, 340px)" : "none",
                overflowY: isEmbedded ? "auto" : "visible",
                paddingRight: isEmbedded ? "4px" : 0,
              }}>
                {(slotCategorySections.length > 0 ? slotCategorySections : [{ key: "all", label: "All Slots" }]).map((section) => {
                  const sectionSlots =
                    section.key === "all" ? allSlots : (categorizedAllSlots[section.key] || []);

                  if (sectionSlots.length === 0) {
                    return null;
                  }

                  return (
                    <div key={section.key} style={{ marginBottom: "14px" }}>
                      {section.key !== "all" && (
                        <div
                          style={{
                            fontSize: "12px",
                            fontFamily: "Gilroy-Bold",
                            color: "#8C181B",
                            marginBottom: "8px",
                            textTransform: "uppercase",
                            letterSpacing: "0.5px",
                          }}
                        >
                          {section.label}
                        </div>
                      )}
                      <div style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fill, minmax(120px, 1fr))",
                        gap: "10px",
                      }}>
                        {sectionSlots.map((slot, index) => {
                          const status = getSlotStatus(slot);
                          const isLocked = isSlotLocked(slot);
                          return (
                            <button
                              key={`${selectedDate}-${section.key}-${slot}-${index}`}
                              onClick={() => status === "available" ? handleTimeSlotSelection(slot) : null}
                              style={getSlotStyle(slot)}
                              disabled={status !== "available"}
                              title={status === "booked" ? "This slot is already booked" : status === "available" ? "Click to select this slot" : "This slot is not available"}
                            >
                              <span style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "4px" }}>
                                {slot}
                                {isLocked && (
                                  <span style={{
                                    fontSize: "12px",
                                    color: "#dc3545",
                                    fontWeight: "bold"
                                  }}>
                                    🔒
                                  </span>
                                )}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Legend */}
              <div style={{ 
                display: "flex", 
                gap: "20px", 
                fontSize: "12px", 
                fontFamily: "Gilroy-Regular",
                color: "#666",
                flexWrap: "wrap"
              }}>
                <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                  <div style={{ 
                    width: "12px", 
                    height: "12px", 
                    backgroundColor: "#28a745", 
                    borderRadius: "2px" 
                  }}></div>
                  Available
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                  <div style={{ 
                    width: "12px", 
                    height: "12px", 
                    backgroundColor: "#dc3545", 
                    borderRadius: "2px" 
                  }}></div>
                  Booked & Locked 🔒
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                  <div style={{ 
                    width: "12px", 
                    height: "12px", 
                    backgroundColor: "#ccc", 
                    borderRadius: "2px" 
                  }}></div>
                  Unavailable
                </div>
              </div>
            </>
          ) : (
            <div style={{ 
              textAlign: "center", 
              padding: "20px", 
              color: "#666",
              fontFamily: "Gilroy-Regular"
            }}>
              No slots available for this date
            </div>
          )}
        </div>
      )}


    </div>
  );
};

export default DoctorAppointmentBooking;