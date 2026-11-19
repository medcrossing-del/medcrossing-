export const metadata = {
  title: "Patients Guide | MedCrossing",
  description: "A guide to using MedCrossing as a patient.",
};

export default function PatientsGuidePage() {
  return (
    <main className="container">
      <article>
        <h1>Patients Guide</h1>
        <p>Learn how to use MedCrossing to find care and manage your appointments.</p>
        <p>
          <a href="/documents/patients-guide.pdf" target="_blank" rel="noreferrer">
            Open the Patients Guide PDF
          </a>
        </p>

        <section>
          <h2>Getting started</h2>
          <ol>
            <li>Create an account or sign in.</li>
            <li>Complete your profile and provide the requested health information.</li>
            <li>Use Find a Doctor to search for an available healthcare provider.</li>
          </ol>
        </section>

        <section>
          <h2>Booking an appointment</h2>
          <p>
            Select a doctor, choose an available time, and follow the booking
            instructions. Review the appointment details before confirming.
          </p>
        </section>

        <section>
          <h2>Managing your care</h2>
          <p>
            You can review upcoming appointments, access available medical
            records, and update your account from the patient dashboard.
          </p>
        </section>
      </article>
    </main>
  );
}
