
// Utility functions for managing expired appointments
import { collection, query, where, getDocs, updateDoc, doc } from "firebase/firestore";
import { db } from "./firebase";

// Check if an appointment is expired
export const isAppointmentExpired = (appointmentDate, appointmentTime) => {
  try {
    if (!appointmentDate || !appointmentTime || appointmentDate === "unknown" || appointmentTime === "unknown") {
      return false;
    }

    // Parse the appointment date and time
    const appointmentDateTime = new Date(`${appointmentDate} ${appointmentTime}`);
    const currentDateTime = new Date();

    // Check if the appointment datetime has passed
    return appointmentDateTime < currentDateTime;
  } catch (error) {
    console.error("Error checking if appointment is expired:", error);
    return false;
  }
};

// Update expired appointments in the database
export const updateExpiredAppointments = async (patientEmail) => {
  try {

    const appointmentsRef = collection(db, "appointments");
    const q = query(
      appointmentsRef, 
      where("patientEmail", "==", patientEmail),
      where("status", "in", ["confirmed", "scheduled"])
    );
    
    const querySnapshot = await getDocs(q);
    const expiredUpdates = [];

    for (const docSnapshot of querySnapshot.docs) {
      const appointmentData = docSnapshot.data();
      
      // Check if appointment is expired
      if (isAppointmentExpired(appointmentData.appointmentDate, appointmentData.appointmentTime)) {
        
        // Update appointment status to expired
        const appointmentRef = doc(db, "appointments", docSnapshot.id);
        await updateDoc(appointmentRef, {
          status: "expired",
          expiredAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        });
        
        expiredUpdates.push({
          id: docSnapshot.id,
          appointmentDate: appointmentData.appointmentDate,
          appointmentTime: appointmentData.appointmentTime
        });
      }
    }

    return { success: true, expiredCount: expiredUpdates.length, expiredAppointments: expiredUpdates };
    
  } catch (error) {
    console.error("❌ Error updating expired appointments:", error);
    return { success: false, error: error.message };
  }
};

// Get expired appointments for a patient
export const getExpiredAppointments = async (patientEmail) => {
  try {
    const appointmentsRef = collection(db, "appointments");
    const q = query(
      appointmentsRef, 
      where("patientEmail", "==", patientEmail),
      where("status", "==", "expired")
    );
    
    const querySnapshot = await getDocs(q);
    const expiredAppointments = [];

    querySnapshot.forEach((doc) => {
      expiredAppointments.push({
        id: doc.id,
        ...doc.data()
      });
    });

    // Sort by appointment date (most recent first)
    expiredAppointments.sort((a, b) => {
      const dateA = new Date(a.appointmentDate || a.createdAt);
      const dateB = new Date(b.appointmentDate || b.createdAt);
      return dateB - dateA;
    });

    return { success: true, appointments: expiredAppointments };
    
  } catch (error) {
    console.error("❌ Error fetching expired appointments:", error);
    return { success: false, error: error.message };
  }
};

// Batch update all expired appointments in the system (admin function)
export const updateAllExpiredAppointments = async () => {
  try {

    const appointmentsRef = collection(db, "appointments");
    const q = query(
      appointmentsRef, 
      where("status", "in", ["confirmed", "scheduled"])
    );
    
    const querySnapshot = await getDocs(q);
    const updates = [];

    for (const docSnapshot of querySnapshot.docs) {
      const appointmentData = docSnapshot.data();
      
      // Check if appointment is expired
      if (isAppointmentExpired(appointmentData.appointmentDate, appointmentData.appointmentTime)) {
        const appointmentRef = doc(db, "appointments", docSnapshot.id);
        updates.push(
          updateDoc(appointmentRef, {
            status: "expired",
            expiredAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          })
        );
      }
    }

    // Execute all updates
    await Promise.all(updates);

    return { success: true, updatedCount: updates.length };
    
  } catch (error) {
    console.error("❌ Error in batch update of expired appointments:", error);
    return { success: false, error: error.message };
  }
};
