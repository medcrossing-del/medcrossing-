export const metadata = {
  title: "Doctors Guide | MedCrossing",
  description: "A guide to using MedCrossing as a doctor.",
};

export default function DoctorsGuidePage() {
  return (
    <main className="container">
      <article>
        <h1>Doctors Guide</h1>
        <p>Learn how to use MedCrossing to manage your practice and patient appointments.</p>
        <p>
          <a href="/documents/doctors-guide.pdf" target="_blank" rel="noreferrer">
            Open the Doctors Guide PDF
          </a>
        </p>

        <section>
          <h2>Getting started</h2>
          <ol>
            <li>Sign in to your doctor account.</li>
            <li>Complete your professional profile and availability.</li>
            <li>Review your dashboard for appointment and patient updates.</li>
          </ol>
        </section>

        <section>
          <h2>Managing appointments</h2>
          <p>
            Review appointment requests, manage your availability, and join
            scheduled consultations from the doctor dashboard.
          </p>
        </section>

        <section>
          <h2>Managing patient information</h2>
          <p>
            Use the patient and health-record tools available in your dashboard
            to document consultations and coordinate care responsibly.
          </p>
        </section>
      </article>
    </main>
  );
}
