import { redirect } from "next/navigation";

export const metadata = {
  title: "MedCrossing - Your Trusted Healthcare Platform",
  description:
    "Welcome to MedCrossing - Book online doctor appointments, medical consultations, and manage your health records with ease.",
};

function buildDoctorRedirect(type) {
  if (!type) return "/find-doctor";
  const params = new URLSearchParams({ type });
  return `/find-doctor?${params.toString()}`;
}

export default async function RootPage({ searchParams }) {
  // Await searchParams as required by Next.js 15
  const params = await searchParams;
  const doctorType = typeof params?.doctorType === "string" ? params.doctorType : undefined;

  if (doctorType) {
    redirect(buildDoctorRedirect(doctorType));
  }

  // Default landing: the Patient Dashboard shell. PatientDashboard itself
  // handles the guest-vs-authenticated check (requireAuth("patient")) and
  // falls back to guest mode when there is no active session — guests see
  // the hero-style search + pharmacy preview on the Dashboard section,
  // signed-in patients see their real dashboard overview.
  redirect("/home");
}