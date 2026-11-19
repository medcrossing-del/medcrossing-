"use client";
import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { pharmacyProducts } from "../../data/pharmacyproducts";

const SPECIALTIES = [
  { value: "", label: "Any specialty" },
  { value: "general-physician", label: "General Physician" },
  { value: "child-specialist", label: "Paediatrician" },
  { value: "gynecologist", label: "Gynecologist" },
  { value: "cardiologist", label: "Cardiologist" },
  { value: "dermatologist", label: "Dermatologist" },
  { value: "psychiatrist", label: "Psychiatrist" },
];

const Stars = ({ rating }) => (
  <span style={{ color: "#F5A623", fontSize: "13px", letterSpacing: "1px" }}>
    {"\u2605".repeat(rating)}
    <span style={{ color: "#E0E0E0" }}>{"\u2605".repeat(5 - rating)}</span>
  </span>
);

const QuickAccessSection = ({ embedded = false, greeting }) => {
  const router = useRouter();
  const [specialty, setSpecialty] = useState("");
  const [keyword, setKeyword] = useState("");

  const handleDoctorSearch = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    params.set("section", "categories");
    if (specialty) params.set("type", specialty);
    if (keyword.trim()) params.set("keyword", keyword.trim());
    router.push(`/patient-dashboard?${params.toString()}`);
  };

  const previewProducts = pharmacyProducts.slice(0, 4);

  const Wrapper = ({ children }) =>
    embedded ? (
      <div>{children}</div>
    ) : (
      <section style={{ padding: "56px 0", backgroundColor: "#FBF7F7" }}>
        <div className="container">{children}</div>
      </section>
    );

  return (
    <Wrapper>
      {embedded && greeting && (
        <div style={{ marginBottom: "20px" }}>
          <h2
            style={{
              fontFamily: "Gilroy-Bold, sans-serif",
              fontSize: "clamp(20px, 2.4vw, 26px)",
              color: "#232323",
              margin: 0,
            }}
          >
            {greeting}
          </h2>
        </div>
      )}
      <div className="row g-4 align-items-stretch">
        {/* Find a Doctor */}
        <div className="col-lg-5">
          <div
            style={{
              backgroundColor: "#8C181B",
              borderRadius: "16px",
                padding: "36px 32px",
                height: "100%",
                display: "flex",
                flexDirection: "column",
                justifyContent: "center",
                color: "#fff",
              }}
            >
              <p
                style={{
                  fontFamily: "Gilroy-SemiBold, sans-serif",
                  fontSize: "13px",
                  letterSpacing: "0.3px",
                  color: "#F0C9CA",
                  marginBottom: "6px",
                }}
              >
                No account needed to look
              </p>
              <h2
                style={{
                  fontFamily: "Gilroy-Bold, sans-serif",
                  fontSize: "clamp(22px, 2.6vw, 28px)",
                  marginBottom: "18px",
                  lineHeight: 1.25,
                }}
              >
                Find a doctor for what's going on
              </h2>

              <form onSubmit={handleDoctorSearch}>
                <select
                  value={specialty}
                  onChange={(e) => setSpecialty(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "12px 14px",
                    borderRadius: "10px",
                    border: "none",
                    marginBottom: "10px",
                    fontFamily: "Gilroy-Regular, sans-serif",
                    fontSize: "14px",
                    color: "#232323",
                  }}
                >
                  {SPECIALTIES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  placeholder="Symptom, condition, or doctor's name"
                  style={{
                    width: "100%",
                    padding: "12px 14px",
                    borderRadius: "10px",
                    border: "none",
                    marginBottom: "14px",
                    fontFamily: "Gilroy-Regular, sans-serif",
                    fontSize: "14px",
                    color: "#232323",
                  }}
                />
                <button
                  type="submit"
                  style={{
                    width: "100%",
                    padding: "13px",
                    borderRadius: "10px",
                    border: "none",
                    backgroundColor: "#fff",
                    color: "#8C181B",
                    fontFamily: "Gilroy-SemiBold, sans-serif",
                    fontSize: "15px",
                    cursor: "pointer",
                  }}
                >
                  Search doctors
                </button>
              </form>
            </div>
          </div>

          {/* Shop the Pharmacy */}
          <div className="col-lg-7">
            <div
              style={{
                backgroundColor: "#fff",
                borderRadius: "16px",
                padding: "28px",
                height: "100%",
                border: "1px solid #EFE4E4",
              }}
            >
              <div className="d-flex justify-content-between align-items-baseline mb-3">
                <h2
                  style={{
                    fontFamily: "Gilroy-Bold, sans-serif",
                    fontSize: "clamp(20px, 2.4vw, 24px)",
                    color: "#232323",
                    margin: 0,
                  }}
                >
                  Shop the pharmacy
                </h2>
                <Link
                  href="/products"
                  style={{
                    fontFamily: "Gilroy-SemiBold, sans-serif",
                    fontSize: "13.5px",
                    color: "#8C181B",
                    textDecoration: "none",
                    whiteSpace: "nowrap",
                  }}
                >
                  View all &rsaquo;
                </Link>
              </div>

              <div className="row g-3">
                {previewProducts.map((product) => (
                  <div key={product.id} className="col-6 col-md-3">
                    <Link
                      href={`/product/${product.id}`}
                      style={{ textDecoration: "none", color: "inherit" }}
                    >
                      <div
                        style={{
                          border: "1px solid #F0EAEA",
                          borderRadius: "12px",
                          padding: "12px",
                          height: "100%",
                          display: "flex",
                          flexDirection: "column",
                        }}
                      >
                        <div
                          style={{
                            backgroundColor: "#F8F5F5",
                            borderRadius: "8px",
                            height: "88px",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            marginBottom: "10px",
                            position: "relative",
                          }}
                        >
                          <Image
                            src={product.image}
                            alt={product.name}
                            width={64}
                            height={64}
                            style={{ objectFit: "contain", maxHeight: "100%" }}
                          />
                          {product.discount && (
                            <span
                              style={{
                                position: "absolute",
                                top: "6px",
                                right: "6px",
                                backgroundColor: "#8C181B",
                                color: "#fff",
                                fontSize: "10px",
                                fontFamily: "Gilroy-SemiBold, sans-serif",
                                padding: "2px 6px",
                                borderRadius: "6px",
                              }}
                            >
                              -{product.discount}
                            </span>
                          )}
                        </div>
                        <p
                          style={{
                            fontFamily: "Gilroy-SemiBold, sans-serif",
                            fontSize: "12.5px",
                            color: "#232323",
                            margin: "0 0 4px",
                            lineHeight: 1.3,
                            minHeight: "32px",
                          }}
                        >
                          {product.name}
                        </p>
                        <Stars rating={product.rating} />
                        <div style={{ marginTop: "6px", display: "flex", alignItems: "baseline", gap: "6px" }}>
                          <span
                            style={{
                              fontFamily: "Gilroy-Bold, sans-serif",
                              fontSize: "14px",
                              color: "#8C181B",
                            }}
                          >
                            {product.price}
                          </span>
                          {product.originalPrice && (
                            <span
                              style={{
                                fontFamily: "Gilroy-Regular, sans-serif",
                                fontSize: "11.5px",
                                color: "#adb5bd",
                                textDecoration: "line-through",
                              }}
                            >
                              {product.originalPrice}
                            </span>
                          )}
                        </div>
                      </div>
                    </Link>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
    </Wrapper>
  );
};

export default QuickAccessSection;