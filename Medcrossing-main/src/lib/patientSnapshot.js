import { collection, doc, getDoc, getDocs, limit, query, where } from "firebase/firestore";
import { db } from "./firebase";

let usersLooseCache = null;
let usersLooseCacheAt = 0;
const USERS_CACHE_TTL_MS = 30 * 1000;

function cleanString(value) {
  if (value === null || value === undefined) {
    return "";
  }

  const asString = String(value).trim();
  return asString;
}

function cleanOptional(value) {
  const cleaned = cleanString(value);
  return cleaned || null;
}

function cleanNumber(value) {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function normalizeMedicalHistory(value) {
  if (Array.isArray(value)) {
    return value.filter((item) => item !== null && item !== undefined && String(item).trim() !== "");
  }

  if (typeof value === "string" && value.trim()) {
    return [value.trim()];
  }

  return [];
}

async function getUserByEmail(email) {
  if (!email) {
    return null;
  }

  const emailCandidates = Array.from(
    new Set([cleanString(email), cleanString(email).toLowerCase()].filter(Boolean)),
  );

  const usersRef = collection(db, "users");
  for (const candidateEmail of emailCandidates) {
    const byEmail = query(usersRef, where("email", "==", candidateEmail), limit(1));
    const byEmailSnapshot = await getDocs(byEmail);

    if (!byEmailSnapshot.empty) {
      const userDoc = byEmailSnapshot.docs[0];
      return { id: userDoc.id, ...userDoc.data() };
    }

    const byEmailAddress = query(usersRef, where("emailAddress", "==", candidateEmail), limit(1));
    const byEmailAddressSnapshot = await getDocs(byEmailAddress);

    if (!byEmailAddressSnapshot.empty) {
      const userDoc = byEmailAddressSnapshot.docs[0];
      return { id: userDoc.id, ...userDoc.data() };
    }
  }

  return null;
}

async function getUserById(userId) {
  if (!userId) {
    return null;
  }

  const userRef = doc(db, "users", userId);
  const userSnapshot = await getDoc(userRef);

  if (userSnapshot.exists()) {
    return { id: userSnapshot.id, ...userSnapshot.data() };
  }

  // Some records store Firebase auth uid in a field, while doc id is auto-generated.
  const usersRef = collection(db, "users");
  const byUid = query(usersRef, where("uid", "==", userId), limit(1));
  const byUidSnapshot = await getDocs(byUid);

  if (!byUidSnapshot.empty) {
    const userDoc = byUidSnapshot.docs[0];
    return { id: userDoc.id, ...userDoc.data() };
  }

  return null;
}

function toTitleCase(value) {
  return cleanString(value)
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function nameVariants(value) {
  const cleaned = cleanString(value);
  const title = toTitleCase(cleaned);

  return Array.from(
    new Set([
      cleaned,
      cleaned.toLowerCase(),
      cleaned.toUpperCase(),
      title,
    ].filter(Boolean)),
  );
}

function isPlaceholderNameToken(value) {
  const token = cleanString(value).toLowerCase();
  return !token || token === "user" || token === "name" || token === "patient";
}

function isLikelyPatientProfile(profile) {
  if (!profile) {
    return false;
  }

  const userType = cleanString(profile.userType).toLowerCase();
  if (userType === "patient") {
    return true;
  }

  const hasAnyPatientField =
    cleanString(profile.phoneNumber || profile.phone || profile.mobileNumber || profile.contactNumber) ||
    cleanString(profile.address || profile.location || profile.city) ||
    cleanString(profile.gender) ||
    cleanNumber(profile.age) !== null ||
    normalizeMedicalHistory(profile.medicalHistory).length > 0;

  return Boolean(hasAnyPatientField);
}

function normalizePhone(value) {
  return cleanString(value).replace(/[^\d+]/g, "");
}

function isLikelyPlaceholderPhone(value) {
  const digitsOnly = cleanString(value).replace(/\D/g, "");
  if (!digitsOnly) {
    return false;
  }

  return digitsOnly === "1234567890";
}

function normalizePhoneToE164(value, countryCode = "+92") {
  const raw = cleanString(value);
  if (!raw || isLikelyPlaceholderPhone(raw)) {
    return null;
  }

  const normalizedCountryCodeRaw = cleanString(countryCode).replace(/[^\d+]/g, "") || "+92";
  const normalizedCountryCode = normalizedCountryCodeRaw.startsWith("+")
    ? normalizedCountryCodeRaw
    : `+${normalizedCountryCodeRaw.replace(/\+/g, "")}`;
  const countryDigits = normalizedCountryCode.replace(/\D/g, "");

  if (raw.startsWith("+")) {
    const e164 = `+${raw.slice(1).replace(/\D/g, "")}`;
    const digitLength = e164.replace(/\D/g, "").length;
    return digitLength >= 10 && digitLength <= 15 ? e164 : null;
  }

  if (raw.startsWith("00")) {
    const e164 = `+${raw.slice(2).replace(/\D/g, "")}`;
    const digitLength = e164.replace(/\D/g, "").length;
    return digitLength >= 10 && digitLength <= 15 ? e164 : null;
  }

  const digitsOnly = raw.replace(/\D/g, "");
  if (!digitsOnly) {
    return null;
  }

  if (countryDigits === "92") {
    if (digitsOnly.startsWith("92") && digitsOnly.length >= 11 && digitsOnly.length <= 12) {
      return `+${digitsOnly}`;
    }

    if (digitsOnly.startsWith("0") && digitsOnly.length === 11) {
      return `+92${digitsOnly.slice(1)}`;
    }

    if (digitsOnly.length === 10) {
      return `+92${digitsOnly}`;
    }
  }

  const fallbackE164 = `${normalizedCountryCode}${digitsOnly}`;
  const fallbackLength = fallbackE164.replace(/\D/g, "").length;
  return fallbackLength >= 10 && fallbackLength <= 15 ? fallbackE164 : null;
}

async function getUserByUsername(username) {
  const candidates = Array.from(
    new Set([cleanString(username), cleanString(username).toLowerCase()].filter(Boolean)),
  );

  if (!candidates.length) {
    return null;
  }

  const usersRef = collection(db, "users");
  for (const candidate of candidates) {
    const byUsername = query(usersRef, where("username", "==", candidate), limit(1));
    const byUsernameSnapshot = await getDocs(byUsername);
    if (!byUsernameSnapshot.empty) {
      const userDoc = byUsernameSnapshot.docs[0];
      return { id: userDoc.id, ...userDoc.data() };
    }
  }

  return null;
}

async function getUserByPhone(phone) {
  const normalized = normalizePhone(phone);
  const digitsOnly = normalized.replace(/\D/g, "");
  const candidates = Array.from(
    new Set([
      normalized,
      digitsOnly,
      digitsOnly ? `+${digitsOnly}` : "",
    ].filter(Boolean)),
  );

  if (!candidates.length) {
    return null;
  }

  const usersRef = collection(db, "users");
  for (const candidate of candidates) {
    const byPhone = query(usersRef, where("phoneNumber", "==", candidate), limit(1));
    const byPhoneSnapshot = await getDocs(byPhone);

    if (!byPhoneSnapshot.empty) {
      const userDoc = byPhoneSnapshot.docs[0];
      return { id: userDoc.id, ...userDoc.data() };
    }
  }

  return null;
}

async function getUserByName(firstName, lastName) {
  const firstCandidates = nameVariants(firstName);
  const lastCandidates = nameVariants(lastName).filter((namePart) => !isPlaceholderNameToken(namePart));

  if (!firstCandidates.length) {
    return null;
  }

  const usersRef = collection(db, "users");

  for (const first of firstCandidates) {
    const byFirstName = query(usersRef, where("firstName", "==", first), limit(8));
    const byFirstNameSnapshot = await getDocs(byFirstName);

    if (!byFirstNameSnapshot.empty) {
      const matchedDoc = byFirstNameSnapshot.docs.find((candidateDoc) => {
        const candidate = candidateDoc.data();
        const candidateLast = cleanString(candidate.lastName);

        if (!lastCandidates.length) {
          return true;
        }

        return lastCandidates.some((last) => cleanString(last) === candidateLast);
      });

      if (matchedDoc) {
        return { id: matchedDoc.id, ...matchedDoc.data() };
      }
    }
  }

  return null;
}

async function getUsersForLooseScan() {
  const now = Date.now();
  if (usersLooseCache && now - usersLooseCacheAt < USERS_CACHE_TTL_MS) {
    return usersLooseCache;
  }

  const usersRef = collection(db, "users");
  const allUsersSnapshot = await getDocs(usersRef);
  usersLooseCache = allUsersSnapshot.docs.map((userDoc) => ({ id: userDoc.id, ...userDoc.data() }));
  usersLooseCacheAt = now;
  return usersLooseCache;
}

function scoreLooseUserMatch(candidate, signals) {
  let score = 0;

  const candidateEmail = cleanString(candidate.email || candidate.emailAddress).toLowerCase();
  const candidateUsername = cleanString(candidate.username).toLowerCase();
  const candidatePhone = normalizePhone(candidate.phoneNumber || candidate.phone || candidate.mobileNumber || candidate.contactNumber).replace(/\D/g, "");
  const candidateFirst = cleanString(candidate.firstName).toLowerCase();
  const candidateLast = cleanString(candidate.lastName).toLowerCase();

  if (signals.email && candidateEmail && signals.email === candidateEmail) {
    score += 20;
  }

  if (signals.username && candidateUsername && signals.username === candidateUsername) {
    score += 10;
  }

  if (signals.phoneDigits && candidatePhone && signals.phoneDigits === candidatePhone) {
    score += 12;
  }

  if (signals.firstName && candidateFirst && signals.firstName === candidateFirst) {
    score += 4;
  }

  if (signals.lastName && candidateLast && signals.lastName === candidateLast) {
    score += 4;
  }

  if (signals.firstName && signals.lastName && signals.firstName === candidateFirst && signals.lastName === candidateLast) {
    score += 6;
  }

  if (cleanString(candidate.userType).toLowerCase() === "patient") {
    score += 5;
  }

  return score;
}

async function getUserByLooseSignals(signals) {
  const users = await getUsersForLooseScan();

  let bestCandidate = null;
  let bestScore = 0;

  for (const user of users) {
    const score = scoreLooseUserMatch(user, signals);
    if (score > bestScore) {
      bestScore = score;
      bestCandidate = user;
    }
  }

  // Require at least one strong signal (email/phone/username) or full name + patient type.
  if (bestCandidate && bestScore >= 12) {
    return bestCandidate;
  }

  return null;
}

export async function resolvePatientSnapshot(options = {}) {
  const appointmentData = options.appointmentData || {};
  const fallbackEmail = cleanString(options.fallbackEmail);
  const fallbackFirstName = cleanString(options.fallbackFirstName);
  const fallbackLastName = cleanString(options.fallbackLastName);
  const fallbackCountryCode = cleanString(options.fallbackCountryCode || "+92") || "+92";
  const fallbackPhone = normalizePhoneToE164(options.fallbackPhone, fallbackCountryCode);

  const inputPatientId = cleanString(
    appointmentData.patientUserId ||
      appointmentData.uid ||
      appointmentData.userId ||
      appointmentData.patientId,
  );

  const inputEmailRaw = cleanString(
    appointmentData.patientEmail || appointmentData.email || fallbackEmail,
  );
  const inputEmail = inputEmailRaw.toLowerCase();
  const inputPhone = cleanString(
    appointmentData.patientPhone || appointmentData.phoneNumber || appointmentData.phone || fallbackPhone,
  );
  const resolvedCountryCode = cleanString(
    appointmentData.patientCountryCode || appointmentData.countryCode || fallbackCountryCode,
  ) || "+92";
  const emailLocalPart = inputEmailRaw.includes("@") ? inputEmailRaw.split("@")[0] : "";
  const inputUsername = cleanString(
    appointmentData.patientUsername || appointmentData.username || emailLocalPart,
  );
  const inputName = cleanString(appointmentData.patientName || `${fallbackFirstName} ${fallbackLastName}`);
  const [inputFirstName, ...inputNameRest] = inputName.split(/\s+/).filter(Boolean);
  const inputLastName = inputNameRest.join(" ");
  const looseSignals = {
    email: inputEmail,
    username: cleanString(inputUsername).toLowerCase(),
    phoneDigits: normalizePhone(inputPhone).replace(/\D/g, ""),
    firstName: cleanString(inputFirstName).toLowerCase(),
    lastName: cleanString(inputLastName || fallbackLastName).toLowerCase(),
  };

  let userProfile = null;
  let weakFallbackProfile = null;

  const captureCandidateProfile = (candidateProfile) => {
    if (!candidateProfile) {
      return;
    }

    if (isLikelyPatientProfile(candidateProfile)) {
      userProfile = candidateProfile;
      return;
    }

    if (!weakFallbackProfile) {
      weakFallbackProfile = candidateProfile;
    }
  };

  // Prefer id-based fetch first when we have a canonical user id.
  if (inputPatientId && !inputPatientId.includes("@") && !inputPatientId.startsWith("patient_")) {
    try {
      const profileById = await getUserById(inputPatientId);
      captureCandidateProfile(profileById);
    } catch (error) {
      console.error("Error fetching patient profile by id:", error);
    }
  }

  if (!userProfile && inputEmail) {
    try {
      const profileByEmail = await getUserByEmail(inputEmail);
      captureCandidateProfile(profileByEmail);
    } catch (error) {
      console.error("Error fetching patient profile by email:", error);
    }
  }

  if (!userProfile && inputUsername) {
    try {
      const profileByUsername = await getUserByUsername(inputUsername);
      captureCandidateProfile(profileByUsername);
    } catch (error) {
      console.error("Error fetching patient profile by username:", error);
    }
  }

  if (!userProfile && inputPhone) {
    try {
      const profileByPhone = await getUserByPhone(inputPhone);
      captureCandidateProfile(profileByPhone);
    } catch (error) {
      console.error("Error fetching patient profile by phone:", error);
    }
  }

  if (!userProfile && inputFirstName) {
    try {
      const profileByName = await getUserByName(inputFirstName, inputLastName || fallbackLastName);
      captureCandidateProfile(profileByName);
    } catch (error) {
      console.error("Error fetching patient profile by name:", error);
    }
  }

  if (!userProfile) {
    try {
      const profileByLooseSignals = await getUserByLooseSignals(looseSignals);
      captureCandidateProfile(profileByLooseSignals);
    } catch (error) {
      console.error("Error fetching patient profile by loose signals:", error);
    }
  }

  if (!userProfile && weakFallbackProfile) {
    userProfile = weakFallbackProfile;
  }

  const firstName = cleanString(
    appointmentData.patientFirstName ||
      appointmentData.firstName ||
      userProfile?.firstName ||
      fallbackFirstName,
  );

  const lastName = cleanString(
    appointmentData.patientLastName ||
      appointmentData.lastName ||
      userProfile?.lastName ||
      fallbackLastName,
  );

  const patientName = cleanString(
    appointmentData.patientName ||
      `${firstName} ${lastName}`.trim() ||
      userProfile?.firstName ||
      "Patient",
  );

  const patientUserId = cleanOptional(userProfile?.uid || userProfile?.id || inputPatientId);
  const patientId = cleanString(patientUserId || inputEmail || inputPatientId || `patient_${Date.now()}`);

  const patientEmail = cleanString(inputEmail || userProfile?.email).toLowerCase();
  const normalizedPatientPhone = normalizePhoneToE164(
    appointmentData.patientPhone ||
      appointmentData.phoneNumber ||
      appointmentData.phone ||
      userProfile?.phoneNumber ||
      userProfile?.phone ||
      userProfile?.mobileNumber ||
      userProfile?.contactNumber ||
      fallbackPhone,
    resolvedCountryCode || userProfile?.countryCode || "+92",
  );

  return {
    patientId,
    patientUserId,
    patientName: patientName || "Patient",
    patientFirstName: firstName || "Patient",
    patientLastName: lastName || "User",
    patientEmail: patientEmail || "",
    patientPhone: normalizedPatientPhone,
    patientGender: cleanOptional(appointmentData.patientGender || appointmentData.gender || userProfile?.gender),
    patientAge: cleanNumber(appointmentData.patientAge || appointmentData.age || userProfile?.age),
    patientAddress: cleanOptional(
      appointmentData.patientAddress ||
        appointmentData.address ||
        appointmentData.patientLocation ||
        userProfile?.address ||
        userProfile?.location ||
        userProfile?.city,
    ),
    patientCountryCode: cleanOptional(
      appointmentData.patientCountryCode ||
        appointmentData.countryCode ||
        userProfile?.countryCode,
    ),
    patientUsername: cleanOptional(
      appointmentData.patientUsername || appointmentData.username || userProfile?.username,
    ),
    patientEmergencyContact: cleanOptional(
      appointmentData.patientEmergencyContact ||
        appointmentData.emergencyContact ||
        userProfile?.emergencyContact,
    ),
    patientMedicalHistory: normalizeMedicalHistory(
      appointmentData.patientMedicalHistory ||
        appointmentData.medicalHistory ||
        userProfile?.medicalHistory,
    ),
    // Backward-compatible aliases for existing dashboard reads.
    patientLocation: cleanOptional(
      appointmentData.patientLocation ||
        appointmentData.patientAddress ||
        appointmentData.address ||
        userProfile?.address,
    ),
    email: patientEmail || "",
    firstName: firstName || "Patient",
    lastName: lastName || "User",
    phoneNumber: normalizedPatientPhone,
    gender: cleanOptional(appointmentData.gender || appointmentData.patientGender || userProfile?.gender),
    age: cleanNumber(appointmentData.age || appointmentData.patientAge || userProfile?.age),
    address: cleanOptional(
      appointmentData.address ||
        appointmentData.patientAddress ||
        userProfile?.address ||
        userProfile?.location ||
        userProfile?.city,
    ),
    countryCode: cleanOptional(appointmentData.countryCode || appointmentData.patientCountryCode || userProfile?.countryCode),
  };
}
