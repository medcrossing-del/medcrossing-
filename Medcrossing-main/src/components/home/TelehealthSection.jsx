'use client';

import Image from "next/image";

const telehealthDevices = [
  {
    title: "Diabetes Apparatus",
    description:
      "Connected glucose meters, precision lancets, and auto-ship test strips designed to keep your readings accurate and your endocrinologist in the loop.",
    columnClass: "col-lg-4 col-md-6 col-12",
    image: {
      src: "/images/telehealthdeviceicon.svg",
      alt: "Diabetes Apparatus",
      width: 60,
      height: 60,
    },
  },
  {
    title: "Mobility Equipments",
    description:
      "Lightweight canes, smart braces, and portable supports that restore independence while matching your physician’s mobility recommendations.",
    columnClass: "col-lg-4 col-md-6 col-12",
    image: {
      src: "/images/telehealthdeviceicon1.svg",
      alt: "Mobility Equipments",
      width: 58,
      height: 60,
    },
  },
  {
    title: "Steamers, Nebulizers & Vaporizers",
    description:
      "Hospital-grade steamers and silent nebulizers with pediatric and adult masks—ideal for soothing airways and delivering medications at home.",
    columnClass: "col-lg-4 col-md-12 col-12",
    image: {
      src: "/images/telehealthdeviceicon2.svg",
      alt: "Steamers, Nebulizers & Vaporizers",
      width: 45,
      height: 60,
    },
  },
];

const TelehealthSection = ({ onPharmacyAccess, loading }) => {
  return (
    <section className="telehealth-devices-section">
      <div className="container">
        <div className="row">
          <div className="col-12 text-center">
            <h2 className="devices-heading">Our Pharmacy</h2>
            <div className="devices-description">
              Stock your home with clinician-approved wellness essentials.
              Every item in our digital pharmacy is vetted by Medcrossing
              specialists for safety, reliability, and seamless integration
              with your care plan.
            </div>
          </div>
        </div>

        <div className="row g-4">
          {telehealthDevices.map(({ title, description, columnClass, image }, index) => {
            const isAboveFold = index === 0;
            const imageProps = {
              ...image,
              sizes: `${image.width}px`,
              loading: isAboveFold ? "eager" : "lazy",
              decoding: "async",
              ...(isAboveFold ? { fetchPriority: "high" } : {}),
            };

            return (
              <div key={title} className={columnClass}>
                <div className="device-card">
                  <div className="device-icon">
                    <Image {...imageProps} />
                  </div>
                  <h3 className="device-title">{title}</h3>
                  <div className="device-description">{description}</div>
                  <button
                    type="button"
                    className="learn-more-link"
                    aria-label={`Learn more about ${title}`}
                  >
                    Learn more
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="row">
          <div className="col-12 text-center">
            <button
              className="gradiant"
              type="button"
              onClick={onPharmacyAccess}
              disabled={loading}
              aria-busy={loading}
            >
              <span aria-live="polite">{loading ? "Loading..." : "Visit Our Pharmacy"}</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};

export default TelehealthSection;
