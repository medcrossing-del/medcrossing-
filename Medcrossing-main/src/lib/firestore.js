import {
  collection,
  addDoc,
  getDocs,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  arrayUnion,
  arrayRemove,
  increment,
  Timestamp,
  serverTimestamp,
  writeBatch,
} from "firebase/firestore";
import { createUserWithEmailAndPassword } from "firebase/auth";
import { db, auth } from "./firebase";

// Doctor operations
export const getAllDoctors = async (includeInactive = false) => {
  try {
    const doctorsRef = collection(db, "doctors");
    const querySnapshot = await getDocs(doctorsRef);

    const doctors = [];
    querySnapshot.forEach((doc) => {
      const doctorData = doc.data();
      // If includeInactive is false, only return active doctors
      const applicationStatus = doctorData.applicationStatus || "approved";
      const isApproved = applicationStatus === "approved";
      // If includeInactive is false, only return active, approved doctors
      if ((includeInactive || doctorData.isActive !== false) && isApproved) {
        doctors.push({
          id: doc.id,
          ...doctorData
        });
      }
    });

    return { success: true, doctors };
  } catch (error) {
    console.error("Error fetching doctors:", error);
    return { success: false, error: error.message };
  }
};

// Get all doctors for admin (including inactive)
export const getAllDoctorsForAdmin = async () => {
  try {
    const doctorsRef = collection(db, "doctors");
    const querySnapshot = await getDocs(doctorsRef);

    const doctors = [];
    querySnapshot.forEach((doc) => {
      doctors.push({
        id: doc.id,
        ...doc.data()
      });
    });

    return { success: true, doctors };
  } catch (error) {
    console.error("Error fetching doctors for admin:", error);
    return { success: false, error: error.message };
  }
};

// Update doctor details
export const updateDoctorDetails = async (doctorId, updateData, isVip = false) => {
  try {
    const collectionName = isVip ? "vipDoctors" : "doctors";
    const doctorRef = doc(db, collectionName, doctorId);
    
    await updateDoc(doctorRef, {
      ...updateData,
      updatedAt: new Date().toISOString()
    });

    return { success: true };
  } catch (error) {
    console.error("Error updating doctor details:", error);
    return { success: false, error: error.message };
  }
};

// Delete doctor (Firestore only - use API route for full deletion including Auth)
export const deleteDoctor = async (doctorId, isVip = false) => {
  try {
    const collectionName = isVip ? "vipDoctors" : "doctors";
    const doctorRef = doc(db, collectionName, doctorId);
    
    await deleteDoc(doctorRef);

    return { success: true };
  } catch (error) {
    console.error("Error deleting doctor:", error);
    return { success: false, error: error.message };
  }
};

// VIP Doctor operations
export const getAllVipDoctors = async (includeInactive = false) => {
  try {
    const vipDoctorsRef = collection(db, "vipDoctors");
    const querySnapshot = await getDocs(vipDoctorsRef);

    const vipDoctors = [];
    querySnapshot.forEach((doc) => {
      const data = doc.data();
      vipDoctors.push({
        id: doc.id,
        ...data,
        // Ensure VIP-specific fields are set
        isVip: true,
        doctorStatus: "VIP",
        // Set default consultation fee if not set
        consultationFee: data.consultationFee || 300,
      });
    });

    // Filter based on includeInactive parameter
    const filteredVipDoctors = includeInactive 
      ? vipDoctors 
      : vipDoctors.filter(doctor => doctor.isActive !== false);

    return { success: true, vipDoctors: filteredVipDoctors };
  } catch (error) {
    console.error("Error fetching VIP doctors:", error);
    return { success: false, error: error.message, vipDoctors: [] };
  }
};

// Get all VIP doctors for admin (including inactive)
export const getAllVipDoctorsForAdmin = async () => {
  try {
    const vipDoctorsRef = collection(db, "vipDoctors");
    const querySnapshot = await getDocs(vipDoctorsRef);

    const vipDoctors = [];
    querySnapshot.forEach((doc) => {
      const data = doc.data();
      vipDoctors.push({
        id: doc.id,
        ...data,
        isVip: true,
        doctorStatus: "VIP",
        consultationFee: data.consultationFee || 300,
      });
    });

    return { success: true, vipDoctors };
  } catch (error) {
    console.error("Error fetching VIP doctors for admin:", error);
    return { success: false, error: error.message, vipDoctors: [] };
  }
};

export const getVipDoctorById = async (doctorId) => {
  try {
    const vipDoctorRef = doc(db, "vipDoctors", doctorId);
    const vipDoctorSnap = await getDoc(vipDoctorRef);

    if (vipDoctorSnap.exists()) {
      return {
        success: true,
        doctor: {
          id: vipDoctorSnap.id,
          ...vipDoctorSnap.data(),
          isVip: true,
          doctorStatus: "VIP"
        }
      };
    } else {
      return { success: false, error: "VIP Doctor not found" };
    }
  } catch (error) {
    console.error("Error fetching VIP doctor:", error);
    return { success: false, error: error.message };
  }
};

export const getDoctorById = async (doctorId) => {
  try {
    const doctorRef = doc(db, "doctors", doctorId);
    const doctorSnap = await getDoc(doctorRef);

    if (doctorSnap.exists()) {
      return {
        success: true,
        doctor: { id: doctorSnap.id, ...doctorSnap.data() }
      };
    } else {
      return { success: false, error: "Doctor not found" };
    }
  } catch (error) {
    console.error("Error fetching doctor:", error);
    return { success: false, error: error.message };
  }
};

export const updateDoctorProfile = async (doctorId, updateData) => {
  try {
    const doctorRef = doc(db, "doctors", doctorId);
    await updateDoc(doctorRef, {
      ...updateData,
      updatedAt: new Date().toISOString()
    });

    return { success: true };
  } catch (error) {
    console.error("Error updating doctor profile:", error);
    return { success: false, error: error.message };
  }
};

// Register a new doctor (for admin dashboard)
export const registerDoctor = async (doctorData) => {
  try {
    const doctorId = generateDoctorId();

    const doctorDocData = {
      id: doctorId,
      ...doctorData,
      isActive: true,
      isVerified: false,
      registeredAt: new Date().toISOString(),
      appointments: [],
      patients: [],
      earnings: 0,
    };

    await setDoc(doc(db, "doctors", doctorId), doctorDocData);

    return {
      success: true,
      doctorId,
      doctor: doctorDocData
    };
  } catch (error) {
    console.error("Error registering doctor:", error);
    return {
      success: false,
      error: error.message
    };
  }
};

// Register a VIP doctor (for admin dashboard)
export const registerVipDoctor = async (vipDoctorData) => {
  try {
    // Create user with email and password first
    const userCredential = await createUserWithEmailAndPassword(
      auth,
      vipDoctorData.email,
      vipDoctorData.password,
    );

    const user = userCredential.user;
    const vipDoctorId = user.uid;

    const vipDoctorDocData = {
      uid: vipDoctorId,
      id: vipDoctorId,
      firstName: vipDoctorData.firstName.trim(),
      lastName: vipDoctorData.lastName.trim(),
      email: vipDoctorData.email.toLowerCase().trim(),
      username: vipDoctorData.username.trim(),
      age: parseInt(vipDoctorData.age),
      gender: vipDoctorData.gender,
      phoneNumber: vipDoctorData.phoneNumber.trim(),
      countryCode: vipDoctorData.countryCode,
      doctorType: vipDoctorData.doctorType,
      specialization: vipDoctorData.specialization,
      licenseNumber: vipDoctorData.licenseNumber.trim(),
      healthcareProviderId: vipDoctorData.healthcareProviderId.trim(),
      userType: "doctor",
      isVip: true,
      doctorStatus: "VIP",
      isActive: true,
      isVerified: true, // VIP doctors are pre-verified
      applicationStatus: "approved",
      emailVerified: true,
      createdAt: new Date().toISOString(),
      registeredAt: new Date().toISOString(),
      profileImage: "",
      // Default values that can be set later in settings
      experience: "",
      hospitalAffiliation: "",
      consultationFee: 0,
      bio: "",
      qualifications: [],
      availability: {},
      appointments: [],
      patients: [],
      earnings: 0,
    };

    // Add medical condition if specialization is "other"
    if (vipDoctorData.medicalCondition) {
      vipDoctorData.medicalCondition = vipDoctorData.medicalCondition.trim();
    }

    // Store only in vipDoctors collection
    await setDoc(doc(db, "vipDoctors", vipDoctorId), vipDoctorDocData);

    return {
      success: true,
      vipDoctorId,
      doctor: vipDoctorDocData,
      firebaseUser: user
    };
  } catch (error) {
    console.error("Error registering VIP doctor:", error);
    return {
      success: false,
      error: error.message
    };
  }
};

// Appointment operations
export const createAppointment = async (appointmentData) => {
  try {
    const appointmentsRef = collection(db, "appointments");
    const docRef = await addDoc(appointmentsRef, {
      ...appointmentData,
      createdAt: new Date().toISOString(),
      status: "pending"
    });

    return { success: true, id: docRef.id };
  } catch (error) {
    console.error("Error creating appointment:", error);
    return { success: false, error: error.message };
  }
};

export const getAppointmentsByDoctor = async (doctorId) => {
  try {
    const appointmentsRef = collection(db, "appointments");
    const q = query(
      appointmentsRef,
      where("doctorId", "==", doctorId),
      orderBy("createdAt", "desc")
    );
    const querySnapshot = await getDocs(q);

    const appointments = [];
    querySnapshot.forEach((doc) => {
      appointments.push({
        id: doc.id,
        ...doc.data()
      });
    });

    return { success: true, appointments };
  } catch (error) {
    console.error("Error fetching appointments:", error);
    return { success: false, error: error.message };
  }
};

export const getAppointmentsByPatient = async (patientEmail, patientUserId = null) => {
  try {
    const appointmentsRef = collection(db, "appointments");
    const normalizedEmail = String(patientEmail || "").trim().toLowerCase();
    const normalizedUserId = String(patientUserId || "").trim();

    const appointmentMap = new Map();

    const addSnapshotToMap = (snapshot) => {
      snapshot.forEach((docSnap) => {
        appointmentMap.set(docSnap.id, {
          id: docSnap.id,
          ...docSnap.data(),
        });
      });
    };

    // Primary match by email (most common path)
    if (normalizedEmail) {
      const emailQuery = query(
        appointmentsRef,
        where("patientEmail", "==", normalizedEmail)
      );
      const emailSnapshot = await getDocs(emailQuery);
      addSnapshotToMap(emailSnapshot);
    }

    // Fallback for flows where email may be missing/mismatched but patient user id exists
    if (normalizedUserId) {
      const userIdQuery = query(
        appointmentsRef,
        where("patientUserId", "==", normalizedUserId)
      );
      const userIdSnapshot = await getDocs(userIdQuery);
      addSnapshotToMap(userIdSnapshot);
    }

    const appointments = Array.from(appointmentMap.values());

    // Sort in JavaScript instead of Firestore for now
    appointments.sort(
      (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
    );

    return { success: true, appointments };
  } catch (error) {
    console.error("Error fetching patient appointments:", error);
    return { success: false, error: error.message };
  }
};

// Update appointment status
export const updateAppointmentStatus = async (appointmentId, newStatus) => {
  try {
    const appointmentRef = doc(db, 'appointments', appointmentId);
    await updateDoc(appointmentRef, {
      status: newStatus,
      updatedAt: new Date().toISOString()
    });

    return {
      success: true,
      message: 'Appointment status updated successfully'
    };
  } catch (error) {
    console.error('Error updating appointment status:', error);
    return {
      success: false,
      error: error.message
    };
  }
};

// Clean up VIP doctors from doctors collection
export const cleanupVipDoctorsFromDoctorsCollection = async () => {
  try {
    // Get all VIP doctors
    const vipDoctorsRef = collection(db, "vipDoctors");
    const vipSnapshot = await getDocs(vipDoctorsRef);

    const vipDoctorIds = [];
    vipSnapshot.forEach((doc) => {
      vipDoctorIds.push(doc.id);
    });

    // Remove VIP doctors from doctors collection
    const batch = writeBatch(db);
    let deleteCount = 0;

    for (const vipId of vipDoctorIds) {
      const doctorRef = doc(db, "doctors", vipId);
      const doctorSnap = await getDoc(doctorRef);

      if (doctorSnap.exists()) {
        batch.delete(doctorRef);
        deleteCount++;
      }
    }

    if (deleteCount > 0) {
      await batch.commit();
      return { success: true, deletedCount: deleteCount };
    } else {
      return { success: true, deletedCount: 0 };
    }

  } catch (error) {
    console.error("Error cleaning up VIP doctors:", error);
    return { success: false, error: error.message };
  }
};

// Helper functions for status styling (assuming these are defined elsewhere or globally)
const getStatusColor = (status) => {
  switch (status) {
    case 'confirmed':
      return '#28a745';
    case 'pending':
      return '#ffc107';
    case 'cancelled':
      return '#dc3545';
    default:
      return '#6c757d';
  }
};