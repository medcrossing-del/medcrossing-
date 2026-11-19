import jwt from "jsonwebtoken";

export const ADMIN_SESSION_COOKIE = "medcrossing_admin_session";

function getAdminSessionSecret() {
  const secret = process.env.ADMIN_SESSION_SECRET || process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("ADMIN_SESSION_SECRET or JWT_SECRET is not configured");
  }
  return secret;
}

export function createAdminSession(email) {
  return jwt.sign(
    { email, role: "admin", access: "admin" },
    getAdminSessionSecret(),
    { expiresIn: "8h", issuer: "medcrossing" },
  );
}

export function verifyAdminSession(token) {
  if (!token) return null;

  try {
    const payload = jwt.verify(token, getAdminSessionSecret(), {
      issuer: "medcrossing",
    });
    return payload?.role === "admin" && payload?.access === "admin"
      ? payload
      : null;
  } catch {
    return null;
  }
}
