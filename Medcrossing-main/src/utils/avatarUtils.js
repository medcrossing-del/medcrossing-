// Shared helpers for rendering a user's avatar consistently across the
// Patient Dashboard (mobile header, desktop dropdown) and Sidebar.

export const DEFAULT_AVATAR_IMAGE = "/images/profileavatar.svg";

/**
 * Turn a full name into 1-2 uppercase initials.
 *  - "Muhammad Usama"        -> "MU"
 *  - "Muhammad Usama Khan"   -> "MK" (first name + last name)
 *  - "Sara"                  -> "S"
 *  - "" / null / undefined   -> ""
 */
export function getInitials(name) {
  if (!name || typeof name !== "string") return "";

  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "";

  if (words.length === 1) {
    return words[0].charAt(0).toUpperCase();
  }

  const firstInitial = words[0].charAt(0);
  const lastInitial = words[words.length - 1].charAt(0);
  return `${firstInitial}${lastInitial}`.toUpperCase();
}

/**
 * Same "what name do we show" logic that was previously duplicated inline
 * in PatientDashboard and Sidebar. Centralized here so the avatar initials
 * and the printed name can never drift apart.
 */
export function resolveDisplayName(userData) {
  return userData
    ? `${userData.firstName || ""} ${userData.lastName || ""}`.trim() ||
        userData.displayName ||
        userData.email?.split("@")[0] ||
        "User"
    : "Guest";
}

/** True when the resolved image is just the generic placeholder graphic. */
export function isDefaultAvatarImage(src) {
  return !src || src === DEFAULT_AVATAR_IMAGE;
}