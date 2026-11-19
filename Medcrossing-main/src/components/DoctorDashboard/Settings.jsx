"use client";
import React, { useState, useEffect } from "react";
import Image from "next/image";
import {
  uploadImageToStorage,
  updateUserProfile,
  getUserProfile,
} from "../../lib/auth";
import {
  buildPhoneProfileData,
  countryCodeOptions,
  normalizeCountryCode,
  splitPhoneNumberForForm,
} from "../../utils/countryCodeHelpers";
import ChangePasswordModal from "../ChangePasswordModal/ChangePasswordModal";
import { auth } from "../../lib/firebase";

const resolveDoctorPhone = (profileData = {}, fallbackCountryCode = "+92") => {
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

const Settings = ({ styles }) => {
  const [formData, setFormData] = useState({
    firstName: "Dr. John",
    lastName: "Smith",
    email: "dr.johnsmith@example.com",
    phone: "",
    countryCode: "+92",
    specialization: "Cardiology",
    licenseNumber: "MD123456",
    experience: "10",
    hospitalAffiliation: "City General Hospital",
    consultationFee: "0",
    bio: "Experienced cardiologist with over 10 years of practice.",
    profileImage: "/images/doctor1.svg",
  });

  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [appointmentReminders, setAppointmentReminders] = useState(true);
  const [loading, setLoading] = useState(false);
  const [imageUploading, setImageUploading] = useState(false);
  const [showImageModal, setShowImageModal] = useState(false);
  const [showChangePasswordModal, setShowChangePasswordModal] = useState(false);
  const [isVipDoctor, setIsVipDoctor] = useState(false);

  // Load doctor data from Firestore on component mount
  useEffect(() => {
    const loadDoctorData = async () => {
      const user = auth.currentUser;
      if (user) {
        const result = await getUserProfile(user.uid);
        if (result.success && result.userData) {
          const userData = result.userData;
          const phoneData = resolveDoctorPhone(userData, "+92");
          
          // Detect VIP doctor status
          const vipStatus = userData.isVip === true || userData.doctorStatus === "VIP";
          setIsVipDoctor(vipStatus);
          
          setFormData({
            firstName: userData.firstName || "Dr. John",
            lastName: userData.lastName || "Smith",
            email: userData.email || user.email || "dr.johnsmith@example.com",
            phone: phoneData.localPhone,
            countryCode: phoneData.countryCode,
            specialization: userData.specialization || "Cardiology",
            licenseNumber: userData.licenseNumber || "MD123456",
            experience: userData.experience || "10",
            hospitalAffiliation: userData.hospitalAffiliation || "City General Hospital",
            consultationFee: userData.consultationFee || (vipStatus ? "300" : "2000"),
            bio: userData.bio || "Experienced cardiologist with over 10 years of practice.",
            profileImage:
              userData.profileImage ||
              userData.profilePicture ||
              "/images/doctor1.svg",
          });
        } else {
          // Check localStorage for VIP status
          const storedData = JSON.parse(localStorage.getItem("userData") || "{}");
          const phoneData = resolveDoctorPhone(storedData, "+92");
          const vipStatus = storedData.isVip === true || storedData.doctorStatus === "VIP";
          setIsVipDoctor(vipStatus);
          
          setFormData({
            firstName: storedData.firstName || "Dr. John",
            lastName: storedData.lastName || "Smith",
            email: storedData.email || user?.email || "dr.johnsmith@example.com",
            phone: phoneData.localPhone,
            countryCode: phoneData.countryCode,
            specialization: storedData.specialization || "Cardiology",
            licenseNumber: storedData.licenseNumber || "MD123456",
            experience: storedData.experience || "10",
            hospitalAffiliation:
              storedData.hospitalAffiliation || "City General Hospital",
            consultationFee:
              storedData.consultationFee || (vipStatus ? "300" : "2000"),
            bio:
              storedData.bio ||
              "Experienced cardiologist with over 10 years of practice.",
            profileImage:
              storedData.profileImage ||
              storedData.profilePicture ||
              "/images/doctor1.svg",
          });
        }
      } else {
        // Fallback to localStorage if not authenticated
        const storedUserData = localStorage.getItem("userData");
        if (storedUserData) {
          const userData = JSON.parse(storedUserData);
          const phoneData = resolveDoctorPhone(userData, "+92");
          setFormData((prev) => ({
            ...prev,
            firstName: userData.firstName || prev.firstName,
            lastName: userData.lastName || prev.lastName,
            email: userData.email || prev.email,
            phone: phoneData.localPhone,
            countryCode: phoneData.countryCode || prev.countryCode,
            specialization: userData.specialization || prev.specialization,
            licenseNumber: userData.licenseNumber || prev.licenseNumber,
            experience: userData.experience || prev.experience,
            hospitalAffiliation: userData.hospitalAffiliation || prev.hospitalAffiliation,
            consultationFee: userData.consultationFee || prev.consultationFee,
            bio: userData.bio || prev.bio,
            profileImage:
              userData.profileImage ||
              userData.profilePicture ||
              prev.profileImage,
          }));
        }
      }
    };

    // Wait for auth state to be ready
    const unsubscribe = auth.onAuthStateChanged((user) => {
      if (user) {
        loadDoctorData();
      } else {
        loadDoctorData();
      }
    });

    return () => unsubscribe();
  }, []);

  const handleInputChange = (field, value) => {
    const nextValue =
      field === "phone"
        ? value.replace(/\D/g, "")
        : field === "countryCode"
        ? normalizeCountryCode(value)
        : value;

    setFormData((prev) => ({
      ...prev,
      [field]: nextValue,
    }));
  };

  const handleImageChange = async (event) => {
    const file = event.target.files[0];
    if (file) {
      setImageUploading(true);

      try {
        const user = auth.currentUser;
        if (user) {
          // Show file info

          // Check file size before upload
          if (file.size > 2 * 1024 * 1024) {
            alert(
              "⚠️ Image is larger than 2MB. It will be compressed for better upload reliability.",
            );
          }

          // Upload to Firebase Storage
          const fileName = `doctor_${user.uid}_${Date.now()}.${file.name.split(".").pop()}`;
          const result = await uploadImageToStorage(
            file,
            "profile_images",
            fileName,
          );

          if (result.success) {
            const newImageUrl = result.url;
            setFormData((prev) => ({
              ...prev,
              profileImage: newImageUrl,
            }));

            // Immediately save the new image URL to Firestore
            const profileData = {
              profileImage: newImageUrl,
              updatedAt: new Date().toISOString(),
            };

            // Check if this is a VIP doctor
            const currentUserData = JSON.parse(localStorage.getItem("userData") || "{}");
            const isVipDoctor = currentUserData.isVip === true || currentUserData.doctorStatus === "VIP";

            let saveResult;
            if (isVipDoctor) {
              // For VIP doctors, save to vipDoctors collection only
              try {
                const { doc, updateDoc } = await import("firebase/firestore");
                const { db } = await import("../../lib/firebase");
                
                const vipDoctorRef = doc(db, "vipDoctors", user.uid);
                await updateDoc(vipDoctorRef, profileData);
                
                saveResult = { success: true };
              } catch (error) {
                console.error("Failed to update VIP doctor image:", error);
                saveResult = { success: false, error: error.message };
              }
            } else {
              // For normal doctors, use existing updateUserProfile function
              saveResult = await updateUserProfile(user.uid, profileData);
            }

            if (saveResult.success) {
              // Also update localStorage
              const currentUserData = JSON.parse(
                localStorage.getItem("userData") || "{}",
              );
              const updatedUserData = { ...currentUserData, ...profileData };
              localStorage.setItem("userData", JSON.stringify(updatedUserData));

            }

            // Show success with detailed message
            const successMessage = `✅ Profile image uploaded successfully!\n\nThe image is now stored securely in Firebase Storage and will be available across all your sessions.`;
            alert(successMessage);
          } else {
            console.error("Upload failed:", result.error);

            // Show detailed error with troubleshooting steps
            const errorMessage = `❌ Failed to upload image to Firebase Storage:\n\n${result.error}\n\n🔧 Troubleshooting tips:\n• Try a smaller image (under 1MB)\n• Check your internet connection\n• Try again in a few minutes\n• Use a different image format (JPG/PNG)`;
            alert(errorMessage);

            // Fallback to local preview for immediate UI feedback
            const reader = new FileReader();
            reader.onload = (e) => {
              setFormData((prev) => ({
                ...prev,
                profileImage: e.target.result,
              }));
            };
            reader.readAsDataURL(file);

          }
        } else {
          // Fallback to local preview if not authenticated
          const reader = new FileReader();
          reader.onload = (e) => {
            setFormData((prev) => ({
              ...prev,
              profileImage: e.target.result,
            }));
          };
          reader.readAsDataURL(file);
          alert("⚠️ Not authenticated - image stored locally only");
        }
      } catch (error) {
        console.error("Unexpected error during upload:", error);
        alert(
          `❌ Unexpected error occurred: ${error.message}\n\nPlease try again or contact support.`,
        );

        // Still provide local preview as fallback
        try {
          const reader = new FileReader();
          reader.onload = (e) => {
            setFormData((prev) => ({
              ...prev,
              profileImage: e.target.result,
            }));
          };
          reader.readAsDataURL(file);
        } catch (fallbackError) {
          console.error("Even fallback failed:", fallbackError);
        }
      } finally {
        setImageUploading(false);
      }
    }
  };

  const handleSaveChanges = async () => {
    setLoading(true);

    const user = auth.currentUser;
    const phoneData = buildPhoneProfileData(
      formData.phone,
      formData.countryCode,
      "+92",
    );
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
        specialization: formData.specialization,
        licenseNumber: formData.licenseNumber,
        experience: formData.experience,
        hospitalAffiliation: formData.hospitalAffiliation,
        consultationFee: formData.consultationFee,
        bio: formData.bio,
        profileImage: formData.profileImage,
        updatedAt: new Date().toISOString(),
      };


      // Check if this is a VIP doctor by checking current user data
      const currentUserData = JSON.parse(localStorage.getItem("userData") || "{}");
      const isVipDoctor = currentUserData.isVip === true || currentUserData.doctorStatus === "VIP";

      let result;
      if (isVipDoctor) {
        // For VIP doctors, save to vipDoctors collection only
        try {
          const { doc, updateDoc } = await import("firebase/firestore");
          const { db } = await import("../../lib/firebase");
          
          const vipDoctorRef = doc(db, "vipDoctors", user.uid);
          await updateDoc(vipDoctorRef, profileData);
          
          result = { success: true };
        } catch (error) {
          console.error("Failed to update VIP doctor:", error);
          result = { success: false, error: error.message };
        }
      } else {
        // For normal doctors, use existing updateUserProfile function
        result = await updateUserProfile(user.uid, profileData);
      }

      if (result.success) {
        // Also update localStorage for immediate UI updates
        const currentUserData = JSON.parse(
          localStorage.getItem("userData") || "{}",
        );
        const updatedUserData = { ...currentUserData, ...profileData };
        localStorage.setItem("userData", JSON.stringify(updatedUserData));

        setFormData((prev) => ({
          ...prev,
          phone: phoneData.localPhone,
          countryCode: phoneData.countryCode,
        }));

        alert("✅ Doctor profile updated successfully in database!");
      } else {
        console.error("Failed to save to Firestore:", result.error);
        alert("❌ Failed to save profile: " + result.error);
      }
    } else {
      // Fallback to localStorage if not authenticated
      const currentUserData = JSON.parse(
        localStorage.getItem("userData") || "{}",
      );
      const updatedUserData = {
        ...currentUserData,
        firstName: formData.firstName,
        lastName: formData.lastName,
        email: formData.email,
        phone: phoneData.localPhone,
        phoneNumber: phoneData.phoneNumber,
        countryCode: phoneData.countryCode,
        fullPhoneNumber: phoneData.fullPhoneNumber,
        specialization: formData.specialization,
        licenseNumber: formData.licenseNumber,
        experience: formData.experience,
        hospitalAffiliation: formData.hospitalAffiliation,
        consultationFee: formData.consultationFee,
        bio: formData.bio,
        profileImage: formData.profileImage,
        updatedAt: new Date().toISOString(),
      };

      localStorage.setItem("userData", JSON.stringify(updatedUserData));

      setFormData((prev) => ({
        ...prev,
        phone: phoneData.localPhone,
        countryCode: phoneData.countryCode,
      }));
      alert("Doctor profile updated successfully!");
    }

    setLoading(false);
  };

  const handleRemoveProfileImage = async () => {
    try {
      const user = auth.currentUser;
      const defaultImage = "/images/doctor1.svg";

      // Show confirmation dialog
      const confirmRemove = window.confirm("Are you sure you want to remove your profile image? This will set it back to the default image.");

      if (!confirmRemove) {
        return;
      }

      setImageUploading(true);

      // Update local state immediately
      setFormData((prev) => ({
        ...prev,
        profileImage: defaultImage,
      }));

      if (user) {
        // Update in Firestore
        const profileData = {
          profileImage: defaultImage,
          updatedAt: new Date().toISOString(),
        };

        // Check if this is a VIP doctor
        const currentUserData = JSON.parse(localStorage.getItem("userData") || "{}");
        const isVipDoctor = currentUserData.isVip === true || currentUserData.doctorStatus === "VIP";

        let result;
        if (isVipDoctor) {
          // For VIP doctors, save to vipDoctors collection only
          try {
            const { doc, updateDoc } = await import("firebase/firestore");
            const { db } = await import("../../lib/firebase");
            
            const vipDoctorRef = doc(db, "vipDoctors", user.uid);
            await updateDoc(vipDoctorRef, profileData);
            
            result = { success: true };
          } catch (error) {
            console.error("Failed to remove VIP doctor image:", error);
            result = { success: false, error: error.message };
          }
        } else {
          // For normal doctors, use existing updateUserProfile function
          result = await updateUserProfile(user.uid, profileData);
        }

        if (result.success) {
          // Also update localStorage
          const currentUserData = JSON.parse(
            localStorage.getItem("userData") || "{}",
          );
          const updatedUserData = { ...currentUserData, ...profileData };
          localStorage.setItem("userData", JSON.stringify(updatedUserData));

          alert("✅ Profile image removed successfully!");
        } else {
          console.error("Failed to remove image from Firestore:", result.error);
          alert("❌ Failed to remove profile image: " + result.error);
          // Revert local state on error
          setFormData((prev) => ({
            ...prev,
            profileImage: prev.profileImage,
          }));
        }
      } else {
        // Update localStorage if not authenticated
        const currentUserData = JSON.parse(
          localStorage.getItem("userData") || "{}",
        );
        const updatedUserData = {
          ...currentUserData,
          profileImage: defaultImage,
          updatedAt: new Date().toISOString(),
        };

        localStorage.setItem("userData", JSON.stringify(updatedUserData));
        alert("Profile image removed successfully!");
      }

      // Close modal
      setShowImageModal(false);
    } catch (error) {
      console.error("Error removing profile image:", error);
      alert("❌ Failed to remove profile image: " + error.message);

      // Revert local state on error
      setFormData((prev) => ({
        ...prev,
        profileImage: prev.profileImage,
      }));
    } finally {
      setImageUploading(false);
    }
  };

  const handleChangePassword = () => {
    setShowChangePasswordModal(true);
  };

  const handleNotificationChange = (type, value) => {
    switch (type) {
      case "general":
        setNotificationsEnabled(value);
        break;
      case "email":
        setEmailNotifications(value);
        break;
      case "appointments":
        setAppointmentReminders(value);
        break;
    }

    const notificationPrefs = {
      general: type === "general" ? value : notificationsEnabled,
      email: type === "email" ? value : emailNotifications,
      appointments: type === "appointments" ? value : appointmentReminders,
    };

    localStorage.setItem(
      "doctorNotificationPrefs",
      JSON.stringify(notificationPrefs),
    );
  };

  return (
    <>
      <style jsx>{`
        /* Desktop styles remain unchanged */
        
        /* Global smooth scrolling */
        html {
          scroll-behavior: smooth;
        }
        
        /* Mobile Responsive Styles */
        @media (max-width: 992px) {
          .settings-mobile-wrapper {
            display: flex;
            flex-direction: column !important;
            gap: 15px !important;
          }
          
          .settings-left-column {
            width: 100% !important;
            min-width: unset !important;
            flex: unset !important;
          }
          
          .settings-right-column {
            width: 100% !important;
            min-width: unset !important;
            flex: unset !important;
          }
          
          .settings-card {
            padding: 20px !important;
            margin-bottom: 15px;
            border-radius: 12px;
            box-shadow: 0 2px 8px rgba(0,0,0,0.08);
            animation: fadeInUp 0.3s ease-in;
          }
          
          .settings-profile-image {
            width: 100px !important;
            height: 100px !important;
          }
          
          .settings-form-row {
            flex-direction: column !important;
            gap: 15px !important;
          }
          
          .settings-form-field {
            flex: unset !important;
            width: 100% !important;
          }
        }
        
        @media (max-width: 768px) {
          .settings-card {
            padding: 18px !important;
          }
          
          .settings-profile-image {
            width: 90px !important;
            height: 90px !important;
          }
          
          .settings-title {
            font-size: 16px !important;
          }
          
          .settings-subtitle {
            font-size: 14px !important;
          }
          
          .settings-input {
            font-size: 14px !important;
            padding: 10px !important;
          }
          
          .settings-button {
            padding: 10px 20px !important;
            font-size: 14px !important;
          }
          
          .settings-info-row {
            flex-direction: column !important;
            align-items: flex-start !important;
            gap: 4px !important;
          }
        }
        
        @media (max-width: 576px) {
          .settings-card {
            padding: 15px !important;
          }
          
          .settings-profile-image {
            width: 80px !important;
            height: 80px !important;
          }
          
          .settings-title {
            font-size: 15px !important;
          }
          
          .settings-subtitle {
            font-size: 13px !important;
          }
          
          .settings-input {
            font-size: 13px !important;
            padding: 9px !important;
          }
          
          .settings-textarea {
            font-size: 13px !important;
            padding: 9px !important;
          }
          
          .settings-button {
            padding: 9px 18px !important;
            font-size: 13px !important;
            width: 100% !important;
          }
          
          .settings-button-row {
            flex-direction: column !important;
            gap: 10px !important;
          }
        }
        
        /* Smooth animations */
        @keyframes fadeInUp {
          from {
            opacity: 0;
            transform: translateY(15px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        
        /* Better mobile touch targets */
        @media (max-width: 768px) {
          button {
            cursor: pointer;
            -webkit-tap-highlight-color: transparent;
          }
          
          input, textarea, select {
            -webkit-tap-highlight-color: transparent;
          }
        }
      `}</style>
      <div className="settings-mobile-wrapper" style={{ display: "flex", gap: "20px", flexWrap: "wrap" }}>
      {/* Left Column - Profile and Information */}
      <div
        className="settings-left-column"
        style={{
          flex: "1",
          minWidth: "300px",
          display: "flex",
          flexDirection: "column",
          gap: "20px",
        }}
      >
        {/* Profile Card */}
        <div
          className="settings-card"
          style={{
            backgroundColor: "#ffffff",
            borderRadius: "12px",
            padding: "30px",
            boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
            textAlign: "center",
          }}
        >
          <div
            className="settings-profile-image"
            style={{
              width: "120px",
              height: "120px",
              borderRadius: "50%",
              overflow: "hidden",
              margin: "0 auto 20px",
              border: "4px solid #f0f0f0",
              position: "relative",
              cursor: "pointer",
              backgroundColor: "#f8f9fa",
            }}
            onClick={() => setShowImageModal(true)}
          >
            <Image
              src={formData.profileImage}
              alt="Doctor Profile"
              width={120}
              height={120}
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
              }}
            />


            {imageUploading && (
              <div
                style={{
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
                  borderRadius: "50%",
                }}
              >
                Uploading...
              </div>
            )}
          </div>

          <input
            id="doctorImageUpload"
            type="file"
            accept="image/*"
            onChange={handleImageChange}
            style={{ display: "none" }}
            disabled={imageUploading}
          />

          <h3
            className="settings-title"
            style={{
              fontSize: "18px",
              fontWeight: "600",
              color: "#8C181B",
              margin: "0 0 5px 0",
              ...styles.bold,
            }}
          >
            Dr. {formData.firstName} {formData.lastName}
          </h3>

          <p
            style={{
              fontSize: "14px",
              color: "#666",
              margin: 0,
              ...styles.subheading,
            }}
          >
            {formData.email}
          </p>

          <span
            style={{
              display: "inline-block",
              backgroundColor: "#8C181B",
              color: "white",
              padding: "4px 12px",
              borderRadius: "12px",
              fontSize: "12px",
              marginTop: "10px",
              ...styles.subheading,
            }}
          >
            {formData.specialization}
          </span>
        </div>

        {/* Doctor Information Card */}
        <div
          className="settings-card"
          style={{
            backgroundColor: "#ffffff",
            borderRadius: "12px",
            padding: "25px",
            boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
          }}
        >
          <h3
            className="settings-title"
            style={{
              fontSize: "18px",
              fontWeight: "600",
              color: "#333",
              margin: "0 0 20px 0",
              ...styles.bold,
            }}
          >
            Professional Information
          </h3>

          <div
            style={{ display: "flex", flexDirection: "column", gap: "12px" }}
          >
            <div className="settings-info-row" style={{ display: "flex", justifyContent: "space-between" }}>
              <span
                style={{
                  fontSize: "14px",
                  color: "#666",
                  ...styles.subheading,
                }}
              >
                License Number:
              </span>
              <span
                style={{
                  fontSize: "14px",
                  color: "#333",
                  fontWeight: "500",
                  ...styles.subheading,
                }}
              >
                {formData.licenseNumber}
              </span>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span
                style={{
                  fontSize: "14px",
                  color: "#666",
                  ...styles.subheading,
                }}
              >
                Experience:
              </span>
              <span
                style={{
                  fontSize: "14px",
                  color: "#333",
                  fontWeight: "500",
                  ...styles.subheading,
                }}
              >
                {formData.experience} Years
              </span>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span
                style={{
                  fontSize: "14px",
                  color: "#666",
                  ...styles.subheading,
                }}
              >
                Consultation Fee:
              </span>
              <span
                style={{
                  fontSize: "14px",
                  color: "#8C181B",
                  fontWeight: "500",
                  ...styles.subheading,
                }}
              >
                {isVipDoctor ? `$${formData.consultationFee}` : `Rs. ${Number(formData.consultationFee).toLocaleString()}`}
              </span>
            </div>
          </div>
        </div>

        {/* Notification Settings */}
        <div
          className="settings-card"
          style={{
            backgroundColor: "#ffffff",
            borderRadius: "12px",
            padding: "25px",
            boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
          }}
        >
          <h3
            style={{
              fontSize: "18px",
              fontWeight: "600",
              color: "#333",
              margin: "0 0 20px 0",
              ...styles.bold,
            }}
          >
            Notification Settings
          </h3>

          <div
            style={{ display: "flex", flexDirection: "column", gap: "15px" }}
          >
            {/* General Notifications */}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <span
                style={{
                  fontSize: "14px",
                  color: "#333",
                  fontWeight: "500",
                  ...styles.subheading,
                }}
              >
                General Notifications
              </span>
              <label
                style={{
                  position: "relative",
                  display: "inline-block",
                  width: "50px",
                  height: "25px",
                }}
              >
                <input
                  type="checkbox"
                  checked={notificationsEnabled}
                  onChange={(e) =>
                    handleNotificationChange("general", e.target.checked)
                  }
                  style={{ display: "none" }}
                />
                <span
                  style={{
                    position: "absolute",
                    cursor: "pointer",
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    backgroundColor: notificationsEnabled ? "#8C181B" : "#ccc",
                    borderRadius: "25px",
                    transition: "0.4s",
                  }}
                >
                  <span
                    style={{
                      position: "absolute",
                      content: "",
                      height: "19px",
                      width: "19px",
                      left: notificationsEnabled ? "28px" : "3px",
                      bottom: "3px",
                      backgroundColor: "white",
                      borderRadius: "50%",
                      transition: "0.4s",
                    }}
                  ></span>
                </span>
              </label>
            </div>

            {/* Email Notifications */}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <span
                style={{
                  fontSize: "14px",
                  color: "#333",
                  fontWeight: "500",
                  ...styles.subheading,
                }}
              >
                Email Notifications
              </span>
              <label
                style={{
                  position: "relative",
                  display: "inline-block",
                  width: "50px",
                  height: "25px",
                }}
              >
                <input
                  type="checkbox"
                  checked={emailNotifications}
                  onChange={(e) =>
                    handleNotificationChange("email", e.target.checked)
                  }
                  style={{ display: "none" }}
                />
                <span
                  style={{
                    position: "absolute",
                    cursor: "pointer",
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    backgroundColor: emailNotifications ? "#8C181B" : "#ccc",
                    borderRadius: "25px",
                    transition: "0.4s",
                  }}
                >
                  <span
                    style={{
                      position: "absolute",
                      content: "",
                      height: "19px",
                      width: "19px",
                      left: emailNotifications ? "28px" : "3px",
                      bottom: "3px",
                      backgroundColor: "white",
                      borderRadius: "50%",
                      transition: "0.4s",
                    }}
                  ></span>
                </span>
              </label>
            </div>

            {/* Appointment Reminders */}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <span
                style={{
                  fontSize: "14px",
                  color: "#333",
                  fontWeight: "500",
                  ...styles.subheading,
                }}
              >
                Appointment Reminders
              </span>
              <label
                style={{
                  position: "relative",
                  display: "inline-block",
                  width: "50px",
                  height: "25px",
                }}
              >
                <input
                  type="checkbox"
                  checked={appointmentReminders}
                  onChange={(e) =>
                    handleNotificationChange("appointments", e.target.checked)
                  }
                  style={{ display: "none" }}
                />
                <span
                  style={{
                    position: "absolute",
                    cursor: "pointer",
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    backgroundColor: appointmentReminders ? "#8C181B" : "#ccc",
                    borderRadius: "25px",
                    transition: "0.4s",
                  }}
                >
                  <span
                    style={{
                      position: "absolute",
                      content: "",
                      height: "19px",
                      width: "19px",
                      left: appointmentReminders ? "28px" : "3px",
                      bottom: "3px",
                      backgroundColor: "white",
                      borderRadius: "50%",
                      transition: "0.4s",
                    }}
                  ></span>
                </span>
              </label>
            </div>
          </div>
        </div>
      </div>

      {/* Right Column - Doctor Settings */}
      <div
        className="settings-right-column settings-card"
        style={{
          flex: "2",
          minWidth: "400px",
          backgroundColor: "#ffffff",
          borderRadius: "12px",
          padding: "30px",
          boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
        }}
      >
        <h3
          style={{
            fontSize: "18px",
            fontWeight: "600",
            color: "#333",
            margin: "0 0 5px 0",
            ...styles.bold,
          }}
        >
          Doctor Settings
        </h3>

        <h4
          style={{
            fontSize: "16px",
            fontWeight: "500",
            color: "#666",
            margin: "0 0 30px 0",
            ...styles.subheading,
          }}
        >
          Professional Details
        </h4>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          {/* Name Row */}
          <div className="settings-form-row" style={{ display: "flex", gap: "15px" }}>
            <div className="settings-form-field" style={{ flex: 1 }}>
              <label
                style={{
                  fontSize: "14px",
                  color: "#333",
                  fontWeight: "500",
                  marginBottom: "8px",
                  display: "block",
                  ...styles.subheading,
                }}
              >
                First Name
              </label>
              <input
                type="text"
                value={formData.firstName}
                onChange={(e) => handleInputChange("firstName", e.target.value)}
                className="form-control border border-secondary rounded-2 settings-input"
                style={{
                  padding: "12px 15px",
                  fontSize: "14px",
                  fontFamily: "Gilroy-Regular, sans-serif",
                  ...styles.subheading,
                }}
                onFocus={(e) => (e.target.style.borderColor = "#8C181B")}
                onBlur={(e) => (e.target.style.borderColor = "#ddd")}
              />
            </div>
            <div style={{ flex: 1 }}>
              <label
                style={{
                  fontSize: "14px",
                  color: "#333",
                  fontWeight: "500",
                  marginBottom: "8px",
                  display: "block",
                  ...styles.subheading,
                }}
              >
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
                  ...styles.subheading,
                }}
                onFocus={(e) => (e.target.style.borderColor = "#8C181B")}
                onBlur={(e) => (e.target.style.borderColor = "#ddd")}
              />
            </div>
          </div>

          {/* Email and Phone Row */}
          <div className="settings-form-row" style={{ display: "flex", gap: "15px" }}>
            <div className="settings-form-field" style={{ flex: 1 }}>
              <label
                style={{
                  fontSize: "14px",
                  color: "#333",
                  fontWeight: "500",
                  marginBottom: "8px",
                  display: "block",
                  ...styles.subheading,
                }}
              >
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
                  ...styles.subheading,
                }}
                onFocus={(e) => (e.target.style.borderColor = "#8C181B")}
                onBlur={(e) => (e.target.style.borderColor = "#ddd")}
              />
            </div>
            <div style={{ flex: 1 }}>
              <label
                style={{
                  fontSize: "14px",
                  color: "#333",
                  fontWeight: "500",
                  marginBottom: "8px",
                  display: "block",
                  ...styles.subheading,
                }}
              >
                Phone Number
              </label>
              <div style={{ display: "flex", gap: "5px" }}>
                <select
                  value={formData.countryCode}
                  onChange={(e) =>
                    handleInputChange("countryCode", e.target.value)
                  }
                  style={{
                    padding: "12px 8px",
                    border: "1px solid #ddd",
                    borderRadius: "8px",
                    fontSize: "14px",
                    outline: "none",
                    fontFamily: "Gilroy-Regular, sans-serif",
                    ...styles.subheading,
                  }}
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
                  onChange={(e) => handleInputChange("phone", e.target.value)}
                  className="form-control border border-secondary rounded-2"
                  style={{
                    padding: "12px 15px",
                    fontSize: "14px",
                    fontFamily: "Gilroy-Regular, sans-serif",
                    ...styles.subheading,
                  }}
                  onFocus={(e) => (e.target.style.borderColor = "#8C181B")}
                  onBlur={(e) => (e.target.style.borderColor = "#ddd")}
                />
              </div>
            </div>
          </div>

          {/* Specialization and License Row */}
          <div style={{ display: "flex", gap: "15px" }}>
            <div style={{ flex: 1 }}>
              <label
                style={{
                  fontSize: "14px",
                  color: "#333",
                  fontWeight: "500",
                  marginBottom: "8px",
                  display: "block",
                  ...styles.subheading,
                }}
              >
                Specialization
              </label>
              <select
                value={formData.specialization}
                onChange={(e) =>
                  handleInputChange("specialization", e.target.value)
                }
                style={{
                  width: "100%",
                  padding: "12px 15px",
                  border: "1px solid #ddd",
                  borderRadius: "8px",
                  fontSize: "14px",
                  outline: "none",
                  transition: "border-color 0.3s ease",
                  fontFamily: "Gilroy-Regular, sans-serif",
                  ...styles.subheading,
                }}
                onFocus={(e) => (e.target.style.borderColor = "#8C181B")}
                onBlur={(e) => (e.target.style.borderColor = "#ddd")}
              >
                <option value="Cardiology">Cardiology</option>
                <option value="Dermatology">Dermatology</option>
                <option value="Neurology">Neurology</option>
                <option value="Pediatrics">Pediatrics</option>
                <option value="General Medicine">General Medicine</option>
                <option value="Orthopedics">Orthopedics</option>
                <option value="Psychiatry">Psychiatry</option>
              </select>
            </div>
            <div style={{ flex: 1 }}>
              <label
                style={{
                  fontSize: "14px",
                  color: "#333",
                  fontWeight: "500",
                  marginBottom: "8px",
                  display: "block",
                  ...styles.subheading,
                }}
              >
                License Number
              </label>
              <input
                type="text"
                value={formData.licenseNumber}
                onChange={(e) =>
                  handleInputChange("licenseNumber", e.target.value)
                }
                className="form-control border border-secondary rounded-2"
                style={{
                  padding: "12px 15px",
                  fontSize: "14px",
                  fontFamily: "Gilroy-Regular, sans-serif",
                  ...styles.subheading,
                }}
                onFocus={(e) => (e.target.style.borderColor = "#8C181B")}
                onBlur={(e) => (e.target.style.borderColor = "#ddd")}
              />
            </div>
          </div>

          {/* Experience and Consultation Fee Row */}
          <div style={{ display: "flex", gap: "15px" }}>
            <div style={{ flex: 1 }}>
              <label
                style={{
                  fontSize: "14px",
                  color: "#333",
                  fontWeight: "500",
                  marginBottom: "8px",
                  display: "block",
                  ...styles.subheading,
                }}
              >
                Experience (Years)
              </label>
              <input
                type="number"
                value={formData.experience}
                onChange={(e) =>
                  handleInputChange("experience", e.target.value)
                }
                className="form-control border border-secondary rounded-2"
                style={{
                  padding: "12px 15px",
                  fontSize: "14px",
                  fontFamily: "Gilroy-Regular, sans-serif",
                  ...styles.subheading,
                }}
                onFocus={(e) => (e.target.style.borderColor = "#8C181B")}
                onBlur={(e) => (e.target.style.borderColor = "#ddd")}
              />
            </div>
            <div style={{ flex: 1 }}>
              <label
                style={{
                  fontSize: "14px",
                  color: "#333",
                  fontWeight: "500",
                  marginBottom: "8px",
                  display: "block",
                  ...styles.subheading,
                }}
              >
                Consultation Fee {isVipDoctor ? '($)' : '(Rs.)'}
              </label>
              <input
                type="number"
                value={formData.consultationFee}
                onChange={(e) =>
                  handleInputChange("consultationFee", e.target.value)
                }
                placeholder={isVipDoctor ? 'Enter fee in USD' : 'Enter fee in PKR'}
                min="0"
                className="form-control border border-secondary rounded-2"
                style={{
                  padding: "12px 15px",
                  fontSize: "14px",
                  fontFamily: "Gilroy-Regular, sans-serif",
                  ...styles.subheading,
                }}
                onFocus={(e) => (e.target.style.borderColor = "#8C181B")}
                onBlur={(e) => (e.target.style.borderColor = "#ddd")}
              />
            </div>
          </div>

          {/* Hospital Affiliation */}
          <div>
            <label
              style={{
                fontSize: "14px",
                color: "#333",
                fontWeight: "500",
                marginBottom: "8px",
                display: "block",
                ...styles.subheading,
              }}
            >
              Hospital Affiliation
            </label>
            <input
              type="text"
              value={formData.hospitalAffiliation}
              onChange={(e) =>
                handleInputChange("hospitalAffiliation", e.target.value)
              }
              className="form-control border border-secondary rounded-2"
              style={{
                padding: "12px 15px",
                fontSize: "14px",
                fontFamily: "Gilroy-Regular, sans-serif",
                ...styles.subheading,
              }}
              onFocus={(e) => (e.target.style.borderColor = "#8C181B")}
              onBlur={(e) => (e.target.style.borderColor = "#ddd")}
            />
          </div>

          {/* Bio */}
          <div>
            <label
              style={{
                fontSize: "14px",
                color: "#333",
                fontWeight: "500",
                marginBottom: "8px",
                display: "block",
                ...styles.subheading,
              }}
            >
              Professional Bio
            </label>
            <textarea
              value={formData.bio}
              onChange={(e) => handleInputChange("bio", e.target.value)}
              rows={4}
              style={{
                width: "100%",
                padding: "12px 15px",
                border: "1px solid #ddd",
                borderRadius: "8px",
                fontSize: "14px",
                outline: "none",
                transition: "border-color 0.3s ease",
                fontFamily: "Gilroy-Regular, sans-serif",
                resize: "vertical",
                ...styles.subheading,
              }}
              onFocus={(e) => (e.target.style.borderColor = "#8C181B")}
              onBlur={(e) => (e.target.style.borderColor = "#ddd")}
            />
          </div>

          {/* Buttons */}
          <div className="settings-button-row" style={{ display: "flex", gap: "15px", marginTop: "10px" }}>
            <button
              className="settings-button"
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
                ...styles.subheading,
              }}
              onMouseEnter={(e) =>
                !loading && (e.target.style.backgroundColor = "#7a1719")
              }
              onMouseLeave={(e) =>
                !loading && (e.target.style.backgroundColor = "#8C181B")
              }
            >
              {loading ? "Saving..." : "Save Changes"}
            </button>

            <button
              className="settings-button"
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
                ...styles.subheading,
              }}
              onMouseEnter={(e) => (e.target.style.backgroundColor = "#555")}
              onMouseLeave={(e) => (e.target.style.backgroundColor = "#333")}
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
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: "rgba(0, 0, 0, 0.7)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 2000,
          }}
        >
          <div
            style={{
              backgroundColor: "white",
              borderRadius: "12px",
              padding: "30px",
              maxWidth: "500px",
              width: "90%",
              textAlign: "center",
              position: "relative",
            }}
          >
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
                color: "#999",
              }}
            >
              ×
            </button>

            {/* Profile Image */}
            <div
              style={{
                width: "200px",
                height: "200px",
                borderRadius: "50%",
                overflow: "hidden",
                margin: "0 auto 25px",
                border: "4px solid #f0f0f0",
              }}
            >
              <Image
                src={formData.profileImage}
                alt="Doctor Profile"
                width={200}
                height={200}
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                }}
              />
            </div>

            <h3
              style={{
                fontSize: "20px",
                fontWeight: "600",
                color: "#333",
                margin: "0 0 25px 0",
                ...styles.bold,
              }}
            >
              Dr. {formData.firstName} {formData.lastName}
            </h3>

            {/* Action Buttons */}
            <div
              style={{
                display: "flex",
                gap: "15px",
                justifyContent: "center",
              }}
            >
              <button
                onClick={() => {
                  setShowImageModal(false);
                  document.getElementById("doctorImageUpload").click();
                }}
                disabled={imageUploading}
                style={{
                  backgroundColor: imageUploading ? "#6c757d" : "#333",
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
                  ...styles.subheading,
                }}
                onMouseEnter={(e) =>
                  !imageUploading && (e.target.style.backgroundColor = "#555")
                }
                onMouseLeave={(e) =>
                  !imageUploading && (e.target.style.backgroundColor = "#333")
                }
              >
                {imageUploading ? "Uploading..." : "Edit Profile Picture"}
              </button>

              <button
                onClick={handleRemoveProfileImage}
                disabled={imageUploading || formData.profileImage === "/images/doctor1.svg"}
                style={{
                  backgroundColor: imageUploading || formData.profileImage === "/images/doctor1.svg" ? "#6c757d" : "#dc3545",
                  color: "white",
                  border: "none",
                  borderRadius: "8px",
                  padding: "12px 24px",
                  fontSize: "14px",
                  fontWeight: "500",
                  cursor: imageUploading || formData.profileImage === "/images/doctor1.svg" ? "not-allowed" : "pointer",
                  transition: "background-color 0.3s ease",
                  fontFamily: "Gilroy-Regular, sans-serif",
                  opacity: imageUploading || formData.profileImage === "/images/doctor1.svg" ? 0.6 : 1,
                  ...styles.subheading,
                }}
                onMouseEnter={(e) =>
                  !imageUploading && formData.profileImage !== "/images/doctor1.svg" && (e.target.style.backgroundColor = "#c82333")
                }
                onMouseLeave={(e) =>
                  !imageUploading && formData.profileImage !== "/images/doctor1.svg" && (e.target.style.backgroundColor = "#dc3545")
                }
              >
                {formData.profileImage === "/images/doctor1.svg" ? "Default Image" : "Remove Image"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
    </>
  );
};

export default Settings;