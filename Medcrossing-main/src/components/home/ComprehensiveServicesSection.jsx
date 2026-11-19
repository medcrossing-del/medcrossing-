'use client';

import Image from "next/image";

const ComprehensiveServicesSection = ({ onAppointmentBooking, loading }) => {
  // Services list - commented out for now
  /*
  const services = [
    {
      icon: "🩺",
      title: "General Medicine",
      description: "Primary care consultations with licensed physicians"
    },
    {
      icon: "🧠",
      title: "Mental Health",
      description: "Psychology, psychiatry, and counseling services"
    },
    {
      icon: "❤️",
      title: "Cardiology",
      description: "Heart health consultations and monitoring"
    },
    {
      icon: "🦴",
      title: "Orthopedics",
      description: "Bone, joint, and muscle health specialists"
    },
    {
      icon: "👶",
      title: "Pediatrics",
      description: "Specialized care for children and adolescents"
    },
    {
      icon: "🌿",
      title: "Alternative Medicine",
      description: "Ayurveda, Homeopathy, and traditional healing"
    },
    {
      icon: "🍎",
      title: "Nutrition & Wellness",
      description: "Dietitian consultations and lifestyle coaching"
    },
    {
      icon: "👁️",
      title: "Dermatology",
      description: "Skin, hair, and nail health consultations"
    },
    {
      icon: "🦷",
      title: "Dental Care",
      description: "Oral health consultations and guidance"
    },
    {
      icon: "👩‍⚕️",
      title: "Women's Health",
      description: "Gynecology and reproductive health services"
    }
  ];
  */

  return (
    <section className="comprehensive-medical-section">
      <div className="container">
        <div className="row align-items-center g-4">
          <div className="col-lg-6 col-md-12 order-2 order-lg-1">
            <div className="comprehensive-content">
              <h2 className="comprehensive-heading">Comprehensive Medical Services</h2>
              <div className="comprehensive-paragraph">
                Our telemedicine platform connects you with a wide range of
                trusted providers — from licensed medical doctors and
                specialists to certified wellness experts like dietitians and
                psychotherapists, as well as practitioners of alternative
                medicine including Ayurveda, Homeopathy and Hakeemi care.
                Whether you seek clinical treatment, mental wellness, or
                natural healing, we bring personalized care to you at your
                home.
              </div>
              
              {/* Services Grid - commented out for now */}
              {/*
              <div className="services-grid">
                {services.map((service, index) => (
                  <div key={index} className="service-item">
                    <div className="service-icon">{service.icon}</div>
                    <div className="service-content">
                      <h4 className="service-title">{service.title}</h4>
                      <p className="service-description">{service.description}</p>
                    </div>
                  </div>
                ))}
              </div>
              */}

              <button
                className="book-appointment-btn"
                onClick={onAppointmentBooking}
                disabled={loading}
              >
                {loading ? "Loading..." : "Book an Appointment"}
              </button>
            </div>
          </div>
          <div className="col-lg-6 col-md-12 order-1 order-lg-2">
            <div className="comprehensive-image">
              <div>
                <Image
                  src="/images/medicalservicesicon4.svg"
                  alt="Comprehensive Medical Services"
                  width={516}
                  height={516}
                  loading="lazy"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Services Grid Styles - commented out for now */}
      {/*
      <style jsx>{`
        .services-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
          gap: 1.5rem;
          margin: 2rem 0;
        }

        .service-item {
          display: flex;
          align-items: flex-start;
          gap: 1rem;
          padding: 1.5rem;
          background: linear-gradient(145deg, #ffffff 0%, #f8f9fa 100%);
          border-radius: 12px;
          border: 1px solid rgba(140, 24, 27, 0.1);
          transition: all 0.3s ease;
          box-shadow: 0 2px 10px rgba(0, 0, 0, 0.05);
        }

        .service-item:hover {
          transform: translateY(-3px);
          box-shadow: 0 8px 25px rgba(140, 24, 27, 0.15);
          border-color: rgba(140, 24, 27, 0.2);
        }

        .service-icon {
          font-size: 2rem;
          width: 50px;
          height: 50px;
          display: flex;
          align-items: center;
          justify-content: center;
          background: linear-gradient(135deg, #8C181B 0%, #a01b1f 100%);
          border-radius: 10px;
          flex-shrink: 0;
          position: relative;
        }

        .service-icon::after {
          content: '';
          position: absolute;
          inset: 2px;
          background: white;
          border-radius: 8px;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .service-content {
          flex: 1;
        }

        .service-title {
          font-family: 'Gilroy-SemiBold', sans-serif;
          font-size: 1.1rem;
          color: #1a1a1a;
          margin-bottom: 0.5rem;
          line-height: 1.3;
        }

        .service-description {
          font-size: 0.9rem;
          color: #666;
          margin: 0;
          line-height: 1.5;
        }

        @media (max-width: 768px) {
          .services-grid {
            grid-template-columns: 1fr;
            gap: 1rem;
          }
          
          .service-item {
            padding: 1rem;
          }
          
          .service-icon {
            width: 40px;
            height: 40px;
            font-size: 1.5rem;
          }
          
          .service-title {
            font-size: 1rem;
          }
          
          .service-description {
            font-size: 0.85rem;
          }
        }
      `}</style>
      */}
    </section>
  );
};

export default ComprehensiveServicesSection;
