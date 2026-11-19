
import { 
  collection, 
  addDoc, 
  getDocs, 
  doc, 
  updateDoc, 
  deleteDoc, 
  query, 
  where, 
  orderBy,
  serverTimestamp 
} from 'firebase/firestore';
import { db } from './firebase';

const COLLECTION_NAME = 'medicationReminders';

// Create a new medication reminder
export const createMedicationReminder = async (reminderData) => {
  try {
    const docRef = await addDoc(collection(db, COLLECTION_NAME), {
      ...reminderData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      adherence: [],
      streak: 0
    });
    
    return { success: true, id: docRef.id };
  } catch (error) {
    console.error("❌ Error creating medication reminder:", error);
    return { success: false, error: error.message };
  }
};

// Get all medication reminders for a patient
export const getMedicationReminders = async (patientEmail) => {
  try {
    const q = query(
      collection(db, COLLECTION_NAME),
      where("patientEmail", "==", patientEmail)
    );
    
    const querySnapshot = await getDocs(q);
    const reminders = [];
    
    querySnapshot.forEach((doc) => {
      reminders.push({
        id: doc.id,
        ...doc.data()
      });
    });
    
    // Sort by createdAt in JavaScript instead of Firestore query
    reminders.sort((a, b) => {
      const dateA = a.createdAt?.toDate?.() || new Date(0);
      const dateB = b.createdAt?.toDate?.() || new Date(0);
      return dateB - dateA; // desc order
    });
    
    return { success: true, data: reminders };
  } catch (error) {
    console.error("❌ Error fetching medication reminders:", error);
    return { success: false, error: error.message };
  }
};

// Update a medication reminder
export const updateMedicationReminder = async (reminderId, updateData) => {
  try {
    const reminderRef = doc(db, COLLECTION_NAME, reminderId);
    await updateDoc(reminderRef, {
      ...updateData,
      updatedAt: serverTimestamp()
    });
    
    return { success: true };
  } catch (error) {
    console.error("❌ Error updating medication reminder:", error);
    return { success: false, error: error.message };
  }
};

// Delete a medication reminder
export const deleteMedicationReminder = async (reminderId) => {
  try {
    await deleteDoc(doc(db, COLLECTION_NAME, reminderId));
    return { success: true };
  } catch (error) {
    console.error("❌ Error deleting medication reminder:", error);
    return { success: false, error: error.message };
  }
};

// Update adherence for a medication reminder
export const updateAdherence = async (reminderId, adherenceKey, streak) => {
  try {
    const reminderRef = doc(db, COLLECTION_NAME, reminderId);
    
    // Get current reminder data
    const reminderDoc = await getDocs(query(collection(db, COLLECTION_NAME), where("__name__", "==", reminderId)));
    let currentAdherence = [];
    
    reminderDoc.forEach((doc) => {
      const data = doc.data();
      currentAdherence = data.adherence || [];
    });
    
    // Add new adherence if not already present
    if (!currentAdherence.includes(adherenceKey)) {
      currentAdherence.push(adherenceKey);
    }
    
    await updateDoc(reminderRef, {
      adherence: currentAdherence,
      streak: streak,
      updatedAt: serverTimestamp()
    });
    
    return { success: true };
  } catch (error) {
    console.error("❌ Error updating adherence:", error);
    return { success: false, error: error.message };
  }
};

// Get reminders for today
export const getTodaysReminders = async (patientEmail) => {
  try {
    const result = await getMedicationReminders(patientEmail);
    if (!result.success) return result;
    
    const today = new Date().toISOString().split('T')[0];
    const todaysReminders = result.data.filter(reminder => {
      const startDate = new Date(reminder.startDate);
      const endDate = reminder.endDate ? new Date(reminder.endDate) : null;
      const currentDate = new Date(today);
      
      return currentDate >= startDate && (!endDate || currentDate <= endDate);
    });
    
    return { success: true, data: todaysReminders };
  } catch (error) {
    console.error("❌ Error getting today's reminders:", error);
    return { success: false, error: error.message };
  }
};
