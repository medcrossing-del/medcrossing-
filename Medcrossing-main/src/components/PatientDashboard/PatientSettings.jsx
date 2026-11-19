"use client";
import React, { useState, useEffect } from "react";
import Image from "next/image";
import { uploadImageToStorage, updateUserProfile, getUserProfile } from "../../lib/auth";
import {
  buildPhoneProfileData,
  countryCodeOptions,
  splitPhoneNumberForForm,
} from "../../utils/countryCodeHelpers";
import ChangePasswordModal from "../ChangePasswordModal/ChangePasswordModal";
import { auth } from "../../lib/firebase";

const resolveProfilePhone = (profileData = {}, fallbackCountryCode = "+92") => {
  const sourcePhone =
    profileData.phoneNumber ||
    profileData.fullPhoneNumber ||
    profileData.phone ||
    profileData.mobileNumber ||
    profileData.contactNumber ||
    "";

  return splitPhoneNumberForForm(
    sourcePhone,
    profileData.countryCode,
    fallbackCountryCode,
  );
};

const PatientSettings = ({ styles }) => {
  const [formData, setFormData] = useState({
    firstName: "John",
    lastName: "Doe",
    email: "john.doe@example.com",
    phone: "",
    countryCode: "+92",
    age: "30",
    gender: "male",
    address: "123 Main Street, City, State",
    emergencyContact: "Jane Doe - 987 654 3210",
    bloodType: "O+",
    allergies: "None",
    profileImage: "/images/profileavatar.svg"
  });

  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [loading, setLoading] = useState(false);
  const [imageUploading, setImageUploading] = useState(false);
  const [showImageModal, setShowImageModal] = useState(false);
  const [showChangePasswordModal, setShowChangePasswordModal] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [isTablet, setIsTablet] = useState(false);

  // Check screen size
  useEffect(() => {
    const checkScreenSize = () => {
      const width = window.innerWidth;
      setIsMobile(width < 768);
      setIsTablet(width >= 768 && width < 1024);
    };
    
    checkScreenSize();
    window.addEventListener('resize', checkScreenSize);
    return () => window.removeEventListener('resize', checkScreenSize);
  }, []);

  // Load patient data from Firestore on component mount
  useEffect(() => {
    const applyProfileToForm = (userData = {}) => {
      setFormData((prev) => {
        const phoneData = resolveProfilePhone(
          userData,
          prev.countryCode || "+92",
        );

        return {
          ...prev,
          firstName: userData.firstName || prev.firstName,
          lastName: userData.lastName || prev.lastName,
          email: userData.email || prev.email,
          phone: phoneData.localPhone,
          countryCode: phoneData.countryCode || prev.countryCode,
          age: userData.age || prev.age,
          gender: userData.gender || prev.gender,
          address: userData.address || prev.address,
          emergencyContact: userData.emergencyContact || prev.emergencyContact,
          bloodType: userData.bloodType || prev.bloodType,
          allergies: userData.allergies || prev.allergies,
          profileImage:
            userData.profileImage || userData.profilePicture || prev.profileImage,
        };
      });

      if (userData.notificationPrefs) {
        setNotificationsEnabled(userData.notificationPrefs.general !== false);
      }
    };

    const loadFromLocalStorage = () => {
      const storedUserData = localStorage.getItem("userData");
      if (!storedUserData) {
        return;
      }

      try {
        const userData = JSON.parse(storedUserData);
        applyProfileToForm(userData);
      } catch (error) {
        console.error("Error parsing stored user data:", error);
      }
    };

    const loadPatientData = async () => {
      const user = auth.currentUser;

      if (user) {
        try {
          const result = await getUserProfile(user.uid);
          if (result.success && result.userData) {
            applyProfileToForm(result.userData);
          } else {
            loadFromLocalStorage();
          }
        } catch (error) {
          console.error("Error loading patient data:", error);
          loadFromLocalStorage();
        }
      } else {
        loadFromLocalStorage();
      }

      const storedNotificationPrefs = localStorage.getItem(
        "patientNotificationPrefs",
      );
      if (storedNotificationPrefs) {
        try {
          const prefs = JSON.parse(storedNotificationPrefs);
          setNotificationsEnabled(prefs.general !== false);
        } catch (error) {
          console.error("Error parsing notification preferences:", error);
        }
      }
    };

    // Check if we're on the client side
    if (typeof window !== "undefined") {
      loadPatientData();
    }
  }, []);

  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleImageChange = async (event) => {
    const file = event.target.files[0];
    if (file) {
      // Validate file size (max 5MB)
      if (file.size > 5 * 1024 * 1024) {
        alert("Image size should be less than 5MB");
        return;
      }

      // Validate file type
      if (!file.type.startsWith('image/')) {
        alert("Please select a valid image file");
        return;
      }

      setImageUploading(true);

      try {
        const user = auth.currentUser;
        if (user) {
          // Upload to Firebase Storage
          const fileName = `patient_${user.uid}_${Date.now()}.${file.name.split('.').pop()}`;
          const result = await uploadImageToStorage(file, 'profile_images', fileName);

          if (result.success) {
            setFormData(prev => ({
              ...prev,
              profileImage: result.url
            }));

            // Update profile in Firestore immediately
            const updateResult = await updateUserProfile(user.uid, {
              profileImage: result.url
            });

            if (updateResult.success) {
              alert("✅ Profile image uploaded and saved successfully!");
            } else {
              alert("⚠️ Image uploaded but failed to save to profile. Please save changes manually.");
            }
          } else {
            alert("❌ Failed to upload image: " + result.error);
          }
        } else {
          // Fallback to local preview if not authenticated
          const reader = new FileReader();
          reader.onload = (e) => {
            setFormData(prev => ({
              ...prev,
              profileImage: e.target.result
            }));
          };
          reader.readAsDataURL(file);
          alert("✅ Image preview updated! Please save changes to persist.");
        }
      } catch (error) {
        console.error("Error uploading image:", error);
        alert("❌ Failed to upload image. Please try again.");
      }

      setImageUploading(false);
    }
  };

  const handleSaveChanges = async () => {
    setLoading(true);

    try {
      const phoneData = buildPhoneProfileData(
        formData.phone,
        formData.countryCode,
        "+92",
      );
      const user = auth.currentUser;
      if (user) {
        // Save to Firestore
        const profileData = {
          firstName: formData.firstName,
          lastName: formData.lastName,
          email: formData.email,
          phone: phoneData.localPhone,
          phoneNumber: phoneData.phoneNumber,
          countryCode: phoneData.countryCode,
          fullPhoneNumber: phoneData.fullPhoneNumber,
          age: formData.age,
          gender: formData.gender,
          address: formData.address,
          emergencyContact: formData.emergencyContact,
          bloodType: formData.bloodType,
          allergies: formData.allergies,
          profileImage: formData.profileImage,
          notificationPrefs: {
            general: notificationsEnabled
          },
          updatedAt: new Date().toISOString()
        };

        const result = await updateUserProfile(user.uid, profileData);

        if (result.success) {
          // Also update localStorage for immediate UI updates
          const currentUserData = JSON.parse(localStorage.getItem("userData") || "{}");
          const updatedUserData = { ...currentUserData, ...profileData };
          localStorage.setItem("userData", JSON.stringify(updatedUserData));

          setFormData((prev) => ({
            ...prev,
            phone: phoneData.localPhone,
            countryCode: phoneData.countryCode,
          }));

          alert("✅ Patient profile updated successfully in database!");
        } else {
          alert("❌ Failed to save profile: " + result.error);
        }
      } else {
        // Fallback to localStorage if not authenticated
        const currentUserData = JSON.parse(localStorage.getItem("userData") || "{}");
        const updatedUserData = {
          ...currentUserData,
          firstName: formData.firstName,
          lastName: formData.lastName,
          email: formData.email,
          phone: phoneData.localPhone,
          phoneNumber: phoneData.phoneNumber,
          countryCode: phoneData.countryCode,
          fullPhoneNumber: phoneData.fullPhoneNumber,
          age: formData.age,
          gender: formData.gender,
          address: formData.address,
          emergencyContact: formData.emergencyContact,
          bloodType: formData.bloodType,
          allergies: formData.allergies,
          profileImage: formData.profileImage,
          updatedAt: new Date().toISOString()
        };

        localStorage.setItem("userData", JSON.stringify(updatedUserData));

        setFormData((prev) => ({
          ...prev,
          phone: phoneData.localPhone,
          countryCode: phoneData.countryCode,
        }));

        // Save notification preferences
        const notificationPrefs = {
          general: notificationsEnabled
        };
        localStorage.setItem("patientNotificationPrefs", JSON.stringify(notificationPrefs));

        alert("✅ Patient profile updated successfully!");
      }
    } catch (error) {
      console.error("Error saving patient data:", error);
      alert("❌ Failed to save profile. Please try again.");
    }

    setLoading(false);
  };

  const handleChangePassword = () => {
    setShowChangePasswordModal(true);
  };

  const handleNotificationChange = async (value) => {
    setNotificationsEnabled(value);

    const notificationPrefs = {
      general: value
    };

    // Save immediately to localStorage
    localStorage.setItem("patientNotificationPrefs", JSON.stringify(notificationPrefs));

    // If authenticated, also save to Firestore
    const user = auth.currentUser;
    if (user) {
      try {
        await updateUserProfile(user.uid, { notificationPrefs });
      } catch (error) {
        console.error("Error saving notification preferences:", error);
      }
    }
  };

  return (
    <div style={{ 
      display: "flex", 
      gap: isMobile ? "15px" : "20px", 
      flexWrap: "wrap",
      flexDirection: isMobile ? "column" : "row",
      padding: isMobile ? "10px" : "0"
    }} className={isMobile ? "patient-settings-mobile" : isTablet ? "patient-settings-tablet" : ""}>
      {/* Left Column - Profile and Information */}
      <div style={{ 
        flex: isMobile ? "none" : "1", 
        minWidth: isMobile ? "100%" : "300px", 
        display: "flex", 
        flexDirection: "column", 
        gap: isMobile ? "15px" : "20px",
        width: isMobile ? "100%" : "auto"
      }}>
        {/* Profile Card */}
        <div style={{
          backgroundColor: "#ffffff",
          borderRadius: "12px",
          padding: isMobile ? "20px" : "30px",
          boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
          textAlign: "center"
        }}>
          <div style={{
            width: isMobile ? "80px" : "120px",
            height: isMobile ? "80px" : "120px",
            borderRadius: "50%",
            overflow: "hidden",
            margin: isMobile ? "0 auto 15px" : "0 auto 20px",
            border: "4px solid #f0f0f0",
            position: "relative",
            cursor: "pointer",
            backgroundColor: "#f8f9fa"
          }}
          onClick={() => setShowImageModal(true)}
          >
            <Image
              src={formData.profileImage}
              alt="Patient Profile"
              width={isMobile ? 80 : 120}
              height={isMobile ? 80 : 120}
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover"
              }}
            />


            {imageUploading && (
              <div style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                backgroundColor: "rgba(0,0,0,0.5)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "white",
                fontSize: "12px",
                borderRadius: "50%"
              }}>
                Uploading...
              </div>
            )}
          </div>

          <input
            id="patientImageUpload"
            type="file"
            accept="image/*"
            onChange={handleImageChange}
            style={{ display: "none" }}
            disabled={imageUploading}
          />

          <h3 style={{
            fontSize: isMobile ? "16px" : "18px",
            fontWeight: "600",
            color: "#8C181B",
            margin: "0 0 5px 0",
            ...styles.bold
          }}>
            {formData.firstName} {formData.lastName}
          </h3>

          <p style={{
            fontSize: "14px",
            color: "#666",
            margin: 0,
            ...styles.subheading
          }}>
            {formData.email}
          </p>

          <span style={{
            display: "inline-block",
            backgroundColor: "#8C181B",
            color: "white",
            padding: "4px 12px",
            borderRadius: "12px",
            fontSize: "12px",
            marginTop: "10px",
            ...styles.subheading
          }}>
            Patient
          </span>
        </div>

        {/* Medical Information Card */}
        <div style={{
          backgroundColor: "#ffffff",
          borderRadius: "12px",
          padding: isMobile ? "18px" : "25px",
          boxShadow: "0 2px 8px rgba(0,0,0,0.1)"
        }}>
          <h3 style={{
            fontSize: "18px",
            fontWeight: "600",
            color: "#333",
            margin: "0 0 20px 0",
            ...styles.bold
          }}>
            Medical Information
          </h3>

          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{
                fontSize: "14px",
                color: "#666",
                ...styles.subheading
              }}>
                Blood Type:
              </span>
              <span style={{
                fontSize: "14px",
                color: "#333",
                fontWeight: "500",
                ...styles.subheading
              }}>
                {formData.bloodType}
              </span>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{
                fontSize: "14px",
                color: "#666",
                ...styles.subheading
              }}>
                Age:
              </span>
              <span style={{
                fontSize: "14px",
                color: "#333",
                fontWeight: "500",
                ...styles.subheading
              }}>
                {formData.age} Years
              </span>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{
                fontSize: "14px",
                color: "#666",
                ...styles.subheading
              }}>
                Allergies:
              </span>
              <span style={{
                fontSize: "14px",
                color: formData.allergies === "None" ? "#28a745" : "#8C181B",
                fontWeight: "500",
                ...styles.subheading
              }}>
                {formData.allergies}
              </span>
            </div>
          </div>
        </div>

        {/* Notification Settings */}
        <div style={{
          backgroundColor: "#ffffff",
          borderRadius: "12px",
          padding: isMobile ? "18px" : "25px",
          boxShadow: "0 2px 8px rgba(0,0,0,0.1)"
        }}>
          <h3 style={{
            fontSize: "18px",
            fontWeight: "600",
            color: "#333",
            margin: "0 0 20px 0",
            ...styles.bold
          }}>
            Notification Settings
          </h3>

          <div style={{ display: "flex", flexDirection: "column", gap: "15px" }}>
            {/* General Notifications Only */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ display: "flex", flexDirection: "column" }}>
                <span style={{
                  fontSize: "14px",
                  color: "#333",
                  fontWeight: "500",
                  ...styles.subheading
                }}>
                  Notifications
                </span>
                <span style={{
                  fontSize: "12px",
                  color: "#666",
                  marginTop: "2px",
                  ...styles.subheading
                }}>
                  Receive appointments and health updates
                </span>
              </div>
              <label style={{
                position: "relative",
                display: "inline-block",
                width: "50px",
                height: "25px"
              }}>
                <input
                  type="checkbox"
                  checked={notificationsEnabled}
                  onChange={(e) => handleNotificationChange(e.target.checked)}
                  style={{ display: "none" }}
                />
                <span style={{
                  position: "absolute",
                  cursor: "pointer",
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  backgroundColor: notificationsEnabled ? "#8C181B" : "#ccc",
                  borderRadius: "25px",
                  transition: "0.4s"
                }}>
                  <span style={{
                    position: "absolute",
                    content: "",
                    height: "19px",
                    width: "19px",
                    left: notificationsEnabled ? "28px" : "3px",
                    bottom: "3px",
                    backgroundColor: "white",
                    borderRadius: "50%",
                    transition: "0.4s"
                  }}></span>
                </span>
              </label>
            </div>
          </div>
        </div>
      </div>

      {/* Right Column - Patient Settings */}
      <div style={{
        flex: isMobile ? "none" : "2",
        minWidth: isMobile ? "100%" : "400px",
        width: isMobile ? "100%" : "auto",
        backgroundColor: "#ffffff",
        borderRadius: "12px",
        padding: isMobile ? "20px" : "30px",
        boxShadow: "0 2px 8px rgba(0,0,0,0.1)"
      }}>
        <h3 style={{
          fontSize: "18px",
          fontWeight: "600",
          color: "#333",
          margin: "0 0 5px 0",
          ...styles.bold
        }}>
          Patient Settings
        </h3>

        <h4 style={{
          fontSize: "16px",
          fontWeight: "500",
          color: "#666",
          margin: "0 0 30px 0",
          ...styles.subheading
        }}>
          Personal Details
        </h4>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          {/* Name Row */}
          <div style={{ 
            display: "flex", 
            gap: isMobile ? "10px" : "15px",
            flexDirection: isMobile ? "column" : "row"
          }}>
            <div style={{ flex: 1 }}>
              <label style={{
                fontSize: "14px",
                color: "#333",
                fontWeight: "500",
                marginBottom: "8px",
                display: "block",
                ...styles.subheading
              }}>
                First Name
              </label>
              <input
                type="text"
                value={formData.firstName}
                onChange={(e) => handleInputChange("firstName", e.target.value)}
                className="form-control border border-secondary rounded-2"
                style={{
                  padding: "12px 15px",
                  fontSize: "14px",
                  fontFamily: "Gilroy-Regular, sans-serif",
                  ...styles.subheading
                }}
                onFocus={(e) => e.target.style.borderColor = "#8C181B"}
                onBlur={(e) => e.target.style.borderColor = "#ddd"}
              />
            </div>
            <div style={{ flex: 1 }}>
              <label style={{
                fontSize: "14px",
                color: "#333",
                fontWeight: "500",
                marginBottom: "8px",
                display: "block",
                ...styles.subheading
              }}>
                Last Name
              </label>
              <input
                type="text"
                value={formData.lastName}
                onChange={(e) => handleInputChange("lastName", e.target.value)}
                className="form-control border border-secondary rounded-2"
                style={{
                  padding: "12px 15px",
                  fontSize: "14px",
                  fontFamily: "Gilroy-Regular, sans-serif",
                  ...styles.subheading
                }}
                onFocus={(e) => e.target.style.borderColor = "#8C181B"}
                onBlur={(e) => e.target.style.borderColor = "#ddd"}
              />
            </div>
          </div>

          {/* Email and Phone Row */}
          <div style={{ 
            display: "flex", 
            gap: isMobile ? "10px" : "15px",
            flexDirection: isMobile ? "column" : "row"
          }}>
            <div style={{ flex: 1 }}>
              <label style={{
                fontSize: "14px",
                color: "#333",
                fontWeight: "500",
                marginBottom: "8px",
                display: "block",
                ...styles.subheading
              }}>
                Email
              </label>
              <input
                type="email"
                value={formData.email}
                onChange={(e) => handleInputChange("email", e.target.value)}
                className="form-control border border-secondary rounded-2"
                style={{
                  padding: "12px 15px",
                  fontSize: "14px",
                  fontFamily: "Gilroy-Regular, sans-serif",
                  ...styles.subheading
                }}
                onFocus={(e) => e.target.style.borderColor = "#8C181B"}
                onBlur={(e) => e.target.style.borderColor = "#ddd"}
              />
            </div>
            <div style={{ flex: 1 }}>
              <label style={{
                fontSize: "14px",
                color: "#333",
                fontWeight: "500",
                marginBottom: "8px",
                display: "block",
                ...styles.subheading
              }}>
                Phone Number
              </label>
              <div style={{ display: "flex", gap: "5px" }}>
                <select 
                  value={formData.countryCode}
                  onChange={(e) => handleInputChange("countryCode", e.target.value)}
                  style={{
                    padding: "12px 8px",
                    border: "1px solid #ddd",
                    borderRadius: "8px",
                    fontSize: "14px",
                    outline: "none",
                    fontFamily: "Gilroy-Regular, sans-serif",
                    ...styles.subheading
                  }}
                  onFocus={(e) => e.target.style.borderColor = "#8C181B"}
                  onBlur={(e) => e.target.style.borderColor = "#ddd"}
                >
                  {countryCodeOptions.map((countryOption) => (
                    <option key={countryOption.value} value={countryOption.value}>
                      {countryOption.label}
                    </option>
                  ))}
                </select>
                <input
                  type="tel"
                  value={formData.phone}
                  onChange={(e) =>
                    handleInputChange("phone", e.target.value.replace(/\D/g, ""))
                  }
                  className="form-control border border-secondary rounded-2"
                  style={{
                    flex: 1,
                    padding: "12px 15px",
                    fontSize: "14px",
                    fontFamily: "Gilroy-Regular, sans-serif",
                    ...styles.subheading
                  }}
                  onFocus={(e) => e.target.style.borderColor = "#8C181B"}
                  onBlur={(e) => e.target.style.borderColor = "#ddd"}
                />
              </div>
            </div>
          </div>

          {/* Age and Gender Row */}
          <div style={{ 
            display: "flex", 
            gap: isMobile ? "10px" : "15px",
            flexDirection: isMobile ? "column" : "row"
          }}>
            <div style={{ flex: 1 }}>
              <label style={{
                fontSize: "14px",
                color: "#333",
                fontWeight: "500",
                marginBottom: "8px",
                display: "block",
                ...styles.subheading
              }}>
                Age
              </label>
              <input
                type="number"
                value={formData.age}
                onChange={(e) => handleInputChange("age", e.target.value)}
                className="form-control border border-secondary rounded-2"
                style={{
                  padding: "12px 15px",
                  fontSize: "14px",
                  fontFamily: "Gilroy-Regular, sans-serif",
                  ...styles.subheading
                }}
                onFocus={(e) => e.target.style.borderColor = "#8C181B"}
                onBlur={(e) => e.target.style.borderColor = "#ddd"}
              />
            </div>
            <div style={{ flex: 1 }}>
              <label style={{
                fontSize: "14px",
                color: "#333",
                fontWeight: "500",
                marginBottom: "8px",
                display: "block",
                ...styles.subheading
              }}>
                Gender
              </label>
              <select
                value={formData.gender}
                onChange={(e) => handleInputChange("gender", e.target.value)}
                className="form-select border border-secondary rounded-2"
                style={{
                  width: "100%",
                  padding: "12px 15px",
                  fontSize: "14px",
                  fontFamily: "Gilroy-Regular, sans-serif",
                  ...styles.subheading
                }}
                onFocus={(e) => e.target.style.borderColor = "#8C181B"}
                onBlur={(e) => e.target.style.borderColor = "#ddd"}
              >
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </div>
          </div>

          {/* Blood Type and Allergies Row */}
          <div style={{ 
            display: "flex", 
            gap: isMobile ? "10px" : "15px",
            flexDirection: isMobile ? "column" : "row"
          }}>
            <div style={{ flex: 1 }}>
              <label style={{
                fontSize: "14px",
                color: "#333",
                fontWeight: "500",
                marginBottom: "8px",
                display: "block",
                ...styles.subheading
              }}>
                Blood Type
              </label>
              <select
                value={formData.bloodType}
                onChange={(e) => handleInputChange("bloodType", e.target.value)}
                className="form-select border border-secondary rounded-2"
                style={{
                  width: "100%",
                  padding: "12px 15px",
                  fontSize: "14px",
                  fontFamily: "Gilroy-Regular, sans-serif",
                  ...styles.subheading
                }}
                onFocus={(e) => e.target.style.borderColor = "#8C181B"}
                onBlur={(e) => e.target.style.borderColor = "#ddd"}
              >
                <option value="O+">O+</option>
                <option value="O-">O-</option>
                <option value="A+">A+</option>
                <option value="A-">A-</option>
                <option value="B+">B+</option>
                <option value="B-">B-</option>
                <option value="AB+">AB+</option>
                <option value="AB-">AB-</option>
              </select>
            </div>
            <div style={{ flex: 1 }}>
              <label style={{
                fontSize: "14px",
                color: "#333",
                fontWeight: "500",
                marginBottom: "8px",
                display: "block",
                ...styles.subheading
              }}>
                Allergies
              </label>
              <input
                type="text"
                value={formData.allergies}
                onChange={(e) => handleInputChange("allergies", e.target.value)}
                placeholder="Enter any allergies or 'None'"
                className="form-control border border-secondary rounded-2"
                style={{
                  padding: "12px 15px",
                  fontSize: "14px",
                  fontFamily: "Gilroy-Regular, sans-serif",
                  ...styles.subheading
                }}
                onFocus={(e) => e.target.style.borderColor = "#8C181B"}
                onBlur={(e) => e.target.style.borderColor = "#ddd"}
              />
            </div>
          </div>

          {/* Address */}
          <div>
            <label style={{
              fontSize: "14px",
              color: "#333",
              fontWeight: "500",
              marginBottom: "8px",
              display: "block",
              ...styles.subheading
            }}>
              Address
            </label>
            <textarea
              value={formData.address}
              onChange={(e) => handleInputChange("address", e.target.value)}
              rows={3}
              className="form-control border border-secondary rounded-2"
              style={{
                width: "100%",
                padding: "12px 15px",
                fontSize: "14px",
                fontFamily: "Gilroy-Regular, sans-serif",
                resize: "vertical",
                ...styles.subheading
              }}
              onFocus={(e) => e.target.style.borderColor = "#8C181B"}
              onBlur={(e) => e.target.style.borderColor = "#ddd"}
            />
          </div>

          {/* Emergency Contact */}
          <div>
            <label style={{
              fontSize: "14px",
              color: "#333",
              fontWeight: "500",
              marginBottom: "8px",
              display: "block",
              ...styles.subheading
            }}>
              Emergency Contact
            </label>
            <input
              type="text"
              value={formData.emergencyContact}
              onChange={(e) => handleInputChange("emergencyContact", e.target.value)}
              placeholder="Name - Phone Number"
              className="form-control border border-secondary rounded-2"
              style={{
                padding: "12px 15px",
                fontSize: "14px",
                fontFamily: "Gilroy-Regular, sans-serif",
                ...styles.subheading
              }}
              onFocus={(e) => e.target.style.borderColor = "#8C181B"}
              onBlur={(e) => e.target.style.borderColor = "#ddd"}
            />
          </div>

          {/* Buttons */}
          <div style={{ 
            display: "flex", 
            gap: isMobile ? "10px" : "15px", 
            marginTop: "10px",
            flexDirection: isMobile ? "column" : "row"
          }}>
            <button
              onClick={handleSaveChanges}
              disabled={loading || imageUploading}
              style={{
                backgroundColor: loading ? "#6c757d" : "#8C181B",
                color: "white",
                border: "none",
                borderRadius: "8px",
                padding: "12px 24px",
                fontSize: "14px",
                fontWeight: "500",
                cursor: loading ? "not-allowed" : "pointer",
                transition: "background-color 0.3s ease",
                fontFamily: "Gilroy-Regular, sans-serif",
                opacity: loading ? 0.6 : 1,
                ...styles.subheading
              }}
              onMouseEnter={(e) => !loading && (e.target.style.backgroundColor = "#7a1719")}
              onMouseLeave={(e) => !loading && (e.target.style.backgroundColor = "#8C181B")}
            >
              {loading ? "Saving to Database..." : "Save Changes"}
            </button>

            <button
              onClick={handleChangePassword}
              style={{
                backgroundColor: "#333",
                color: "white",
                border: "none",
                borderRadius: "8px",
                padding: "12px 24px",
                fontSize: "14px",
                fontWeight: "500",
                cursor: "pointer",
                transition: "background-color 0.3s ease",
                fontFamily: "Gilroy-Regular, sans-serif",
                ...styles.subheading
              }}
              onMouseEnter={(e) => e.target.style.backgroundColor = "#555"}
              onMouseLeave={(e) => e.target.style.backgroundColor = "#333"}
            >
              Change Password
            </button>
          </div>
        </div>
      </div>

      {/* Change Password Modal */}
      <ChangePasswordModal
        isOpen={showChangePasswordModal}
        onClose={() => setShowChangePasswordModal(false)}
        styles={styles}
      />

      {/* Image Modal */}
      {showImageModal && (
        <div style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: "rgba(0, 0, 0, 0.7)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          zIndex: 2000
        }}>
          <div style={{
            backgroundColor: "white",
            borderRadius: "12px",
            padding: isMobile ? "20px" : "30px",
            maxWidth: isMobile ? "350px" : "500px",
            width: "90%",
            textAlign: "center",
            position: "relative"
          }}>
            {/* Close Button */}
            <button
              onClick={() => setShowImageModal(false)}
              style={{
                position: "absolute",
                top: "15px",
                right: "15px",
                background: "none",
                border: "none",
                fontSize: "24px",
                cursor: "pointer",
                color: "#999"
              }}
            >
              ×
            </button>

            {/* Profile Image */}
            <div style={{
              width: isMobile ? "150px" : "200px",
              height: isMobile ? "150px" : "200px",
              borderRadius: "50%",
              overflow: "hidden",
              margin: isMobile ? "0 auto 20px" : "0 auto 25px",
              border: "4px solid #f0f0f0"
            }}>
              <Image
                src={formData.profileImage}
                alt="Patient Profile"
                width={isMobile ? 150 : 200}
                height={isMobile ? 150 : 200}
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: "cover"
                }}
              />
            </div>

            <h3 style={{
              fontSize: "20px",
              fontWeight: "600",
              color: "#333",
              margin: "0 0 25px 0",
              ...styles.bold
            }}>
              {formData.firstName} {formData.lastName}
            </h3>

            {/* Action Button */}
            <div style={{
              display: "flex",
              justifyContent: "center"
            }}>
              <button
                onClick={() => {
                  setShowImageModal(false);
                  document.getElementById('patientImageUpload').click();
                }}
                disabled={imageUploading}
                style={{
                  backgroundColor: imageUploading ? "#6c757d" : "#8C181B",
                  color: "white",
                  border: "none",
                  borderRadius: "8px",
                  padding: "12px 24px",
                  fontSize: "14px",
                  fontWeight: "500",
                  cursor: imageUploading ? "not-allowed" : "pointer",
                  transition: "background-color 0.3s ease",
                  fontFamily: "Gilroy-Regular, sans-serif",
                  opacity: imageUploading ? 0.6 : 1,
                  ...styles.subheading
                }}
                onMouseEnter={(e) => !imageUploading && (e.target.style.backgroundColor = "#7a1719")}
                onMouseLeave={(e) => !imageUploading && (e.target.style.backgroundColor = "#8C181B")}
              >
                {imageUploading ? "Uploading..." : "Edit Profile Picture"}
              </button>
            </div>
          </div>
        </div>
      )}

      

      <style jsx>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};

export default PatientSettings;