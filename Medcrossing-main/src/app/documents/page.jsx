import Link from "next/link";

export const metadata = {
  title: "Documents | MedCrossing",
  description: "Guides and helpful documents for MedCrossing patients and doctors.",
};

export default function DocumentsPage() {
  return (
    <main className="container">
      <h1>MedCrossing Documents</h1>
      <p>Find the guide that matches your MedCrossing account.</p>
      <ul>
        <li>
          <Link href="/documents/patients-guide">Patients Guide</Link>{" "}
          <a href="/documents/patients-guide.pdf" target="_blank" rel="noreferrer">
            (Open PDF)
          </a>
        </li>
        <li>
          <Link href="/documents/doctors-guide">Doctors Guide</Link>{" "}
          <a href="/documents/doctors-guide.pdf" target="_blank" rel="noreferrer">
            (Open PDF)
          </a>
        </li>
      </ul>
    </main>
  );
}
