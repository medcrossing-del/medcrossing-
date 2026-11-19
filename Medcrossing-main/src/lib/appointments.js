// Appointment management utility functions
import {
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
} from "firebase/firestore";
import { db } from "./firebase";
import moment from "moment-timezone";

// Import timezone utilities
import { convertAppointmentToUTC as convertToUTC } from "./timezoneUtils";

// Helper function to convert appointment time to UTC for storage
const convertAppointmentToUTC = (appointmentData) => {
  try {
    if (!appointmentData.appointmentDate || !appointmentData.appointmentTime) {
      return appointmentData;
    }

    // Use the robust timezone utility
    const utcData = convertToUTC(
      appointmentData.appointmentDate,
      appointmentData.appointmentTime,
      appointmentData.timezone || "Asia/Karachi"
    );
    
    if (utcData) {
      return {
        ...appointmentData,
        appointmentDateTimeUTC: utcData.utcDateTime,
        appointmentDateUTC: utcData.utcDate,
        appointmentTimeUTC: utcData.utcTime,
        originalTimezone: utcData.originalTimezone,
        // Keep original fields for backward compatibility
        appointmentDate: appointmentData.appointmentDate,
        appointmentTime: appointmentData.appointmentTime
      };
    }
    
    return appointmentData;
  } catch (error) {
    console.error("Error converting appointment to UTC:", error);
    return appointmentData;
  }
};

// Create a new appointment with slot validation and locking
export const createAppointment = async (appointmentData) => {
  try {
    // Check if appointment already exists with same payment intent ID
    if (appointmentData.paymentIntentId) {
      const existingQuery = query(
        collection(db, "appointments"),
        where("paymentIntentId", "==", appointmentData.paymentIntentId)
      );
      const existingSnapshot = await getDocs(existingQuery);
      
      if (!existingSnapshot.empty) {
        return { 
          success: false, 
          error: "Appointment already exists for this payment.",
          existingId: existingSnapshot.docs[0].id
        };
      }
    }

    // Import availability functions
    const { generateAvailableSlots } = await import('./availability');
    
    // Check if the selected time slot is still available
    if (appointmentData.doctorId && appointmentData.appointmentDate && appointmentData.appointmentTime) {
      const availableSlots = await generateAvailableSlots(
        appointmentData.doctorId, 
        appointmentData.appointmentDate
      );
      
      if (availableSlots.success && !availableSlots.slots.includes(appointmentData.appointmentTime)) {
        return { 
          success: false, 
          error: "This time slot is no longer available. Please select another time." 
        };
      }
    }
    
    const appointmentsRef = collection(db, "appointments");
    
    // Convert appointment time to UTC for storage
    const appointmentDataWithUTC = convertAppointmentToUTC(appointmentData);
    
    const docRef = await addDoc(appointmentsRef, {
      ...appointmentDataWithUTC,
      duration: appointmentData.duration || "15 Min", // Default to 15 minutes
      createdAt: moment().utc().toISOString(),
      updatedAt: moment().utc().toISOString(),
      status: appointmentData.status || "confirmed", // Set to confirmed after payment
      isSlotLocked: true, // Lock the slot
    });


    // Calendar event creation will be handled server-side via webhook

    return { success: true, id: docRef.id };
  } catch (error) {
    console.error("Error creating appointment:", error);
    return { success: false, error: error.message };
  }
};

// Get appointments by patient email
export const getAppointmentsByPatient = async (patientEmail) => {
  try {
    const appointmentsRef = collection(db, "appointments");

    // Use simple query to avoid index requirement
    const q = query(appointmentsRef, where("patientEmail", "==", patientEmail));
    const querySnapshot = await getDocs(q);

    const appointments = [];
    const seenAppointments = new Set(); // Track unique appointments

    querySnapshot.forEach((doc) => {
      const data = doc.data();
      
      // Create unique identifier based on multiple fields to prevent duplicates
      const uniqueKey = `${data.appointmentId || doc.id}_${data.paymentIntentId || ''}_${data.doctorId}_${data.appointmentDate}_${data.appointmentTime}`;
      
      if (!seenAppointments.has(uniqueKey)) {
        seenAppointments.add(uniqueKey);
        appointments.push({
          id: doc.id,
          ...data,
        });
      } else {
      }
    });

    // Sort by createdAt on the client side
    appointments.sort((a, b) => {
      const dateA = new Date(a.createdAt || a.appointmentDate);
      const dateB = new Date(b.createdAt || b.appointmentDate);
      return dateB - dateA; // Descending order
    });

    return { success: true, appointments };
  } catch (error) {
    console.error("Error fetching patient appointments:", error);
    // Fallback: fetch all and filter client-side if query fails
    try {
      const appointmentsRef = collection(db, "appointments");
      const allDocsSnapshot = await getDocs(appointmentsRef);
      const appointments = [];
      const seenAppointments = new Set();

      allDocsSnapshot.forEach((doc) => {
        const data = doc.data();
        if (data.patientEmail === patientEmail) {
          // Create unique identifier for fallback as well
          const uniqueKey = `${data.appointmentId || doc.id}_${data.paymentIntentId || ''}_${data.doctorId}_${data.appointmentDate}_${data.appointmentTime}`;
          
          if (!seenAppointments.has(uniqueKey)) {
            seenAppointments.add(uniqueKey);
            appointments.push({
              id: doc.id,
              ...data,
            });
          }
        }
      });

      appointments.sort((a, b) => {
        const dateA = new Date(a.createdAt || a.appointmentDate);
        const dateB = new Date(b.createdAt || b.appointmentDate);
        return dateB - dateA;
      });

      return { success: true, appointments };
    } catch (fallbackError) {
      console.error("Fallback query also failed:", fallbackError);
      return { success: false, error: fallbackError.message };
    }
  }
};

// Get appointments by doctor ID
export const getAppointmentsByDoctor = async (doctorId) => {
  try {
    const appointmentsRef = collection(db, "appointments");

    // Use simple query to avoid index requirement
    const q = query(appointmentsRef, where("doctorId", "==", doctorId));
    const querySnapshot = await getDocs(q);

    const appointments = [];
    const seenAppointments = new Set(); // Track unique appointments

    querySnapshot.forEach((doc) => {
      const data = doc.data();
      
      // Create unique identifier based on multiple fields to prevent duplicates
      const uniqueKey = `${data.appointmentId || doc.id}_${data.paymentIntentId || ''}_${data.patientEmail}_${data.appointmentDate}_${data.appointmentTime}`;
      
      if (!seenAppointments.has(uniqueKey)) {
        seenAppointments.add(uniqueKey);
        appointments.push({
          id: doc.id,
          ...data,
        });
      } else {
      }
    });

    // Sort by createdAt on the client side
    appointments.sort((a, b) => {
      const dateA = new Date(a.createdAt || a.appointmentDate);
      const dateB = new Date(b.createdAt || b.appointmentDate);
      return dateB - dateA; // Descending order
    });

    return { success: true, appointments };
  } catch (error) {
    console.error("Error fetching doctor appointments:", error);
    // Fallback: fetch all and filter client-side if query fails
    try {
      const appointmentsRef = collection(db, "appointments");
      const allDocsSnapshot = await getDocs(appointmentsRef);
      const appointments = [];
      const seenAppointments = new Set();

      allDocsSnapshot.forEach((doc) => {
        const data = doc.data();
        if (data.doctorId === doctorId) {
          // Create unique identifier for fallback as well
          const uniqueKey = `${data.appointmentId || doc.id}_${data.paymentIntentId || ''}_${data.patientEmail}_${data.appointmentDate}_${data.appointmentTime}`;
          
          if (!seenAppointments.has(uniqueKey)) {
            seenAppointments.add(uniqueKey);
            appointments.push({
              id: doc.id,
              ...data,
            });
          }
        }
      });

      appointments.sort((a, b) => {
        const dateA = new Date(a.createdAt || a.appointmentDate);
        const dateB = new Date(b.createdAt || b.appointmentDate);
        return dateB - dateA;
      });

      return { success: true, appointments };
    } catch (fallbackError) {
      console.error("Fallback query also failed:", fallbackError);
      return { success: false, error: fallbackError.message };
    }
  }
};

// Update appointment status
export const updateAppointmentStatus = async (appointmentId, status) => {
  try {
    const appointmentRef = doc(db, "appointments", appointmentId);
    
    // Get current appointment data
    const appointmentSnap = await getDoc(appointmentRef);
    const appointmentData = appointmentSnap.data();
    
    const updateData = {
      status: status,
      updatedAt: moment().utc().toISOString(),
    };

    // Add expiredAt timestamp if status is expired
    if (status === "expired") {
      updateData.expiredAt = moment().utc().toISOString();
    }
    
    await updateDoc(appointmentRef, updateData);

    // Calendar event updates will be handled server-side if needed

    return { success: true };
  } catch (error) {
    console.error("Error updating appointment status:", error);
    return { success: false, error: error.message };
  }
};

// Create transaction record
export const createTransaction = async (transactionData) => {
  try {
    const transactionsRef = collection(db, "transactions");
    const docRef = await addDoc(transactionsRef, {
      ...transactionData,
      createdAt: moment().utc().toISOString(),
      updatedAt: moment().utc().toISOString(),
    });

    return { success: true, id: docRef.id };
  } catch (error) {
    console.error("Error creating transaction:", error);
    return { success: false, error: error.message };
  }
};

// Get patient details by email
export const getPatientByEmail = async (patientEmail) => {
  try {
    const usersRef = collection(db, "users");
    const q = query(usersRef, where("email", "==", patientEmail));
    const querySnapshot = await getDocs(q);

    if (!querySnapshot.empty) {
      const patientDoc = querySnapshot.docs[0];
      return { success: true, patient: { id: patientDoc.id, ...patientDoc.data() } };
    } else {
      return { success: false, error: "Patient not found" };
    }
  } catch (error) {
    console.error("Error fetching patient details:", error);
    return { success: false, error: error.message };
  }
};

// Get transactions by patient email
export const getTransactionsByPatient = async (patientEmail) => {
  try {
    const transactionsRef = collection(db, "transactions");

    // Use simple query to avoid index requirement
    const q = query(transactionsRef, where("patientEmail", "==", patientEmail));
    const querySnapshot = await getDocs(q);

    const transactions = [];
    querySnapshot.forEach((doc) => {
      transactions.push({
        id: doc.id,
        ...doc.data(),
      });
    });

    // Sort by createdAt on the client side
    transactions.sort((a, b) => {
        const dateA = new Date(a.createdAt || a.paymentDate);
        const dateB = new Date(b.createdAt || b.paymentDate);
        return dateB - dateA;
    });

    return { success: true, transactions };
  } catch (error) {
    console.error("Error fetching patient transactions:", error);
    // Fallback: fetch all and filter client-side if query fails
    try {
      const transactionsRef = collection(db, "transactions");
      const allDocsSnapshot = await getDocs(transactionsRef);
      const transactions = [];
      allDocsSnapshot.forEach((doc) => {
        const data = doc.data();
        if (data.patientEmail === patientEmail) {
          transactions.push({
            id: doc.id,
            ...data,
          });
        }
      });

      transactions.sort((a, b) => {
        const dateA = new Date(a.createdAt || a.paymentDate);
        const dateB = new Date(b.createdAt || b.paymentDate);
        return dateB - dateA;
      });

      return { success: true, transactions };
    } catch (fallbackError) {
      console.error("Fallback query also failed:", fallbackError);
      return { success: false, error: fallbackError.message };
    }
  }
};