import { collection, addDoc, getDocs, query, where, orderBy } from "firebase/firestore";
import { db } from "./firebase";

// Add a consultation request
export const addConsultationRequest = async (requestData) => {
  try {
    const timestamp = new Date().toISOString();
    const docRef = await addDoc(collection(db, "consultationRequests"), {
      ...requestData,
      createdAt: timestamp,
      updatedAt: timestamp,
      status: "pending",
      // Email tracking for VIP requests
      emailSent: false,
      emailSentAt: null,
      emailError: null
    });


    // VIP appointment emails are now handled via API route to avoid client-side issues
    if (requestData.isVipRequest) {
    }

    return { success: true, id: docRef.id };
  } catch (error) {
    console.error("Error adding consultation request:", error);
    return { success: false, error: error.message };
  }
};

// Get consultation requests by email
export const getConsultationRequestsByEmail = async (email) => {
  try {
    const q = query(
      collection(db, "consultationRequests"),
      where("email", "==", email),
      orderBy("createdAt", "desc")
    );

    const querySnapshot = await getDocs(q);
    const requests = [];

    querySnapshot.forEach((doc) => {
      requests.push({
        id: doc.id,
        ...doc.data()
      });
    });

    return { success: true, requests };
  } catch (error) {
    console.error("Error getting consultation requests:", error);
    return { success: false, error: error.message };
  }
};

// Get all consultation requests (for admin)
export const getAllConsultationRequests = async () => {
  try {
    const q = query(
      collection(db, "consultationRequests"),
      orderBy("createdAt", "desc")
    );

    const querySnapshot = await getDocs(q);
    const requests = [];

    querySnapshot.forEach((doc) => {
      requests.push({
        id: doc.id,
        ...doc.data()
      });
    });

    return { success: true, requests };
  } catch (error) {
    console.error("Error getting all consultation requests:", error);
    return { success: false, error: error.message };
  }
};

// Get consultation requests by doctor ID
export const getConsultationRequestsByDoctorId = async (doctorId) => {
  try {
    const q = query(
      collection(db, "consultationRequests"),
      where("doctorId", "==", doctorId),
      orderBy("createdAt", "desc")
    );

    const querySnapshot = await getDocs(q);
    const requests = [];

    querySnapshot.forEach((doc) => {
      requests.push({
        id: doc.id,
        ...doc.data()
      });
    });

    return { success: true, requests };
  } catch (error) {
    console.error("Error getting consultation requests by doctor ID:", error);
    return { success: false, error: error.message };
  }
};

// Update email status for consultation request
export const updateConsultationRequestEmailStatus = async (requestId, emailSent, emailError = null) => {
  try {
    const { doc, updateDoc } = await import("firebase/firestore");
    
    const requestRef = doc(db, "consultationRequests", requestId);
    const updateData = {
      emailSent: emailSent,
      emailSentAt: emailSent ? new Date().toISOString() : null,
      emailError: emailError,
      updatedAt: new Date().toISOString()
    };

    await updateDoc(requestRef, updateData);
    
    return { success: true };
  } catch (error) {
    console.error("Error updating email status:", error);
    return { success: false, error: error.message };
  }
};