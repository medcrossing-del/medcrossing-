import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  sendEmailVerification,
  updatePassword,
  reauthenticateWithCredential,
  EmailAuthProvider,
} from "firebase/auth";
import {
  doc,
  setDoc,
  getDoc,
  query,
  collection,
  where,
  getDocs,
  updateDoc,
} from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { auth, db, storage } from "./firebase";
import { saveDoctorAvailability } from "./availability";

const DEFAULT_DOCTOR_24_BY_7_SCHEDULE = {
  Sunday: { startTime: "12:00", startPeriod: "AM", endTime: "12:00", endPeriod: "AM", enabled: true, is24Hours: true, timeWindows: [{ id: "window-1", startTime: "12:00", startPeriod: "AM", endTime: "12:00", endPeriod: "AM" }] },
  Monday: { startTime: "12:00", startPeriod: "AM", endTime: "12:00", endPeriod: "AM", enabled: true, is24Hours: true, timeWindows: [{ id: "window-1", startTime: "12:00", startPeriod: "AM", endTime: "12:00", endPeriod: "AM" }] },
  Tuesday: { startTime: "12:00", startPeriod: "AM", endTime: "12:00", endPeriod: "AM", enabled: true, is24Hours: true, timeWindows: [{ id: "window-1", startTime: "12:00", startPeriod: "AM", endTime: "12:00", endPeriod: "AM" }] },
  Wednesday: { startTime: "12:00", startPeriod: "AM", endTime: "12:00", endPeriod: "AM", enabled: true, is24Hours: true, timeWindows: [{ id: "window-1", startTime: "12:00", startPeriod: "AM", endTime: "12:00", endPeriod: "AM" }] },
  Thursday: { startTime: "12:00", startPeriod: "AM", endTime: "12:00", endPeriod: "AM", enabled: true, is24Hours: true, timeWindows: [{ id: "window-1", startTime: "12:00", startPeriod: "AM", endTime: "12:00", endPeriod: "AM" }] },
  Friday: { startTime: "12:00", startPeriod: "AM", endTime: "12:00", endPeriod: "AM", enabled: true, is24Hours: true, timeWindows: [{ id: "window-1", startTime: "12:00", startPeriod: "AM", endTime: "12:00", endPeriod: "AM" }] },
  Saturday: { startTime: "12:00", startPeriod: "AM", endTime: "12:00", endPeriod: "AM", enabled: true, is24Hours: true, timeWindows: [{ id: "window-1", startTime: "12:00", startPeriod: "AM", endTime: "12:00", endPeriod: "AM" }] },
};

const removeRejectedDoctorAccount = async (email) => {
  try {
    const response = await fetch("/api/auth/cleanup-rejected-doctor", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });

    if (!response.ok) {
      return false;
    }

    const result = await response.json();
    return result.cleanedUp === true;
  } catch (error) {
    console.error("Error checking rejected doctor account:", error);
    return false;
  }
};

// Enhanced validation functions
const validatePassword = (password) => {
  if (password.length < 10) {
    return { isValid: false, error: "Password must be at least 10 characters long" };
  }

  const hasUppercase = /[A-Z]/.test(password);
  const hasLowercase = /[a-z]/.test(password);
  const hasNumber = /\d/.test(password);

  if (!hasUppercase) {
    return { isValid: false, error: "Password must contain at least one uppercase letter" };
  }

  if (!hasLowercase) {
    return { isValid: false, error: "Password must contain at least one lowercase letter" };
  }

  if (!hasNumber) {
    return { isValid: false, error: "Password must contain at least one number" };
  }

  return { isValid: true };
};

const validatePhoneNumber = (phoneNumber, countryCode) => {
  // Remove all non-digit characters
  const cleanPhone = phoneNumber.replace(/\D/g, '');

  if (!countryCode) {
    return { isValid: false, error: "Country code is required" };
  }

  if (cleanPhone.length < 10) {
    return { isValid: false, error: "Phone number must be at least 10 digits" };
  }

  return { isValid: true, formatted: `${countryCode}${cleanPhone}` };
};

const validateAddress = (address) => {
  if (!address || address.trim().length < 10) {
    return { isValid: false, error: "Address must be at least 10 characters long" };
  }

  // Check if address contains basic components
  const hasNumber = /\d/.test(address);
  const hasStreet = address.toLowerCase().includes('street') || 
                   address.toLowerCase().includes('ave') || 
                   address.toLowerCase().includes('road') || 
                   address.toLowerCase().includes('lane') || 
                   address.toLowerCase().includes('blvd') ||
                   /\b\d+\b/.test(address); // Has house number

  if (!hasNumber && !hasStreet) {
    return { isValid: false, error: "Please provide a complete address with street number/name" };
  }

  return { isValid: true };
};

// Sign up user
export const signUpUser = async (userData) => {
  try {
    // Enhanced validation
    const passwordValidation = validatePassword(userData.password);
    if (!passwordValidation.isValid) {
      return { success: false, error: passwordValidation.error };
    }

    const phoneValidation = validatePhoneNumber(userData.phoneNumber, userData.countryCode);
    if (!phoneValidation.isValid) {
      return { success: false, error: phoneValidation.error };
    }

    if (userData.userType === "patient" && userData.address) {
      const addressValidation = validateAddress(userData.address);
      if (!addressValidation.isValid) {
        return { success: false, error: addressValidation.error };
      }
    }

    // A rejected doctor's old Auth account may still exist from before the
    // rejection cleanup was introduced. Remove only that account, then retry.
    let userCredential;
    try {
      userCredential = await createUserWithEmailAndPassword(
        auth,
        userData.email,
        userData.password,
      );
    } catch (error) {
      if (error.code !== "auth/email-already-in-use" || userData.userType !== "doctor") {
        throw error;
      }

      const cleanedUp = await removeRejectedDoctorAccount(userData.email);
      if (!cleanedUp) {
        throw error;
      }

      userCredential = await createUserWithEmailAndPassword(
        auth,
        userData.email,
        userData.password,
      );
    }

    const user = userCredential.user;

    // Send email verification
    try {
      const loginPath =
        userData.userType === "doctor" ? "/login?type=doctor" : "/login?verified=true";
      const continueUrl =
        typeof window !== "undefined"
          ? `${window.location.origin}${loginPath}`
          : `https://www.medcrossing.com${loginPath}`;

      await sendEmailVerification(user, {
        url: continueUrl,
        handleCodeInApp: false,
      });
      
    } catch (emailError) {
      console.error("❌ Error sending verification email:", emailError);
      // Don't fail the signup if email sending fails
      // User account is still created
    }

    // Prepare user data for Firestore (excluding password for security)
    const userDocData = {
      uid: user.uid,
      firstName: userData.firstName.trim(),
      lastName: userData.lastName.trim(),
      email: userData.email.toLowerCase().trim(),
      username: userData.username.trim(),
      age: parseInt(userData.age),
      gender: userData.gender,
      phoneNumber: phoneValidation.formatted,
      countryCode: userData.countryCode,
      userType: userData.userType,
      createdAt: new Date().toISOString(),
      isActive: true,
      emailVerified: false, // Will be updated when user verifies email
      profileImage: "", // Initialize empty profile image
    };

    // Add user-specific fields based on type
    if (userData.userType === "patient") {
      userDocData.address = userData.address ? userData.address.trim() : "";
      userDocData.emergencyContact = "";
      userDocData.medicalHistory = [];
    } else if (userData.userType === "doctor") {
      const isAdminCreated = userData.createdBy === "admin";
      userDocData.doctorType = userData.doctorType;
      userDocData.specialization = userData.specialization;
      userDocData.licenseNumber = userData.licenseNumber.trim();
      if (userData.healthcareProviderId) {
        userDocData.healthcareProviderId = userData.healthcareProviderId.trim();
      }
      userDocData.experience = userData.experience || "";
      userDocData.hospitalAffiliation = userData.hospitalAffiliation || "";
      userDocData.consultationFee = userData.consultationFee || 0;
      userDocData.bio = userData.bio || "";
      userDocData.qualifications = [];
      userDocData.availability = DEFAULT_DOCTOR_24_BY_7_SCHEDULE;
      // Self-registered doctors wait for admin review. Admin-created doctors
      // are treated as already approved (the admin is the reviewer).
      userDocData.applicationStatus = isAdminCreated ? "approved" : "pending";
      userDocData.isVerified = isAdminCreated;
      userDocData.appliedAt = new Date().toISOString();
      if (isAdminCreated) {
        userDocData.createdBy = "admin";
      }
      if (userData.medicalCondition) {
        userDocData.medicalCondition = userData.medicalCondition.trim();
      }

      if (userData.cvFile) {
        const cvUpload = await uploadFileToStorage(
          userData.cvFile,
          `doctor-cvs/${user.uid}`,
          "cv",
        );

        if (!cvUpload.success) {
          throw new Error(cvUpload.error || "Unable to upload CV");
        }

        userDocData.cvUrl = cvUpload.url;
        userDocData.cvFileName = cvUpload.metadata.originalName;
        userDocData.cvStoragePath = cvUpload.metadata.path;
      }
    }

    // Store user data in appropriate Firestore collection
    if (userData.userType === "doctor") {
      await setDoc(doc(db, "doctors", user.uid), userDocData);

      // Ensure every new doctor starts with full 24/7 availability by default.
      try {
        await saveDoctorAvailability(user.uid, DEFAULT_DOCTOR_24_BY_7_SCHEDULE, false);
      } catch (availabilityError) {
        console.error("Error initializing default doctor availability:", availabilityError);
      }
    } else {
      await setDoc(doc(db, "users", user.uid), userDocData);
    }

    const isPendingDoctor =
      userData.userType === "doctor" && userDocData.applicationStatus === "pending";

    if (isPendingDoctor) {
      try {
        await signOut(auth);
      } catch (signOutError) {
        console.error("Error signing out pending doctor after signup:", signOutError);
      }

      return {
        success: true,
        user: userDocData,
        firebaseUser: null,
        requiresAdminApproval: true,
        requiresEmailVerification: false,
        message:
          "Your application has been submitted and is pending admin review. You will receive an email when a decision is made. You can sign in to the doctor dashboard only after approval.",
      };
    }

    return {
      success: true,
      user: userDocData,
      firebaseUser: user,
      message: "Account created successfully! Please check your email and click the verification link to complete your registration.",
      requiresEmailVerification: true,
    };
  } catch (error) {
    console.error("Error signing up user:", error);
    return {
      success: false,
      error: error.message,
    };
  }
};

// Sign in user
export const signInUser = async (email, password, userType) => {
  try {
    const userCredential = await signInWithEmailAndPassword(
      auth,
      email,
      password,
    );
    const user = userCredential.user;

    // Get user data from appropriate Firestore collection
    let userDoc;
    let userData = null;
    
    if (userType === "doctor") {
      // First check regular doctors collection
      userDoc = await getDoc(doc(db, "doctors", user.uid));
      if (userDoc.exists()) {
        userData = userDoc.data();
      } else {
        // If not found in doctors, check vipDoctors collection
        const vipUserDoc = await getDoc(doc(db, "vipDoctors", user.uid));
        if (vipUserDoc.exists()) {
          userData = vipUserDoc.data();
        }
      }
    } else {
      userDoc = await getDoc(doc(db, "users", user.uid));
      if (userDoc.exists()) {
        userData = userDoc.data();
      }
    }

    if (!userData) {
      await signOut(auth);
      throw new Error("User data not found");
    }

    // Verify user type matches
    if (userData.userType !== userType) {
      await signOut(auth);
      throw new Error("Invalid user type");
    }

    // Check if email is verified (only for patients, not doctors)
    if (
      userType === "patient" &&
      !user.emailVerified &&
      user.providerData[0]?.providerId === "password"
    ) {
      await signOut(auth);
      throw new Error("Please verify your email address before logging in. Check your inbox for the verification link.");
    }

    // Unapproved doctors may have a Firebase Auth account, but they must not
    // receive a session until an admin sets applicationStatus to "approved".
    // Missing applicationStatus is treated as approved (existing records).
    if (userType === "doctor") {
      const applicationStatus = userData.applicationStatus || "approved";
      if (applicationStatus === "pending" || applicationStatus === "rejected") {
        await signOut(auth);
        return {
          success: false,
          error:
            applicationStatus === "pending"
              ? "Your doctor application is under review. You will receive an email when a decision is made."
              : "Your doctor application was not approved. Please contact support if you have questions.",
          applicationStatus,
        };
      }
    }

    return {
      success: true,
      user: userData,
      firebaseUser: user,
    };
  } catch (error) {
    console.error("Error signing in user:", error);
    return {
      success: false,
      error: error.message,
    };
  }
};

// Sign out user
export const signOutUser = async () => {
  try {
    await signOut(auth);
    return { success: true };
  } catch (error) {
    console.error("Error signing out:", error);
    return { success: false, error: error.message };
  }
};

// Send password reset email
export const sendPasswordReset = async (email) => {
  try {
    await sendPasswordResetEmail(auth, email);
    return {
      success: true,
      message: "Password reset email sent successfully. Please check your inbox.",
    };
  } catch (error) {
    console.error("Error sending password reset email:", error);

    let errorMessage = "Failed to send password reset email. Please try again.";

    if (error.code === "auth/user-not-found") {
      errorMessage = "No account found with this email address.";
    } else if (error.code === "auth/invalid-email") {
      errorMessage = "Please enter a valid email address.";
    } else if (error.code === "auth/too-many-requests") {
      errorMessage = "Too many password reset attempts. Please try again later.";
    }

    return {
      success: false,
      error: errorMessage,
    };
  }
};

// Change password for authenticated user
export const changePassword = async (currentPassword, newPassword) => {
  try {
    const user = auth.currentUser;

    if (!user) {
      throw new Error("No user is currently signed in.");
    }

    if (!currentPassword || !newPassword) {
      throw new Error("Current password and new password are required.");
    }

    if (newPassword.length < 6) {
      throw new Error("New password must be at least 6 characters long.");
    }

    // Create credential with current password
    const credential = EmailAuthProvider.credential(user.email, currentPassword);

    // Reauthenticate the user
    await reauthenticateWithCredential(user, credential);

    // Update the password
    await updatePassword(user, newPassword);

    return {
      success: true,
      message: "Password changed successfully.",
    };
  } catch (error) {
    console.error("Error changing password:", error);

    let errorMessage = "Failed to change password. Please try again.";

    if (error.code === "auth/wrong-password") {
      errorMessage = "Current password is incorrect.";
    } else if (error.code === "auth/weak-password") {
      errorMessage = "New password is too weak. Please choose a stronger password.";
    } else if (error.code === "auth/requires-recent-login") {
      errorMessage = "Please log out and log back in before changing your password.";
    } else if (error.code === "auth/user-not-found") {
      errorMessage = "User account not found.";
    } else if (error.message) {
      errorMessage = error.message;
    }

    return {
      success: false,
      error: errorMessage,
    };
  }
};

// Simple image compression utility
const compressImage = async (file, maxWidth = 1200, quality = 0.8) => {
  return new Promise((resolve, reject) => {
    try {
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      const img = new Image();

      img.onload = () => {
        try {
          // Calculate new dimensions
          let { width, height } = img;

          // Only compress if image is larger than maxWidth
          if (width > maxWidth) {
            height = (height * maxWidth) / width;
            width = maxWidth;
          }

          canvas.width = width;
          canvas.height = height;

          // Draw and compress
          ctx.drawImage(img, 0, 0, width, height);

          // Convert to blob
          canvas.toBlob(
            (blob) => {
              if (blob) {
                resolve(blob);
              } else {
                reject(new Error("Failed to compress image"));
              }
            },
            file.type,
            quality,
          );
        } catch (error) {
          reject(error);
        }
      };

      img.onerror = () => {
        reject(new Error("Failed to load image for compression"));
      };

      img.src = URL.createObjectURL(file);
    } catch (error) {
      reject(error);
    }
  });
};

// Optimized image upload function
export const uploadImageToStorage = async (imageFile, folderPath, fileName) => {
  try {
    // Validate input
    if (!imageFile) {
      throw new Error("No image file provided");
    }

    if (!imageFile.type.startsWith("image/")) {
      throw new Error("Please select a valid image file (JPG, PNG, etc.)");
    }

    // Check file size (limit to 2MB for faster upload)
    const maxSize = 2 * 1024 * 1024; // 2MB
    if (imageFile.size > maxSize) {
      throw new Error(
        "Image size must be less than 2MB. Please choose a smaller image.",
      );
    }

    // Compress image if it's larger than 500KB for faster processing
    let processedFile = imageFile;
    if (imageFile.size > 500 * 1024) {
      try {
        processedFile = await compressImage(imageFile, 800, 0.7); // Smaller dimensions, lower quality for speed
      } catch (compressionError) {
        processedFile = imageFile;
      }
    }

    // Create unique filename
    const timestamp = Date.now();
    const fileExtension = imageFile.name.split(".").pop();
    const uniqueFileName = `${fileName.replace(/\.[^/.]+$/, "")}_${timestamp}.${fileExtension}`;

    // Create storage reference
    const imageRef = ref(storage, `${folderPath}/${uniqueFileName}`);

    // Set metadata
    const metadata = {
      contentType: processedFile.type,
      customMetadata: {
        uploadedAt: new Date().toISOString(),
        originalName: imageFile.name,
        originalSize: imageFile.size.toString(),
        processedSize: processedFile.size.toString(),
      },
    };


    // Upload the file
    const snapshot = await uploadBytes(imageRef, processedFile, metadata);


    // Get download URL
    const downloadURL = await getDownloadURL(snapshot.ref);


    return {
      success: true,
      url: downloadURL,
      metadata: {
        fileName: uniqueFileName,
        originalSize: imageFile.size,
        processedSize: processedFile.size,
        path: `${folderPath}/${uniqueFileName}`,
      },
    };
  } catch (error) {
    console.error("Image upload error:", error);

    // Handle specific Firebase errors
    let errorMessage = error.message;

    if (error.code === "storage/unauthorized") {
      errorMessage =
        "You do not have permission to upload images. Please check your authentication.";
    } else if (error.code === "storage/canceled") {
      errorMessage = "Upload was cancelled.";
    } else if (error.code === "storage/unknown") {
      errorMessage = "An unknown error occurred. Please try again.";
    } else if (error.message.includes("network")) {
      errorMessage =
        "Network error. Please check your internet connection and try again.";
    }

    return {
      success: false,
      error: errorMessage,
    };
  }
};

// General file upload function for medical records (supports images and documents)
export const uploadFileToStorage = async (file, folderPath, fileName) => {
  try {
    // Validate input
    if (!file) {
      throw new Error("No file provided");
    }

    // Define allowed file types and their max sizes
    const allowedTypes = {
      // Images
      'image/jpeg': 5 * 1024 * 1024, // 5MB
      'image/jpg': 5 * 1024 * 1024,  // 5MB
      'image/png': 5 * 1024 * 1024,  // 5MB
      'image/gif': 5 * 1024 * 1024,  // 5MB
      'image/webp': 5 * 1024 * 1024, // 5MB
      // Documents
      'application/pdf': 10 * 1024 * 1024, // 10MB
      'application/msword': 10 * 1024 * 1024, // 10MB
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 10 * 1024 * 1024, // 10MB (.docx)
      'text/plain': 5 * 1024 * 1024, // 5MB
    };

    // Check if file type is allowed
    if (!allowedTypes[file.type]) {
      throw new Error("File type not supported. Please upload PDF, DOC, DOCX, TXT, or image files (JPG, PNG, GIF, WEBP)");
    }

    // Check file size
    const maxSize = allowedTypes[file.type];
    if (file.size > maxSize) {
      const maxSizeMB = (maxSize / (1024 * 1024)).toFixed(1);
      throw new Error(`File size must be less than ${maxSizeMB}MB`);
    }

    // Create unique filename
    const timestamp = Date.now();
    const fileExtension = file.name.split(".").pop();
    const uniqueFileName = `${fileName.replace(/\.[^/.]+$/, "")}_${timestamp}.${fileExtension}`;

    // Create storage reference
    const fileRef = ref(storage, `${folderPath}/${uniqueFileName}`);

    // Set metadata
    const metadata = {
      contentType: file.type,
      customMetadata: {
        uploadedAt: new Date().toISOString(),
        originalName: file.name,
        fileSize: file.size.toString(),
        fileType: file.type,
      },
    };


    // Upload the file
    const snapshot = await uploadBytes(fileRef, file, metadata);


    // Get download URL
    const downloadURL = await getDownloadURL(snapshot.ref);


    return {
      success: true,
      url: downloadURL,
      metadata: {
        fileName: uniqueFileName,
        originalName: file.name,
        fileSize: file.size,
        fileType: file.type,
        path: `${folderPath}/${uniqueFileName}`,
      },
    };
  } catch (error) {
    console.error("File upload error:", error);

    // Handle specific Firebase errors
    let errorMessage = error.message;

    if (error.code === "storage/unauthorized") {
      errorMessage = "You do not have permission to upload files. Please check your authentication.";
    } else if (error.code === "storage/canceled") {
      errorMessage = "Upload was cancelled.";
    } else if (error.code === "storage/unknown") {
      errorMessage = "An unknown error occurred. Please try again.";
    } else if (error.message.includes("network")) {
      errorMessage = "Network error. Please check your internet connection and try again.";
    }

    return {
      success: false,
      error: errorMessage,
    };
  }
};

// Update user profile data in Firestore
export const updateUserProfile = async (userId, profileData, userType = null) => {
  try {

    const updateData = {
      ...profileData,
      updatedAt: new Date().toISOString(),
    };

    // Determine which collection to update
    let collectionName = "users";

    // If userType is specified, use appropriate collection
    if (userType === "doctor") {
      // First check if user exists in doctors collection
      const doctorCheck = await getDoc(doc(db, "doctors", userId));
      if (doctorCheck.exists()) {
        collectionName = "doctors";
      } else {
        // Check if user exists in vipDoctors collection
        const vipDoctorCheck = await getDoc(doc(db, "vipDoctors", userId));
        if (vipDoctorCheck.exists()) {
          collectionName = "vipDoctors";
        } else {
          collectionName = "doctors"; // Default to doctors for new doctor profiles
        }
      }
    } else if (!userType) {
      // If userType not specified, try to determine from existing data
      const doctorCheck = await getDoc(doc(db, "doctors", userId));
      if (doctorCheck.exists()) {
        collectionName = "doctors";
      } else {
        const vipDoctorCheck = await getDoc(doc(db, "vipDoctors", userId));
        if (vipDoctorCheck.exists()) {
          collectionName = "vipDoctors";
        }
      }
    }

    const userRef = doc(db, collectionName, userId);
    // Use setDoc with merge: true to create document if it doesn't exist
    await setDoc(userRef, updateData, { merge: true });

    return { success: true };
  } catch (error) {
    console.error("Profile update error:", error);
    return {
      success: false,
      error: error.message || "Failed to update profile",
    };
  }
};

// Get user profile data from Firestore
export const getUserProfile = async (userId, userType = null) => {
  try {

    // Try doctors collection first if userType is doctor
    if (userType === "doctor") {
      const doctorRef = doc(db, "doctors", userId);
      const doctorSnap = await getDoc(doctorRef);

      if (doctorSnap.exists()) {
        const userData = doctorSnap.data();
        return {
          success: true,
          userData: userData,
        };
      }

      // If not found in doctors, check vipDoctors collection
      const vipDoctorRef = doc(db, "vipDoctors", userId);
      const vipDoctorSnap = await getDoc(vipDoctorRef);

      if (vipDoctorSnap.exists()) {
        const userData = vipDoctorSnap.data();
        return {
          success: true,
          userData: userData,
        };
      }
    }

    // Try users collection
    const userRef = doc(db, "users", userId);
    const userSnap = await getDoc(userRef);

    if (userSnap.exists()) {
      const userData = userSnap.data();
      return {
        success: true,
        userData: userData,
      };
    }

    // If userType not specified, try doctors collection as fallback
    if (!userType) {
      const doctorRef = doc(db, "doctors", userId);
      const doctorSnap = await getDoc(doctorRef);

      if (doctorSnap.exists()) {
        const userData = doctorSnap.data();
        return {
          success: true,
          userData: userData,
        };
      }

      // Also try vipDoctors as fallback
      const vipDoctorRef = doc(db, "vipDoctors", userId);
      const vipDoctorSnap = await getDoc(vipDoctorRef);

      if (vipDoctorSnap.exists()) {
        const userData = vipDoctorSnap.data();
        return {
          success: true,
          userData: userData,
        };
      }
    }

    return {
      success: false,
      error: "User profile not found",
    };
  } catch (error) {
    console.error("Get user profile error:", error);
    return {
      success: false,
      error: error.message || "Failed to get user profile",
    };
  }
};

// Get user data (alias for getUserProfile)
export const getUserData = async (uid) => {
  return await getUserProfile(uid);
};

// Upload and update profile picture
export const uploadAndUpdateProfilePicture = async (userId, imageFile) => {
  try {

    // Upload image to storage
    const uploadResult = await uploadImageToStorage(
      imageFile,
      "profile_images",
      `profile_${userId}`,
    );

    if (!uploadResult.success) {
      return uploadResult;
    }

    // Update user profile with new image URL
    const updateResult = await updateUserProfile(userId, {
      profileImage: uploadResult.url,
    });

    if (!updateResult.success) {
      return {
        success: false,
        error:
          "Image uploaded but failed to update profile: " + updateResult.error,
      };
    }

    return {
      success: true,
      url: uploadResult.url,
      message: "Profile picture updated successfully",
    };
  } catch (error) {
    console.error("Upload and update profile picture error:", error);
    return {
      success: false,
      error: error.message || "Failed to upload and update profile picture",
    };
  }
};

// Sign in with social providers (Google/Apple)
export const signInWithSocialProvider = async (socialUserData, userType) => {
  try {
    // Doctor applications collect license / specialization data that social
    // providers cannot supply, and they require admin approval. Keep social
    // auth on the patient flow only.
    if (userType === "doctor") {
      return {
        success: false,
        error:
          "Doctor accounts cannot be created with social sign-in. Please use the doctor registration form.",
      };
    }

    // Validate required data
    if (!socialUserData.email) {
      throw new Error("Email is required for social sign-in");
    }

    const currentTime = new Date().toISOString();
    const normalizedEmail = String(socialUserData.email || "")
      .trim()
      .toLowerCase();
    const socialProfileImage =
      socialUserData.profileImage || socialUserData.profilePicture || "";

    // Prefer Firebase Auth uid so getUserProfile(user.uid) can always resolve social users.
    const preferredUid =
      socialUserData.uid ||
      socialUserData.firebaseUid ||
      socialUserData.providerUid ||
      null;

    let existingDoc = null;

    if (preferredUid) {
      const existingByUidSnap = await getDoc(doc(db, "users", preferredUid));
      if (existingByUidSnap.exists()) {
        existingDoc = existingByUidSnap;
      }
    }

    if (!existingDoc) {
      const usersRef = collection(db, "users");
      const emailQuery = query(usersRef, where("email", "==", normalizedEmail));
      const querySnapshot = await getDocs(emailQuery);
      if (!querySnapshot.empty) {
        existingDoc = querySnapshot.docs[0];
      }
    }

    let userData;
    let isNewUser = false;

    if (existingDoc) {
      const existingData = existingDoc.data();

      // Verify user type matches for existing users
      if (existingData.userType && existingData.userType !== userType) {
        throw new Error(
          `This email is registered as a ${existingData.userType}. Please select the correct account type.`,
        );
      }

      const targetDocId = preferredUid || existingDoc.id;
      const firstName = existingData.firstName || socialUserData.firstName || "";
      const lastName = existingData.lastName || socialUserData.lastName || "";

      userData = {
        ...existingData,
        uid: targetDocId,
        email: existingData.email || normalizedEmail,
        firstName,
        lastName,
        fullName:
          existingData.fullName ||
          socialUserData.fullName ||
          `${firstName} ${lastName}`.trim(),
        username:
          existingData.username ||
          socialUserData.username ||
          normalizedEmail.split("@")[0],
        userType: existingData.userType || userType,
        provider: socialUserData.provider || existingData.provider || "google",
        providerId: socialUserData.providerId || existingData.providerId || targetDocId,
        profileImage: existingData.profileImage || socialProfileImage,
        profilePicture:
          existingData.profilePicture ||
          existingData.profileImage ||
          socialProfileImage,
        emailVerified:
          socialUserData.emailVerified ?? existingData.emailVerified ?? false,
        lastLogin: currentTime,
        isActive: existingData.isActive !== false,
      };

      await setDoc(doc(db, "users", targetDocId), userData, { merge: true });
    } else {
      isNewUser = true;
      const newUserId =
        preferredUid ||
        `${socialUserData.provider || "social"}_${
          socialUserData.providerId || Date.now()
        }`;

      userData = {
        uid: newUserId,
        firstName: socialUserData.firstName || "",
        lastName: socialUserData.lastName || "",
        fullName:
          socialUserData.fullName ||
          `${socialUserData.firstName || ""} ${socialUserData.lastName || ""}`.trim(),
        email: normalizedEmail,
        username: socialUserData.username || normalizedEmail.split("@")[0],
        userType,
        provider: socialUserData.provider || "social",
        providerId: socialUserData.providerId || newUserId,
        profileImage: socialProfileImage,
        profilePicture: socialProfileImage,
        emailVerified: socialUserData.emailVerified || false,
        createdAt: currentTime,
        lastLogin: currentTime,
        isActive: true,
        // Default values for profile completion
        age: "",
        gender: "",
        phone: "",
        phoneNumber: "",
        countryCode: "+92",
        fullPhoneNumber: "",
        profileComplete: false,
      };

      // Add user-specific fields based on type
      if (userType === "patient") {
        userData.address = "";
        userData.emergencyContact = "";
        userData.medicalHistory = [];
      } else if (userType === "doctor") {
        userData.doctorType = "";
        userData.specialization = "";
        userData.licenseNumber = "";
        userData.experience = "";
        userData.hospitalAffiliation = "";
        userData.consultationFee = 0;
        userData.bio = "";
        userData.qualifications = [];
        userData.availability = {};
        userData.isVerified = false;
      }

      await setDoc(doc(db, "users", newUserId), userData, { merge: true });
    }

    return {
      success: true,
      user: userData,
      isNewUser,
    };
  } catch (error) {
    console.error("Error signing in with social provider:", error);
    return {
      success: false,
      error: error.message || "Social sign-in failed. Please try again.",
    };
  }
};