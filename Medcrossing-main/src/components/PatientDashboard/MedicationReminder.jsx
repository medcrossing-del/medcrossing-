
"use client";
import React, { useState, useEffect } from "react";
import Image from "next/image";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faPlus,
  faPills,
  faEdit,
  faTrash,
  faCalendarAlt,
  faClock,
  faEnvelope,
  faSms,
  faCheck,
  faTimes,
  faChartLine,
  faFire,
  faArrowLeft,
  faSpinner,
  faCalendarWeek,
  faCalendarDay
} from "@fortawesome/free-solid-svg-icons";
import {
  createMedicationReminder,
  getMedicationReminders,
  updateMedicationReminder,
  deleteMedicationReminder,
  updateAdherence,
  getTodaysReminders
} from "../../lib/medicationReminders";

const MedicationReminder = ({ styles, onBack }) => {
  const [activeView, setActiveView] = useState("dashboard");
  const [reminders, setReminders] = useState([]);
  const [editingReminder, setEditingReminder] = useState(null);
  const [loading, setLoading] = useState(false);
  const [patientEmail, setPatientEmail] = useState("");
  const [formData, setFormData] = useState({
    medicationName: "",
    dosage: "",
    frequency: "daily",
    times: ["09:00"],
    alertTypes: {
      email: true,
      sms: false
    },
    startDate: new Date().toISOString().split('T')[0],
    endDate: "",
    notes: "",
    color: "#8C181B"
  });

  // Get patient email from localStorage
  useEffect(() => {
    if (typeof window !== 'undefined') {
      // Try multiple possible keys for email
      const userEmail = localStorage.getItem("userEmail") || 
                       localStorage.getItem("email") || 
                       localStorage.getItem("patientEmail");
      
      // Also try to get from userData if it exists
      const userData = localStorage.getItem("userData");
      let emailFromUserData = null;
      if (userData) {
        try {
          const parsedUserData = JSON.parse(userData);
          emailFromUserData = parsedUserData.email;
        } catch (e) {
        }
      }
      
      const finalEmail = userEmail || emailFromUserData;
      
      if (finalEmail) {
        setPatientEmail(finalEmail);
      }
    }
  }, []);

  // Load reminders from Firestore
  useEffect(() => {
    const loadReminders = async () => {
      let emailToUse = patientEmail;
      if (!emailToUse && typeof window !== 'undefined') {
        // Try multiple possible keys for email
        emailToUse = localStorage.getItem("userEmail") || 
                    localStorage.getItem("email") || 
                    localStorage.getItem("patientEmail");
        
        // Also try to get from userData if it exists
        const userData = localStorage.getItem("userData");
        if (!emailToUse && userData) {
          try {
            const parsedUserData = JSON.parse(userData);
            emailToUse = parsedUserData.email;
          } catch (e) {
          }
        }
      }
      
      if (!emailToUse) {
        setLoading(false);
        return;
      }
      
      setLoading(true);
      try {
        const result = await getMedicationReminders(emailToUse);
        if (result.success) {
          setReminders(result.data);
        } else {
          console.error("Error loading reminders:", result.error);
        }
      } catch (error) {
        console.error("Error loading reminders:", error);
      } finally {
        setLoading(false);
      }
    };

    loadReminders();
  }, [patientEmail]);

  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleTimeChange = (index, value) => {
    const newTimes = [...formData.times];
    newTimes[index] = value;
    setFormData(prev => ({
      ...prev,
      times: newTimes
    }));
  };

  const addTimeSlot = () => {
    setFormData(prev => ({
      ...prev,
      times: [...prev.times, "09:00"]
    }));
  };

  const removeTimeSlot = (index) => {
    if (formData.times.length > 1) {
      const newTimes = formData.times.filter((_, i) => i !== index);
      setFormData(prev => ({
        ...prev,
        times: newTimes
      }));
    }
  };

  const handleAlertTypeChange = (type, checked) => {
    setFormData(prev => ({
      ...prev,
      alertTypes: {
        ...prev.alertTypes,
        [type]: checked
      }
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Comprehensive form validation
    if (!formData.medicationName.trim()) {
      alert("Please enter the medication name");
      return;
    }
    
    if (!formData.dosage.trim()) {
      alert("Please enter the medication dosage");
      return;
    }
    
    if (!formData.startDate) {
      alert("Please select a start date for the medication");
      return;
    }
    
    if (formData.times.length === 0) {
      alert("Please add at least one reminder time");
      return;
    }
    
    if (!formData.alertTypes.email && !formData.alertTypes.sms) {
      alert("Please select at least one notification method (Email or SMS)");
      return;
    }
    
    // Validate end date is after start date
    if (formData.endDate && formData.endDate < formData.startDate) {
      alert("End date must be after start date");
      return;
    }

    // Get patient email from localStorage if not already set
    let userEmail = patientEmail;
    if (!userEmail && typeof window !== 'undefined') {
      // Try multiple possible keys for email
      userEmail = localStorage.getItem("userEmail") || 
                 localStorage.getItem("email") || 
                 localStorage.getItem("patientEmail");
      
      // Also try to get from userData if it exists
      const userData = localStorage.getItem("userData");
      if (!userEmail && userData) {
        try {
          const parsedUserData = JSON.parse(userData);
          userEmail = parsedUserData.email;
        } catch (e) {
        }
      }
      
    }
    
    if (!userEmail) {
      console.error("No email found in localStorage. Available keys:", Object.keys(localStorage));
      alert("Unable to identify patient. Please log in again.");
      return;
    }

    setLoading(true);

    try {
      const reminderData = {
        ...formData,
        patientEmail: userEmail
      };

      let result;
      if (editingReminder) {
        result = await updateMedicationReminder(editingReminder.id, reminderData);
      } else {
        result = await createMedicationReminder(reminderData);
      }

      if (result.success) {
        // Reload reminders
        const updatedReminders = await getMedicationReminders(userEmail);
        if (updatedReminders.success) {
          setReminders(updatedReminders.data);
        }

        // Reset form
        setFormData({
          medicationName: "",
          dosage: "",
          frequency: "daily",
          times: ["09:00"],
          alertTypes: {
            email: true,
            sms: false
          },
          startDate: new Date().toISOString().split('T')[0],
          endDate: "",
          notes: "",
          color: "#8C181B"
        });
        setEditingReminder(null);
        setActiveView("dashboard");
      } else {
        alert("Error saving reminder: " + result.error);
      }
    } catch (error) {
      console.error("Error saving reminder:", error);
      alert("Error saving reminder");
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (reminder) => {
    setFormData(reminder);
    setEditingReminder(reminder);
    setActiveView("add");
  };

  const handleDelete = async (id) => {
    if (window.confirm("Are you sure you want to delete this medication reminder?")) {
      setLoading(true);
      try {
        const result = await deleteMedicationReminder(id);
        if (result.success) {
          setReminders(prev => prev.filter(reminder => reminder.id !== id));
        } else {
          alert("Error deleting reminder: " + result.error);
        }
      } catch (error) {
        console.error("Error deleting reminder:", error);
        alert("Error deleting reminder");
      } finally {
        setLoading(false);
      }
    }
  };

  const markAsTaken = async (reminderId, date, time) => {
    const adherenceKey = `${date}-${time}`;
    const reminder = reminders.find(r => r.id === reminderId);
    
    if (reminder) {
      const newAdherence = reminder.adherence || [];
      if (!newAdherence.includes(adherenceKey)) {
        newAdherence.push(adherenceKey);
        const newStreak = calculateStreak(newAdherence);
        
        try {
          await updateAdherence(reminderId, adherenceKey, newStreak);
          
          // Update local state
          setReminders(prev => prev.map(r => {
            if (r.id === reminderId) {
              return {
                ...r,
                adherence: newAdherence,
                streak: newStreak
              };
            }
            return r;
          }));
        } catch (error) {
          console.error("Error updating adherence:", error);
        }
      }
    }
  };

  const calculateStreak = (adherence) => {
    const today = new Date();
    let streak = 0;
    for (let i = 0; i < 30; i++) {
      const checkDate = new Date(today);
      checkDate.setDate(today.getDate() - i);
      const dateStr = checkDate.toISOString().split('T')[0];
      
      const hasTakenToday = adherence.some(entry => entry.startsWith(dateStr));
      if (hasTakenToday) {
        streak++;
      } else {
        break;
      }
    }
    return streak;
  };

  const getTodaysRemindersData = () => {
    const today = new Date().toISOString().split('T')[0];
    return reminders.filter(reminder => {
      const startDate = new Date(reminder.startDate);
      const endDate = reminder.endDate ? new Date(reminder.endDate) : null;
      const currentDate = new Date(today);
      
      return currentDate >= startDate && (!endDate || currentDate <= endDate);
    });
  };

  if (activeView === "add") {
    return (
      <div style={{
        backgroundColor: "#ffffff",
        borderRadius: "16px",
        padding: "32px",
        boxShadow: "0 4px 20px rgba(140, 24, 27, 0.08)",
        border: "1px solid #f0f0f0"
      }}>
        <div style={{ marginBottom: "32px", display: "flex", alignItems: "center" }}>
          <button
            onClick={() => setActiveView("dashboard")}
            style={{
              background: "none",
              border: "none",
              color: "#8C181B",
              fontSize: "16px",
              cursor: "pointer",
              marginRight: "20px",
              display: "flex",
              alignItems: "center",
              gap: "10px",
              padding: "8px 16px",
              borderRadius: "8px",
              transition: "all 0.2s ease",
              ...styles.subheading
            }}
            onMouseEnter={(e) => e.target.style.backgroundColor = "#f8f9fa"}
            onMouseLeave={(e) => e.target.style.backgroundColor = "transparent"}
          >
            <FontAwesomeIcon icon={faArrowLeft} />
            Back to Dashboard
          </button>
          <h2 style={{
            fontSize: "28px",
            fontWeight: "700",
            color: "#8C181B",
            margin: 0,
            ...styles.bold
          }}>
            {editingReminder ? "Edit Medication" : "Add New Medication Reminder"}
          </h2>
        </div>

        <form onSubmit={handleSubmit}>
          <div style={{ display: "grid", gap: "24px" }}>
            {/* Medication Details Section */}
            <div style={{
              backgroundColor: "#fafbfc",
              padding: "24px",
              borderRadius: "12px",
              border: "1px solid #e3e6ea"
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "20px" }}>
                <div style={{
                  backgroundColor: "#8C181B",
                  borderRadius: "8px",
                  padding: "8px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center"
                }}>
                  <FontAwesomeIcon icon={faPills} style={{ color: "white", fontSize: "16px" }} />
                </div>
                <h3 style={{
                  fontSize: "20px",
                  fontWeight: "600",
                  color: "#2c3e50",
                  margin: 0,
                  ...styles.bold
                }}>
                  Medication Information
                </h3>
              </div>

              <div style={{ display: "grid", gap: "20px", gridTemplateColumns: "1fr 1fr" }}>
                <div>
                  <label style={{
                    fontSize: "14px",
                    color: "#2c3e50",
                    fontWeight: "600",
                    marginBottom: "8px",
                    display: "block",
                    ...styles.subheading
                  }}>
                    Medication Name *
                  </label>
                  <input
                    type="text"
                    value={formData.medicationName}
                    onChange={(e) => handleInputChange("medicationName", e.target.value)}
                    placeholder="Enter medication name (e.g., Paracetamol)"
                    required
                    style={{
                      width: "100%",
                      padding: "14px 16px",
                      border: "2px solid #e3e6ea",
                      borderRadius: "10px",
                      fontSize: "14px",
                      fontFamily: "Gilroy-Regular, sans-serif",
                      transition: "all 0.2s ease",
                      backgroundColor: "#ffffff",
                      ...styles.subheading
                    }}
                    onFocus={(e) => e.target.style.borderColor = "#8C181B"}
                    onBlur={(e) => e.target.style.borderColor = "#e3e6ea"}
                  />
                </div>

                <div>
                  <label style={{
                    fontSize: "14px",
                    color: "#2c3e50",
                    fontWeight: "600",
                    marginBottom: "8px",
                    display: "block",
                    ...styles.subheading
                  }}>
                    Dosage *
                  </label>
                  <input
                    type="text"
                    value={formData.dosage}
                    onChange={(e) => handleInputChange("dosage", e.target.value)}
                    placeholder="Enter dosage (e.g., 500mg)"
                    required
                    style={{
                      width: "100%",
                      padding: "14px 16px",
                      border: "2px solid #e3e6ea",
                      borderRadius: "10px",
                      fontSize: "14px",
                      fontFamily: "Gilroy-Regular, sans-serif",
                      transition: "all 0.2s ease",
                      backgroundColor: "#ffffff",
                      ...styles.subheading
                    }}
                    onFocus={(e) => e.target.style.borderColor = "#8C181B"}
                    onBlur={(e) => e.target.style.borderColor = "#e3e6ea"}
                  />
                </div>
              </div>

              <div style={{ marginTop: "20px" }}>
                <label style={{
                  fontSize: "14px",
                  color: "#2c3e50",
                  fontWeight: "600",
                  marginBottom: "8px",
                  display: "block",
                  ...styles.subheading
                }}>
                  Additional Notes (Optional)
                </label>
                <textarea
                  value={formData.notes}
                  onChange={(e) => handleInputChange("notes", e.target.value)}
                  placeholder="Add any special instructions or notes..."
                  rows={3}
                  style={{
                    width: "100%",
                    padding: "14px 16px",
                    border: "2px solid #e3e6ea",
                    borderRadius: "10px",
                    fontSize: "14px",
                    fontFamily: "Gilroy-Regular, sans-serif",
                    resize: "vertical",
                    transition: "all 0.2s ease",
                    backgroundColor: "#ffffff",
                    ...styles.subheading
                  }}
                  onFocus={(e) => e.target.style.borderColor = "#8C181B"}
                  onBlur={(e) => e.target.style.borderColor = "#e3e6ea"}
                />
              </div>
            </div>

            {/* Schedule Section */}
            <div style={{
              backgroundColor: "#fafbfc",
              padding: "24px",
              borderRadius: "12px",
              border: "1px solid #e3e6ea"
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "20px" }}>
                <div style={{
                  backgroundColor: "#8C181B",
                  borderRadius: "8px",
                  padding: "8px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center"
                }}>
                  <FontAwesomeIcon icon={faCalendarAlt} style={{ color: "white", fontSize: "16px" }} />
                </div>
                <h3 style={{
                  fontSize: "20px",
                  fontWeight: "600",
                  color: "#2c3e50",
                  margin: 0,
                  ...styles.bold
                }}>
                  Schedule & Timing
                </h3>
              </div>

              <div style={{ display: "grid", gap: "20px", gridTemplateColumns: "1fr 1fr 1fr" }}>
                <div>
                  <label style={{
                    fontSize: "14px",
                    color: "#2c3e50",
                    fontWeight: "600",
                    marginBottom: "8px",
                    display: "block",
                    ...styles.subheading
                  }}>
                    Frequency *
                  </label>
                  <select
                    value={formData.frequency}
                    onChange={(e) => handleInputChange("frequency", e.target.value)}
                    style={{
                      width: "100%",
                      padding: "14px 16px",
                      border: "2px solid #e3e6ea",
                      borderRadius: "10px",
                      fontSize: "14px",
                      fontFamily: "Gilroy-Regular, sans-serif",
                      backgroundColor: "#ffffff",
                      cursor: "pointer",
                      ...styles.subheading
                    }}
                    onFocus={(e) => e.target.style.borderColor = "#8C181B"}
                    onBlur={(e) => e.target.style.borderColor = "#e3e6ea"}
                  >
                    <option value="daily">Daily (Every day)</option>
                    <option value="weekly">Weekly (Once a week)</option>
                    <option value="monthly">Monthly (Once a month)</option>
                    <option value="twice-daily">Twice Daily</option>
                    <option value="three-times-daily">Three Times Daily</option>
                    <option value="every-other-day">Every Other Day</option>
                  </select>
                </div>

                <div>
                  <label style={{
                    fontSize: "14px",
                    color: "#2c3e50",
                    fontWeight: "600",
                    marginBottom: "8px",
                    display: "block",
                    ...styles.subheading
                  }}>
                    Start Date *
                  </label>
                  <input
                    type="date"
                    value={formData.startDate}
                    onChange={(e) => handleInputChange("startDate", e.target.value)}
                    min={new Date().toISOString().split('T')[0]}
                    required
                    style={{
                      width: "100%",
                      padding: "14px 16px",
                      border: "2px solid #e3e6ea",
                      borderRadius: "10px",
                      fontSize: "14px",
                      fontFamily: "Gilroy-Regular, sans-serif",
                      backgroundColor: "#ffffff",
                      ...styles.subheading
                    }}
                    onFocus={(e) => e.target.style.borderColor = "#8C181B"}
                    onBlur={(e) => e.target.style.borderColor = "#e3e6ea"}
                  />
                </div>

                <div>
                  <label style={{
                    fontSize: "14px",
                    color: "#2c3e50",
                    fontWeight: "600",
                    marginBottom: "8px",
                    display: "block",
                    ...styles.subheading
                  }}>
                    End Date (Optional)
                  </label>
                  <input
                    type="date"
                    value={formData.endDate}
                    onChange={(e) => handleInputChange("endDate", e.target.value)}
                    min={formData.startDate}
                    style={{
                      width: "100%",
                      padding: "14px 16px",
                      border: "2px solid #e3e6ea",
                      borderRadius: "10px",
                      fontSize: "14px",
                      fontFamily: "Gilroy-Regular, sans-serif",
                      backgroundColor: "#ffffff",
                      ...styles.subheading
                    }}
                    onFocus={(e) => e.target.style.borderColor = "#8C181B"}
                    onBlur={(e) => e.target.style.borderColor = "#e3e6ea"}
                  />
                </div>
              </div>

              {/* Reminder Times */}
              <div style={{ marginTop: "24px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
                  <div>
                    <label style={{
                      fontSize: "14px",
                      color: "#2c3e50",
                      fontWeight: "600",
                      display: "block",
                      marginBottom: "4px",
                      ...styles.subheading
                    }}>
                      Reminder Times *
                    </label>
                    <p style={{
                      fontSize: "12px",
                      color: "#6c757d",
                      margin: 0,
                      ...styles.subheading
                    }}>
                      Set specific times for medication reminders
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={addTimeSlot}
                    style={{
                      backgroundColor: "#8C181B",
                      color: "white",
                      border: "none",
                      borderRadius: "8px",
                      padding: "10px 16px",
                      fontSize: "12px",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: "6px",
                      fontWeight: "500",
                      transition: "all 0.2s ease",
                      boxShadow: "0 2px 4px rgba(140, 24, 27, 0.2)",
                      ...styles.subheading
                    }}
                    onMouseEnter={(e) => {
                      e.target.style.backgroundColor = "#7a1519";
                      e.target.style.transform = "translateY(-1px)";
                    }}
                    onMouseLeave={(e) => {
                      e.target.style.backgroundColor = "#8C181B";
                      e.target.style.transform = "translateY(0)";
                    }}
                  >
                    <FontAwesomeIcon icon={faPlus} />
                    Add Time Slot
                  </button>
                </div>

                {/* Quick Time Suggestions */}
                <div style={{ marginBottom: "16px" }}>
                  <p style={{
                    fontSize: "12px",
                    color: "#6c757d",
                    margin: "0 0 8px 0",
                    ...styles.subheading
                  }}>
                    Quick suggestions:
                  </p>
                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    {["08:00", "12:00", "18:00", "22:00"].map((suggestedTime) => (
                      <button
                        key={suggestedTime}
                        type="button"
                        onClick={() => {
                          if (!formData.times.includes(suggestedTime)) {
                            handleInputChange("times", [...formData.times, suggestedTime]);
                          }
                        }}
                        style={{
                          backgroundColor: formData.times.includes(suggestedTime) ? "#8C181B" : "#f8f9fa",
                          color: formData.times.includes(suggestedTime) ? "white" : "#6c757d",
                          border: "1px solid #e3e6ea",
                          borderRadius: "6px",
                          padding: "6px 12px",
                          fontSize: "11px",
                          cursor: "pointer",
                          transition: "all 0.2s ease",
                          ...styles.subheading
                        }}
                        disabled={formData.times.includes(suggestedTime)}
                      >
                        {suggestedTime}
                      </button>
                    ))}
                  </div>
                </div>

                {formData.times.map((time, index) => (
                  <div key={index} style={{ 
                    display: "flex", 
                    gap: "12px", 
                    marginBottom: "12px", 
                    alignItems: "center",
                    padding: "12px",
                    backgroundColor: "#ffffff",
                    borderRadius: "10px",
                    border: "1px solid #e3e6ea"
                  }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", flex: 1 }}>
                      <FontAwesomeIcon icon={faClock} style={{ color: "#8C181B", fontSize: "14px" }} />
                      <input
                        type="time"
                        value={time}
                        onChange={(e) => handleTimeChange(index, e.target.value)}
                        style={{
                          flex: 1,
                          padding: "10px 14px",
                          border: "2px solid #e3e6ea",
                          borderRadius: "8px",
                          fontSize: "14px",
                          fontFamily: "Gilroy-Regular, sans-serif",
                          backgroundColor: "#ffffff",
                          ...styles.subheading
                        }}
                        onFocus={(e) => e.target.style.borderColor = "#8C181B"}
                        onBlur={(e) => e.target.style.borderColor = "#e3e6ea"}
                      />
                      <span style={{
                        fontSize: "12px",
                        color: "#6c757d",
                        minWidth: "80px",
                        ...styles.subheading
                      }}>
                        Reminder {index + 1}
                      </span>
                    </div>
                    {formData.times.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeTimeSlot(index)}
                        style={{
                          backgroundColor: "#dc3545",
                          color: "white",
                          border: "none",
                          borderRadius: "8px",
                          padding: "10px 12px",
                          cursor: "pointer",
                          fontSize: "12px",
                          transition: "all 0.2s ease",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center"
                        }}
                        onMouseEnter={(e) => {
                          e.target.style.backgroundColor = "#c82333";
                          e.target.style.transform = "scale(1.05)";
                        }}
                        onMouseLeave={(e) => {
                          e.target.style.backgroundColor = "#dc3545";
                          e.target.style.transform = "scale(1)";
                        }}
                        title="Remove this time slot"
                      >
                        <FontAwesomeIcon icon={faTimes} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Alert Settings */}
            <div style={{
              backgroundColor: "#fafbfc",
              padding: "24px",
              borderRadius: "12px",
              border: "1px solid #e3e6ea"
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "20px" }}>
                <div style={{
                  backgroundColor: "#8C181B",
                  borderRadius: "8px",
                  padding: "8px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center"
                }}>
                  <FontAwesomeIcon icon={faEnvelope} style={{ color: "white", fontSize: "16px" }} />
                </div>
                <h3 style={{
                  fontSize: "20px",
                  fontWeight: "600",
                  color: "#2c3e50",
                  margin: 0,
                  ...styles.bold
                }}>
                  Notification Preferences
                </h3>
              </div>

              <p style={{
                fontSize: "14px",
                color: "#6c757d",
                margin: "0 0 20px 0",
                ...styles.subheading
              }}>
                Choose how you'd like to receive medication reminders. You can select multiple options.
              </p>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px" }}>
                <label style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: "12px",
                  cursor: "pointer",
                  fontSize: "15px",
                  padding: "20px",
                  borderRadius: "12px",
                  border: formData.alertTypes.email ? "2px solid #8C181B" : "2px solid #e3e6ea",
                  backgroundColor: formData.alertTypes.email ? "#fef2f2" : "#ffffff",
                  transition: "all 0.3s ease",
                  ...styles.subheading
                }}
                onMouseEnter={(e) => {
                  if (!formData.alertTypes.email) {
                    e.target.style.borderColor = "#8C181B";
                    e.target.style.backgroundColor = "#fef9f9";
                  }
                }}
                onMouseLeave={(e) => {
                  if (!formData.alertTypes.email) {
                    e.target.style.borderColor = "#e3e6ea";
                    e.target.style.backgroundColor = "#ffffff";
                  }
                }}
                >
                  <input
                    type="checkbox"
                    checked={formData.alertTypes.email}
                    onChange={(e) => handleAlertTypeChange("email", e.target.checked)}
                    style={{ 
                      width: "20px", 
                      height: "20px", 
                      accentColor: "#8C181B",
                      marginTop: "2px"
                    }}
                  />
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "6px" }}>
                      <FontAwesomeIcon icon={faEnvelope} style={{ color: "#8C181B", fontSize: "16px" }} />
                      <span style={{ fontWeight: "600", color: "#2c3e50" }}>Email Notifications</span>
                    </div>
                    <p style={{ 
                      fontSize: "13px", 
                      color: "#6c757d", 
                      margin: 0,
                      lineHeight: "1.4"
                    }}>
                      Receive detailed reminders via email with medication information and instructions.
                    </p>
                  </div>
                </label>

                <label style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: "12px",
                  cursor: "pointer",
                  fontSize: "15px",
                  padding: "20px",
                  borderRadius: "12px",
                  border: formData.alertTypes.sms ? "2px solid #28a745" : "2px solid #e3e6ea",
                  backgroundColor: formData.alertTypes.sms ? "#f0f9ff" : "#ffffff",
                  transition: "all 0.3s ease",
                  ...styles.subheading
                }}
                onMouseEnter={(e) => {
                  if (!formData.alertTypes.sms) {
                    e.target.style.borderColor = "#28a745";
                    e.target.style.backgroundColor = "#f8fcf8";
                  }
                }}
                onMouseLeave={(e) => {
                  if (!formData.alertTypes.sms) {
                    e.target.style.borderColor = "#e3e6ea";
                    e.target.style.backgroundColor = "#ffffff";
                  }
                }}
                >
                  <input
                    type="checkbox"
                    checked={formData.alertTypes.sms}
                    onChange={(e) => handleAlertTypeChange("sms", e.target.checked)}
                    style={{ 
                      width: "20px", 
                      height: "20px", 
                      accentColor: "#28a745",
                      marginTop: "2px"
                    }}
                  />
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "6px" }}>
                      <FontAwesomeIcon icon={faSms} style={{ color: "#28a745", fontSize: "16px" }} />
                      <span style={{ fontWeight: "600", color: "#2c3e50" }}>SMS Notifications</span>
                    </div>
                    <p style={{ 
                      fontSize: "13px", 
                      color: "#6c757d", 
                      margin: 0,
                      lineHeight: "1.4"
                    }}>
                      Get instant text message alerts on your mobile phone for quick reminders.
                    </p>
                  </div>
                </label>
              </div>

              {(!formData.alertTypes.email && !formData.alertTypes.sms) && (
                <div style={{
                  marginTop: "16px",
                  padding: "12px 16px",
                  backgroundColor: "#fff3cd",
                  border: "1px solid #ffeaa7",
                  borderRadius: "8px",
                  display: "flex",
                  alignItems: "center",
                  gap: "8px"
                }}>
                  <FontAwesomeIcon icon={faTimes} style={{ color: "#856404" }} />
                  <span style={{ fontSize: "13px", color: "#856404", ...styles.subheading }}>
                    Please select at least one notification method to receive reminders.
                  </span>
                </div>
              )}
            </div>

            {/* Preview Summary */}
            <div style={{
              background: "linear-gradient(135deg, #fef2f2 0%, #fef9f9 100%)",
              padding: "24px",
              borderRadius: "12px",
              border: "2px solid #8C181B"
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "20px" }}>
                <div style={{
                  backgroundColor: "#8C181B",
                  borderRadius: "8px",
                  padding: "8px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center"
                }}>
                  <FontAwesomeIcon icon={faCalendarWeek} style={{ color: "white", fontSize: "16px" }} />
                </div>
                <h3 style={{
                  fontSize: "20px",
                  fontWeight: "600",
                  color: "#8C181B",
                  margin: 0,
                  ...styles.bold
                }}>
                  Medication Schedule Preview
                </h3>
              </div>

              <div style={{ 
                backgroundColor: "#ffffff",
                padding: "20px",
                borderRadius: "10px",
                border: "1px solid #f0f0f0",
                marginBottom: "20px"
              }}>
                <div style={{ 
                  display: "grid", 
                  gap: "16px",
                  gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))"
                }}>
                  <div style={{ 
                    padding: "16px",
                    backgroundColor: "#f8f9fa",
                    borderRadius: "8px",
                    border: "1px solid #e9ecef"
                  }}>
                    <h4 style={{ 
                      margin: "0 0 12px 0",
                      fontSize: "16px",
                      fontWeight: "600",
                      color: "#2c3e50",
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                      ...styles.bold
                    }}>
                      <FontAwesomeIcon icon={faPills} style={{ color: "#8C181B" }} />
                      Medication Details
                    </h4>
                    <div style={{ ...styles.subheading, fontSize: "14px", lineHeight: "1.5" }}>
                      <p style={{ margin: "0 0 6px 0" }}>
                        <strong>Name:</strong> {formData.medicationName || "Please enter medication name"}
                      </p>
                      <p style={{ margin: "0 0 6px 0" }}>
                        <strong>Dosage:</strong> {formData.dosage || "Please enter dosage"}
                      </p>
                      <p style={{ margin: "0 0 6px 0" }}>
                        <strong>Frequency:</strong> {formData.frequency.charAt(0).toUpperCase() + formData.frequency.slice(1).replace('-', ' ')}
                      </p>
                      <p style={{ margin: 0 }}>
                        <strong>Duration:</strong> {formData.startDate} {formData.endDate ? `to ${formData.endDate}` : '(ongoing)'}
                      </p>
                    </div>
                  </div>

                  <div style={{ 
                    padding: "16px",
                    backgroundColor: "#f8f9fa",
                    borderRadius: "8px",
                    border: "1px solid #e9ecef"
                  }}>
                    <h4 style={{ 
                      margin: "0 0 12px 0",
                      fontSize: "16px",
                      fontWeight: "600",
                      color: "#2c3e50",
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                      ...styles.bold
                    }}>
                      <FontAwesomeIcon icon={faClock} style={{ color: "#8C181B" }} />
                      Daily Schedule
                    </h4>
                    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                      {formData.times.map((time, index) => {
                        const timeObj = new Date(`2000-01-01T${time}`);
                        const formattedTime = timeObj.toLocaleTimeString([], { 
                          hour: '2-digit', 
                          minute: '2-digit',
                          hour12: true 
                        });
                        return (
                          <div key={index} style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "8px",
                            padding: "8px 12px",
                            backgroundColor: "#ffffff",
                            borderRadius: "6px",
                            border: "1px solid #e3e6ea",
                            ...styles.subheading
                          }}>
                            <div style={{
                              width: "8px",
                              height: "8px",
                              borderRadius: "50%",
                              backgroundColor: "#8C181B"
                            }}></div>
                            <span style={{ fontSize: "14px", fontWeight: "500" }}>
                              {formattedTime}
                            </span>
                            <span style={{ fontSize: "12px", color: "#6c757d" }}>
                              - {formData.medicationName || "Medication"} ({formData.dosage || "dosage"})
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* Notification Summary */}
              <div style={{
                backgroundColor: "#ffffff",
                padding: "16px",
                borderRadius: "8px",
                border: "1px solid #f0f0f0"
              }}>
                <h4 style={{
                  margin: "0 0 12px 0",
                  fontSize: "14px",
                  fontWeight: "600",
                  color: "#2c3e50",
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  ...styles.bold
                }}>
                  <FontAwesomeIcon icon={faEnvelope} style={{ color: "#8C181B" }} />
                  Notification Preferences
                </h4>
                <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
                  {Object.entries(formData.alertTypes).filter(([_, enabled]) => enabled).map(([type, _]) => (
                    <span key={type} style={{
                      padding: "4px 12px",
                      backgroundColor: type === 'email' ? '#e3f2fd' : '#e8f5e9',
                      color: type === 'email' ? '#1976d2' : '#28a745',
                      borderRadius: "6px",
                      fontSize: "12px",
                      fontWeight: "500",
                      display: "flex",
                      alignItems: "center",
                      gap: "4px",
                      ...styles.subheading
                    }}>
                      <FontAwesomeIcon icon={type === 'email' ? faEnvelope : faSms} />
                      {type.charAt(0).toUpperCase() + type.slice(1)}
                    </span>
                  ))}
                  {Object.entries(formData.alertTypes).filter(([_, enabled]) => enabled).length === 0 && (
                    <span style={{
                      padding: "4px 12px",
                      backgroundColor: "#fff3cd",
                      color: "#856404",
                      borderRadius: "6px",
                      fontSize: "12px",
                      fontWeight: "500",
                      ...styles.subheading
                    }}>
                      No notifications selected
                    </span>
                  )}
                </div>
                {formData.notes && (
                  <div style={{ marginTop: "12px" }}>
                    <p style={{ 
                      margin: "0 0 4px 0", 
                      fontSize: "13px", 
                      fontWeight: "600", 
                      color: "#2c3e50",
                      ...styles.subheading 
                    }}>
                      Additional Notes:
                    </p>
                    <p style={{ 
                      margin: 0, 
                      fontSize: "13px", 
                      color: "#6c757d",
                      fontStyle: "italic",
                      ...styles.subheading 
                    }}>
                      "{formData.notes}"
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Submit Buttons */}
            <div style={{ display: "flex", gap: "16px", justifyContent: "flex-end", paddingTop: "8px" }}>
              <button
                type="button"
                onClick={() => setActiveView("dashboard")}
                disabled={loading}
                style={{
                  backgroundColor: "#6c757d",
                  color: "white",
                  border: "none",
                  borderRadius: "10px",
                  padding: "14px 28px",
                  fontSize: "14px",
                  fontWeight: "600",
                  cursor: loading ? "not-allowed" : "pointer",
                  transition: "all 0.2s ease",
                  opacity: loading ? 0.7 : 1,
                  ...styles.subheading
                }}
                onMouseEnter={(e) => !loading && (e.target.style.backgroundColor = "#5a6268")}
                onMouseLeave={(e) => !loading && (e.target.style.backgroundColor = "#6c757d")}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                style={{
                  backgroundColor: "#8C181B",
                  color: "white",
                  border: "none",
                  borderRadius: "10px",
                  padding: "14px 28px",
                  fontSize: "14px",
                  fontWeight: "600",
                  cursor: loading ? "not-allowed" : "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  transition: "all 0.2s ease",
                  opacity: loading ? 0.7 : 1,
                  ...styles.subheading
                }}
                onMouseEnter={(e) => !loading && (e.target.style.backgroundColor = "#7a1519")}
                onMouseLeave={(e) => !loading && (e.target.style.backgroundColor = "#8C181B")}
              >
                {loading && <FontAwesomeIcon icon={faSpinner} spin />}
                {editingReminder ? "Update Reminder" : "Create Reminder"}
              </button>
            </div>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
      {/* Header */}
      <div style={{
        backgroundColor: "#ffffff",
        borderRadius: "16px",
        padding: "32px",
        boxShadow: "0 4px 20px rgba(140, 24, 27, 0.08)",
        border: "1px solid #f0f0f0",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center"
      }}>
        <div>
          <h1 style={{
            fontSize: "32px",
            fontWeight: "700",
            color: "#8C181B",
            margin: "0 0 8px 0",
            ...styles.bold
          }}>
            Medication Reminders
          </h1>
          <p style={{
            fontSize: "16px",
            color: "#6c757d",
            margin: 0,
            ...styles.subheading
          }}>
            Manage your medication schedule and track adherence professionally
          </p>
        </div>
        <button
          onClick={() => setActiveView("add")}
          disabled={loading}
          style={{
            backgroundColor: "#8C181B",
            color: "white",
            border: "none",
            borderRadius: "12px",
            padding: "16px 24px",
            fontSize: "14px",
            fontWeight: "600",
            cursor: loading ? "not-allowed" : "pointer",
            display: "flex",
            alignItems: "center",
            gap: "10px",
            transition: "all 0.2s ease",
            boxShadow: "0 2px 8px rgba(140, 24, 27, 0.2)",
            opacity: loading ? 0.7 : 1,
            ...styles.subheading
          }}
          onMouseEnter={(e) => !loading && (e.target.style.transform = "translateY(-2px)")}
          onMouseLeave={(e) => !loading && (e.target.style.transform = "translateY(0)")}
        >
          <FontAwesomeIcon icon={faPlus} />
          Add New Reminder
        </button>
      </div>

      {/* Today's Schedule */}
      <div style={{
        backgroundColor: "#ffffff",
        borderRadius: "16px",
        padding: "32px",
        boxShadow: "0 4px 20px rgba(140, 24, 27, 0.08)",
        border: "1px solid #f0f0f0"
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "24px" }}>
          <div style={{
            backgroundColor: "#28a745",
            borderRadius: "10px",
            padding: "10px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center"
          }}>
            <FontAwesomeIcon icon={faCalendarDay} style={{ color: "white", fontSize: "18px" }} />
          </div>
          <h2 style={{
            fontSize: "24px",
            fontWeight: "600",
            color: "#2c3e50",
            margin: 0,
            ...styles.bold
          }}>
            Today's Schedule
          </h2>
        </div>

        {loading ? (
          <div style={{
            textAlign: "center",
            padding: "40px",
            color: "#6c757d",
            ...styles.subheading
          }}>
            <FontAwesomeIcon icon={faSpinner} spin style={{ fontSize: "32px", marginBottom: "16px" }} />
            <p>Loading today's medications...</p>
          </div>
        ) : getTodaysRemindersData().length === 0 ? (
          <div style={{
            textAlign: "center",
            padding: "48px",
            color: "#6c757d",
            backgroundColor: "#f8f9fa",
            borderRadius: "12px",
            border: "2px dashed #e9ecef",
            ...styles.subheading
          }}>
            <FontAwesomeIcon icon={faPills} style={{ fontSize: "48px", marginBottom: "16px", opacity: 0.3 }} />
            <h4 style={{ margin: "0 0 8px 0", fontSize: "18px", fontWeight: "600", ...styles.bold }}>No medications scheduled for today</h4>
            <p style={{ margin: 0 }}>Add a new reminder to get started with your medication schedule</p>
          </div>
        ) : (
          <div style={{ display: "grid", gap: "16px" }}>
            {getTodaysRemindersData().map(reminder => (
              <div key={reminder.id} style={{
                border: "2px solid #e9ecef",
                borderRadius: "14px",
                padding: "24px",
                backgroundColor: "#fafbfc",
                transition: "all 0.2s ease"
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.borderColor = "#8C181B";
                e.currentTarget.style.backgroundColor = "#ffffff";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = "#e9ecef";
                e.currentTarget.style.backgroundColor = "#fafbfc";
              }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div style={{ flex: 1 }}>
                    <h4 style={{
                      fontSize: "20px",
                      fontWeight: "600",
                      color: "#8C181B",
                      margin: "0 0 8px 0",
                      ...styles.bold
                    }}>
                      {reminder.medicationName}
                    </h4>
                    <p style={{
                      fontSize: "14px",
                      color: "#6c757d",
                      margin: "0 0 16px 0",
                      ...styles.subheading
                    }}>
                      {reminder.dosage} • {reminder.frequency}
                    </p>
                    <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
                      {reminder.times.map((time, index) => {
                        const today = new Date().toISOString().split('T')[0];
                        const adherenceKey = `${today}-${time}`;
                        const isTaken = reminder.adherence?.includes(adherenceKey);
                        
                        return (
                          <button
                            key={index}
                            onClick={() => markAsTaken(reminder.id, today, time)}
                            style={{
                              backgroundColor: isTaken ? "#28a745" : "#8C181B",
                              color: "white",
                              border: "none",
                              borderRadius: "8px",
                              padding: "10px 16px",
                              fontSize: "13px",
                              fontWeight: "500",
                              cursor: "pointer",
                              display: "flex",
                              alignItems: "center",
                              gap: "6px",
                              transition: "all 0.2s ease",
                              ...styles.subheading
                            }}
                            onMouseEnter={(e) => e.target.style.transform = "scale(1.05)"}
                            onMouseLeave={(e) => e.target.style.transform = "scale(1)"}
                          >
                            <FontAwesomeIcon icon={isTaken ? faCheck : faClock} />
                            {time} {isTaken ? "✓ Taken" : ""}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                    {reminder.streak > 0 && (
                      <div style={{
                        backgroundColor: "#ff6b35",
                        color: "white",
                        borderRadius: "8px",
                        padding: "6px 12px",
                        fontSize: "12px",
                        fontWeight: "600",
                        display: "flex",
                        alignItems: "center",
                        gap: "6px",
                        ...styles.subheading
                      }}>
                        <FontAwesomeIcon icon={faFire} />
                        {reminder.streak} day streak
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* All Reminders */}
      <div style={{
        backgroundColor: "#ffffff",
        borderRadius: "16px",
        padding: "32px",
        boxShadow: "0 4px 20px rgba(140, 24, 27, 0.08)",
        border: "1px solid #f0f0f0"
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "24px" }}>
          <div style={{
            backgroundColor: "#8C181B",
            borderRadius: "10px",
            padding: "10px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center"
          }}>
            <FontAwesomeIcon icon={faPills} style={{ color: "white", fontSize: "18px" }} />
          </div>
          <h2 style={{
            fontSize: "24px",
            fontWeight: "600",
            color: "#2c3e50",
            margin: 0,
            ...styles.bold
          }}>
            All Medication Reminders
          </h2>
        </div>

        {loading ? (
          <div style={{
            textAlign: "center",
            padding: "40px",
            color: "#6c757d",
            ...styles.subheading
          }}>
            <FontAwesomeIcon icon={faSpinner} spin style={{ fontSize: "32px", marginBottom: "16px" }} />
            <p>Loading medication reminders...</p>
          </div>
        ) : reminders.length === 0 ? (
          <div style={{
            textAlign: "center",
            padding: "48px",
            color: "#6c757d",
            backgroundColor: "#f8f9fa",
            borderRadius: "12px",
            border: "2px dashed #e9ecef",
            ...styles.subheading
          }}>
            <FontAwesomeIcon icon={faPills} style={{ fontSize: "48px", marginBottom: "16px", opacity: 0.3 }} />
            <h4 style={{ margin: "0 0 8px 0", fontSize: "18px", fontWeight: "600", ...styles.bold }}>No medication reminders created yet</h4>
            <p style={{ margin: "0 0 16px 0" }}>Start managing your medication schedule effectively</p>
            <button
              onClick={() => setActiveView("add")}
              style={{
                backgroundColor: "#8C181B",
                color: "white",
                border: "none",
                borderRadius: "8px",
                padding: "12px 24px",
                fontSize: "14px",
                fontWeight: "600",
                cursor: "pointer",
                transition: "all 0.2s ease",
                ...styles.subheading
              }}
            >
              Create Your First Reminder
            </button>
          </div>
        ) : (
          <div style={{ display: "grid", gap: "16px" }}>
            {reminders.map(reminder => (
              <div key={reminder.id} style={{
                border: "2px solid #e9ecef",
                borderRadius: "14px",
                padding: "24px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                backgroundColor: "#fafbfc",
                transition: "all 0.2s ease"
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.borderColor = "#8C181B";
                e.currentTarget.style.backgroundColor = "#ffffff";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = "#e9ecef";
                e.currentTarget.style.backgroundColor = "#fafbfc";
              }}
              >
                <div style={{ flex: 1 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "10px" }}>
                    <h4 style={{
                      fontSize: "20px",
                      fontWeight: "600",
                      color: "#8C181B",
                      margin: 0,
                      ...styles.bold
                    }}>
                      {reminder.medicationName}
                    </h4>
                    {reminder.streak > 0 && (
                      <div style={{
                        backgroundColor: "#ff6b35",
                        color: "white",
                        borderRadius: "6px",
                        padding: "4px 8px",
                        fontSize: "12px",
                        fontWeight: "600",
                        display: "flex",
                        alignItems: "center",
                        gap: "4px",
                        ...styles.subheading
                      }}>
                        <FontAwesomeIcon icon={faFire} />
                        {reminder.streak}
                      </div>
                    )}
                  </div>
                  <p style={{
                    fontSize: "14px",
                    color: "#6c757d",
                    margin: "0 0 12px 0",
                    ...styles.subheading
                  }}>
                    {reminder.dosage} • {reminder.frequency} • {reminder.times.join(", ")}
                  </p>
                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    {reminder.alertTypes.email && (
                      <span style={{
                        backgroundColor: "#e3f2fd",
                        color: "#1976d2",
                        padding: "4px 10px",
                        borderRadius: "6px",
                        fontSize: "11px",
                        fontWeight: "500",
                        ...styles.subheading
                      }}>
                        <FontAwesomeIcon icon={faEnvelope} /> Email
                      </span>
                    )}
                    {reminder.alertTypes.sms && (
                      <span style={{
                        backgroundColor: "#e8f5e9",
                        color: "#28a745",
                        padding: "4px 10px",
                        borderRadius: "6px",
                        fontSize: "11px",
                        fontWeight: "500",
                        ...styles.subheading
                      }}>
                        <FontAwesomeIcon icon={faSms} /> SMS
                      </span>
                    )}
                  </div>
                </div>
                <div style={{ display: "flex", gap: "12px" }}>
                  <button
                    onClick={() => handleEdit(reminder)}
                    disabled={loading}
                    style={{
                      backgroundColor: "#28a745",
                      color: "white",
                      border: "none",
                      borderRadius: "8px",
                      padding: "10px 16px",
                      fontSize: "12px",
                      fontWeight: "500",
                      cursor: loading ? "not-allowed" : "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: "6px",
                      transition: "all 0.2s ease",
                      opacity: loading ? 0.7 : 1,
                      ...styles.subheading
                    }}
                    onMouseEnter={(e) => !loading && (e.target.style.backgroundColor = "#218838")}
                    onMouseLeave={(e) => !loading && (e.target.style.backgroundColor = "#28a745")}
                  >
                    <FontAwesomeIcon icon={faEdit} />
                    Edit
                  </button>
                  <button
                    onClick={() => handleDelete(reminder.id)}
                    disabled={loading}
                    style={{
                      backgroundColor: "#dc3545",
                      color: "white",
                      border: "none",
                      borderRadius: "8px",
                      padding: "10px 16px",
                      fontSize: "12px",
                      fontWeight: "500",
                      cursor: loading ? "not-allowed" : "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: "6px",
                      transition: "all 0.2s ease",
                      opacity: loading ? 0.7 : 1,
                      ...styles.subheading
                    }}
                    onMouseEnter={(e) => !loading && (e.target.style.backgroundColor = "#c82333")}
                    onMouseLeave={(e) => !loading && (e.target.style.backgroundColor = "#dc3545")}
                  >
                    <FontAwesomeIcon icon={faTrash} />
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Adherence Statistics */}
      {reminders.length > 0 && (
        <div style={{
          backgroundColor: "#ffffff",
          borderRadius: "16px",
          padding: "32px",
          boxShadow: "0 4px 20px rgba(140, 24, 27, 0.08)",
          border: "1px solid #f0f0f0"
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "24px" }}>
            <div style={{
              backgroundColor: "#17a2b8",
              borderRadius: "10px",
              padding: "10px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center"
            }}>
              <FontAwesomeIcon icon={faChartLine} style={{ color: "white", fontSize: "18px" }} />
            </div>
            <h2 style={{
              fontSize: "24px",
              fontWeight: "600",
              color: "#2c3e50",
              margin: 0,
              ...styles.bold
            }}>
              Adherence Statistics
            </h2>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "20px" }}>
            <div style={{
              background: "linear-gradient(135deg, #e8f5e9 0%, #f1f8e9 100%)",
              padding: "24px",
              borderRadius: "12px",
              textAlign: "center",
              border: "2px solid #28a745"
            }}>
              <FontAwesomeIcon icon={faChartLine} style={{ fontSize: "28px", color: "#28a745", marginBottom: "12px" }} />
              <h4 style={{
                fontSize: "28px",
                fontWeight: "700",
                color: "#28a745",
                margin: "0 0 8px 0",
                ...styles.bold
              }}>
                {Math.max(...reminders.map(r => r.streak || 0))}
              </h4>
              <p style={{
                fontSize: "14px",
                color: "#666",
                margin: 0,
                fontWeight: "500",
                ...styles.subheading
              }}>
                Best Streak (days)
              </p>
            </div>

            <div style={{
              background: "linear-gradient(135deg, #fff3cd 0%, #fef9e7 100%)",
              padding: "24px",
              borderRadius: "12px",
              textAlign: "center",
              border: "2px solid #856404"
            }}>
              <FontAwesomeIcon icon={faPills} style={{ fontSize: "28px", color: "#856404", marginBottom: "12px" }} />
              <h4 style={{
                fontSize: "28px",
                fontWeight: "700",
                color: "#856404",
                margin: "0 0 8px 0",
                ...styles.bold
              }}>
                {reminders.length}
              </h4>
              <p style={{
                fontSize: "14px",
                color: "#666",
                margin: 0,
                fontWeight: "500",
                ...styles.subheading
              }}>
                Active Medications
              </p>
            </div>

            <div style={{
              background: "linear-gradient(135deg, #f8d7da 0%, #fce4ec 100%)",
              padding: "24px",
              borderRadius: "12px",
              textAlign: "center",
              border: "2px solid #721c24"
            }}>
              <FontAwesomeIcon icon={faFire} style={{ fontSize: "28px", color: "#721c24", marginBottom: "12px" }} />
              <h4 style={{
                fontSize: "28px",
                fontWeight: "700",
                color: "#721c24",
                margin: "0 0 8px 0",
                ...styles.bold
              }}>
                {reminders.filter(r => (r.streak || 0) > 0).length}
              </h4>
              <p style={{
                fontSize: "14px",
                color: "#666",
                margin: 0,
                fontWeight: "500",
                ...styles.subheading
              }}>
                Active Streaks
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MedicationReminder;
