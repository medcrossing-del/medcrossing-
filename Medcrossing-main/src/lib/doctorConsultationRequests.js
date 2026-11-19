import {
  collection,
  doc,
  getDocs,
  getDoc,
  updateDoc,
  query,
  where,
  orderBy,
  addDoc,
  deleteDoc,
  serverTimestamp
} from "firebase/firestore";
import { db } from "./firebase";

// Get consultation requests for a specific doctor
export const getConsultationRequestsByDoctor = async (doctorId) => {
  try {

    const requestsQuery = query(
      collection(db, 'consultationRequests'),
      where('doctorId', '==', doctorId),
      orderBy('createdAt', 'desc')
    );

    const querySnapshot = await getDocs(requestsQuery);
    const requests = [];

    querySnapshot.forEach((doc) => {
      requests.push({
        id: doc.id,
        ...doc.data()
      });
    });

    return {
      success: true,
      requests
    };
  } catch (error) {
    console.error('❌ Error fetching consultation requests:', error);
    return {
      success: false,
      error: error.message,
      requests: []
    };
  }
};

// Update consultation request status (approve/reject)
export const updateConsultationRequestStatus = async (requestId, status, doctorId) => {
  try {

    const requestRef = doc(db, 'consultationRequests', requestId);
    const updateData = {
      status: status,
      updatedAt: serverTimestamp()
    };

    if (status === 'approved') {
      updateData.approvedAt = serverTimestamp();
    } else if (status === 'rejected') {
      updateData.rejectedAt = serverTimestamp();
    }

    await updateDoc(requestRef, updateData);

    // Create notification for patient
    await addDoc(collection(db, 'notifications'), {
      userId: requestId, // This should be the patient ID from the request
      type: status === 'approved' ? 'vip_request_approved' : 'vip_request_rejected',
      title: status === 'approved' ? 'VIP Request Approved' : 'VIP Request Rejected',
      message: status === 'approved'
        ? 'Your VIP consultation request has been approved. You can now book appointments.'
        : 'Your VIP consultation request has been rejected.',
      read: false,
      createdAt: serverTimestamp(),
      doctorId: doctorId
    });

    return { success: true };
  } catch (error) {
    console.error('❌ Error updating consultation request status:', error);
    return {
      success: false,
      error: error.message
    };
  }
};

// Get doctor's availability slots
export const getDoctorAvailabilitySlots = async (doctorId) => {
  try {

    const availabilityQuery = query(
      collection(db, 'availability'),
      where('doctorId', '==', doctorId),
      orderBy('date', 'asc')
    );

    const querySnapshot = await getDocs(availabilityQuery);
    const slots = [];

    querySnapshot.forEach((doc) => {
      slots.push({
        id: doc.id,
        ...doc.data()
      });
    });

    return {
      success: true,
      slots
    };
  } catch (error) {
    console.error('❌ Error fetching availability slots:', error);
    return {
      success: false,
      error: error.message,
      slots: []
    };
  }
};

// Create a new availability slot
export const createAvailabilitySlot = async (doctorId, slotData) => {
  try {

    const docRef = await addDoc(collection(db, 'availability'), {
      doctorId,
      ...slotData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    return {
      success: true,
      slotId: docRef.id
    };
  } catch (error) {
    console.error('❌ Error creating availability slot:', error);
    return {
      success: false,
      error: error.message
    };
  }
};

// Delete an availability slot
export const deleteAvailabilitySlot = async (slotId) => {
  try {

    await deleteDoc(doc(db, 'availability', slotId));

    return { success: true };
  } catch (error) {
    console.error('❌ Error deleting availability slot:', error);
    return {
      success: false,
      error: error.message
    };
  }
};