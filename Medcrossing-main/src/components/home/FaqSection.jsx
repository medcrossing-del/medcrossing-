'use client';

const FaqSection = ({ expandedService, onToggleService }) => {
  const items = [
    {
      id: 3,
      question: "How do I book a virtual doctor consultation?",
      answer:
        "Create a free Medcrossing account, tell us what kind of care you need, and our smart matcher will surface verified specialists that fit your schedule, budget, and preferences. Pick a time, add any notes for your doctor, and your appointment confirmation lands instantly in your inbox and dashboard.",
    },
    {
      id: 4,
      question: "Are the online doctors qualified?",
      answer:
        "Every clinician on Medcrossing is board-certified, licensed in your state, and background-checked by our credentialing team. We review malpractice history, telehealth training, and patient satisfaction scores before approving any profile—only about 18% of applicants make the cut.",
    },
    {
      id: 5,
      question: "Can I get a prescription online?",
      answer:
        "Yes. When clinically appropriate, your provider can send secure e-prescriptions directly to your preferred local or mail-order pharmacy within minutes of your visit. Controlled substances and certain specialty medications may require an in-person exam to stay compliant with federal and state regulations.",
    },
    {
      id: 6,
      question: "Is my medical information secure?",
      answer:
        "Absolutely. Medcrossing is built on HIPAA-ready infrastructure with end-to-end encryption, role-based access, and continuous monitoring. Your records stay on secure servers located in the U.S., and we never share or sell health data—only you and your care team can view your information.",
    },
  ];

  return (
    <section className="faq-section">
      <div className="container">
        <div className="row">
          <div className="col-12 text-center">
            <h2 className="faq-heading">Frequently Asked Questions</h2>
            <div className="faq-description">
              Quick answers to the questions patients ask us most. If you need
              anything else, our care concierge is available 24/7 to guide you
              through the next step.
            </div>
          </div>
        </div>

        <div className="row">
          <div className="col-12">
            <div className="faq-list">
              {items.map((item) => {
                const isExpanded = expandedService === item.id;
                return (
                  <div className="faq-item" key={item.id}>
                    <div
                      className="faq-header"
                      onClick={() => onToggleService(item.id)}
                    >
                      <h3 className="faq-question">{item.question}</h3>
                      <div className={`faq-arrow ${isExpanded ? "expanded" : ""}`}>
                        ❯
                      </div>
                    </div>
                    <div className={`faq-content ${isExpanded ? "expanded" : ""}`}>
                      <div className="faq-answer">{item.answer}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default FaqSection;
