"use client";
import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { pharmacyProducts } from "../../data/pharmacyproducts";

const ProductsPage = () => {
  const router = useRouter();

  // Products data
  const products = pharmacyProducts;

  const styles = {
    heading: {
      fontFamily: "Gilroy-Bold, sans-serif",
    },
    subheading: {
      fontFamily: "Gilroy-Medium, sans-serif",
    },
    bold: {
      fontFamily: "Gilroy-Bold, sans-serif",
    },
  };

  return (
    <div
      style={{
        backgroundColor: "#f5f5f5",
        minHeight: "100vh",
        paddingTop: "100px",
        paddingBottom: "50px",
      }}
    >
      <div className="container">
        {/* Header */}
        <div className="text-center mb-5">
          <h1
            style={{
              fontSize: "36px",
              fontWeight: "700",
              color: "#333",
              marginBottom: "10px",
              ...styles.heading,
            }}
          >
            Our Pharmacy
          </h1>
          <p
            style={{
              fontSize: "18px",
              color: "#666",
              marginBottom: "30px",
              ...styles.subheading,
            }}
          >
            Browse our collection of high-quality medical devices and healthcare products
          </p>
        </div>

        {/* Products Grid */}
        <div className="row">
          {products.map((product) => (
            <div key={product.id} className="col-lg-3 col-md-4 col-sm-6 mb-4">
              <div
                style={{
                  backgroundColor: "#ffffff",
                  borderRadius: "12px",
                  padding: "20px",
                  boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
                  cursor: "pointer",
                  transition: "all 0.3s ease",
                  height: "100%",
                  display: "flex",
                  flexDirection: "column",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = "translateY(-5px)";
                  e.currentTarget.style.boxShadow = "0 8px 25px rgba(0,0,0,0.15)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = "translateY(0)";
                  e.currentTarget.style.boxShadow = "0 2px 8px rgba(0,0,0,0.1)";
                }}
                onClick={() => router.push(`/product/${product.id}`)}
              >
                {/* Product Image */}
                <div
                  style={{
                    backgroundColor: "#f8f9fa",
                    borderRadius: "8px",
                    padding: "20px",
                    marginBottom: "15px",
                    height: "200px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Image
                    src={product.image}
                    alt={product.name}
                    width={150}
                    height={150}
                    style={{
                      maxWidth: "100%",
                      maxHeight: "100%",
                      objectFit: "contain",
                    }}
                  />
                </div>

                {/* Product Info */}
                <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
                  <h3
                    style={{
                      fontSize: "16px",
                      fontWeight: "600",
                      color: "#333",
                      marginBottom: "8px",
                      lineHeight: "1.4",
                      ...styles.bold,
                    }}
                  >
                    {product.name}
                  </h3>
                  
                  <p
                    style={{
                      fontSize: "14px",
                      color: "#666",
                      marginBottom: "10px",
                      flex: 1,
                      ...styles.subheading,
                    }}
                  >
                    {product.shortDescription}
                  </p>

                  {/* Rating */}
                  <div style={{ display: "flex", alignItems: "center", gap: "5px", marginBottom: "10px" }}>
                    <div style={{ display: "flex", gap: "1px" }}>
                      {[...Array(5)].map((_, i) => (
                        <span
                          key={i}
                          style={{
                            color: i < product.rating ? "#ffc107" : "#ddd",
                            fontSize: "14px",
                          }}
                        >
                          ★
                        </span>
                      ))}
                    </div>
                    <span
                      style={{
                        fontSize: "12px",
                        color: "#666",
                        ...styles.subheading,
                      }}
                    >
                      ({product.reviews})
                    </span>
                  </div>

                  {/* Price */}
                  <div style={{ marginBottom: "15px" }}>
                    <span
                      style={{
                        fontSize: "18px",
                        fontWeight: "700",
                        color: "#8C181B",
                        marginRight: "8px",
                        ...styles.bold,
                      }}
                    >
                      {product.price}
                    </span>
                    <span
                      style={{
                        fontSize: "14px",
                        color: "#999",
                        textDecoration: "line-through",
                        ...styles.subheading,
                      }}
                    >
                      {product.originalPrice}
                    </span>
                  </div>

                  {/* View Details Button */}
                  <button
                    style={{
                      backgroundColor: "#8C181B",
                      color: "white",
                      padding: "10px 16px",
                      border: "none",
                      borderRadius: "6px",
                      fontSize: "14px",
                      fontWeight: "600",
                      cursor: "pointer",
                      transition: "all 0.3s ease",
                      ...styles.bold,
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor = "#7C1922";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor = "#8C181B";
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      router.push(`/product/${product.id}`);
                    }}
                  >
                    View Details
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Back to Home Button */}
        <div className="text-center mt-4">
          <button
            onClick={() => router.push("/patient-dashboard")}
            style={{
              backgroundColor: "#6c757d",
              color: "white",
              padding: "12px 30px",
              border: "none",
              borderRadius: "6px",
              fontSize: "16px",
              fontWeight: "500",
              cursor: "pointer",
              ...styles.subheading,
            }}
          >
            ← Back to Home
          </button>
        </div>
      </div>
    </div>
  );
};

export default ProductsPage;