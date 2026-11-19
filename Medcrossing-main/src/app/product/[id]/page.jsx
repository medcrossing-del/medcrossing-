
"use client";
import React, { useState, useEffect } from "react";
import Image from "next/image";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "../../../context/AuthContext";

const ProductDetail = () => {
  const params = useParams();
  const router = useRouter();
  const { user, loading } = useAuth();
  const [product, setProduct] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [selectedImage, setSelectedImage] = useState(0);
  const [showAuthMessage, setShowAuthMessage] = useState(false);
  const [authMessage, setAuthMessage] = useState("");
  const [authType, setAuthType] = useState(""); // "login" or "signup"

  // Extended products data with detailed information
  const productsData = {
    1: {
      id: 1,
      name: "Digital Blood Pressure Monitor",
      shortDescription: "Digital Blood Pressure Monitor with Cuff",
      price: "$23.00",
      originalPrice: "$34.00",
      discount: "10%",
      rating: 4,
      reviews: 32,
      brand: "Omron - Brand Information",
      category: "Medical Device",
      images: [
        "/images/medicaldevicepic.svg",
        "/images/medicaldevicepic1.svg",
        "/images/medicaldevicepic2.svg",
      ],
      description: {
        title: "Digital Blood Pressure Monitor with Advanced Features",
        features: {
          "Complete Blood Pressure Management": [
            "Large easy-to-read LCD display",
            "Compact and lightweight design",
            "Automatic inflation and deflation",
            "Memory storage for multiple readings",
            "Clinically validated accuracy"
          ],
          "Advanced Features": [
            "Irregular heartbeat detection",
            "Hypertension indicator",
            "Average calculation of last 3 readings",
            "Date and time stamp",
            "90-reading memory capacity"
          ],
          "User-Friendly Design": [
            "One-button operation",
            "Comfortable arm cuff",
            "Battery and AC adapter compatible",
            "Portable for travel use"
          ]
        }
      }
    },
    2: {
      id: 2,
      name: "Digital Glucose Monitor Kit",
      shortDescription: "Advanced Glucose Testing Kit",
      price: "$45.00",
      originalPrice: "$55.00",
      discount: "18%",
      rating: 5,
      reviews: 28,
      brand: "AccuChek - Brand Information",
      category: "Medical Device",
      images: [
        "/images/medicaldevicepic1.svg",
        "/images/medicaldevicepic2.svg",
        "/images/medicaldevicepic3.svg",
      ],
      description: {
        title: "Advanced Digital Glucose Monitoring System",
        features: {
          "Complete Diabetes Management": [
            "Fast 5-second testing",
            "Large LCD display",
            "Memory storage for 500 readings",
            "Data transfer to smartphone app",
            "Accurate results every time"
          ],
          "User-Friendly Features": [
            "One-button operation",
            "Audio alerts and reminders",
            "Compact portable design",
            "Long battery life"
          ],
          "Advanced Technology": [
            "Bluetooth connectivity",
            "Cloud data sync",
            "Trend analysis",
            "Doctor sharing capability"
          ]
        }
      }
    },
    3: {
      id: 3,
      name: "Digital Thermometer",
      shortDescription: "Infrared Digital Thermometer",
      price: "$67.00",
      originalPrice: "$78.00",
      discount: "14%",
      rating: 4,
      reviews: 45,
      brand: "Braun - Brand Information",
      category: "Medical Device",
      images: [
        "/images/medicaldevicepic2.svg",
        "/images/medicaldevicepic3.svg",
        "/images/medicaldevicepic4.svg",
      ],
      description: {
        title: "Professional Digital Infrared Thermometer",
        features: {
          "Accurate Temperature Reading": [
            "Infrared technology for quick results",
            "1-second measurement time",
            "Fever alarm indication",
            "Memory for last 20 readings",
            "Celsius and Fahrenheit display"
          ],
          "Safety Features": [
            "Non-contact measurement",
            "Hygienic and safe",
            "Silent mode for sleeping patients",
            "Auto shut-off function"
          ],
          "Professional Use": [
            "Hospital-grade accuracy",
            "Easy to clean and sanitize",
            "Suitable for all ages",
            "Long-lasting battery life"
          ]
        }
      }
    },
    4: {
      id: 4,
      name: "Pulse Oximeter",
      shortDescription: "Fingertip Pulse Oximeter",
      price: "$89.00",
      originalPrice: "$95.00",
      discount: "6%",
      rating: 5,
      reviews: 67,
      brand: "Wellue - Brand Information",
      category: "Medical Device",
      images: [
        "/images/medicaldevicepic3.svg",
        "/images/medicaldevicepic4.svg",
        "/images/medicaldevicepic5.svg",
      ],
      description: {
        title: "Professional Fingertip Pulse Oximeter",
        features: {
          "Vital Sign Monitoring": [
            "Blood oxygen saturation (SpO2)",
            "Pulse rate measurement",
            "OLED display with multiple views",
            "Real-time waveform display",
            "Low battery indicator"
          ],
          "Clinical Accuracy": [
            "Medical-grade sensor",
            "Fast 8-second reading",
            "Suitable for adults and children",
            "Auto power-off after 8 seconds"
          ],
          "Portable Design": [
            "Lightweight and compact",
            "Lanyard included",
            "Batteries included",
            "Easy one-button operation"
          ]
        }
      }
    }
  };

  useEffect(() => {
    const productId = parseInt(params.id);
    const foundProduct = productsData[productId] || productsData[1]; // Fallback to first product
    setProduct(foundProduct);
  }, [params.id]);

  // Handle auth message actions
  const handleAuthAction = (action) => {
    setShowAuthMessage(false);
    if (action === "login") {
      router.push(`/login?redirect=product&productId=${product.id}`);
    } else if (action === "signup") {
      router.push(`/signup?redirect=product&productId=${product.id}`);
    }
  };

  // Hide auth message
  const hideAuthMessage = () => {
    setShowAuthMessage(false);
  };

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

  const handleQuantityChange = (change) => {
    setQuantity(Math.max(1, quantity + change));
  };

  const handleProceedToPurchase = async () => {
    // Check authentication first
    if (loading) return; // Wait for auth check to complete
    
    if (!user) {
      // User is not logged in
      setAuthMessage("You have to login first to purchase this product");
      setAuthType("login");
      setShowAuthMessage(true);
      return;
    }

    try {
      // User is authenticated, proceed with purchase
      const userData = localStorage.getItem("userData");
      let customerData = {};
      
      if (userData) {
        const parsedUserData = JSON.parse(userData);
        customerData = {
          customerName: parsedUserData.firstName && parsedUserData.lastName 
            ? `${parsedUserData.firstName} ${parsedUserData.lastName}` 
            : parsedUserData.email || 'Guest User',
          email: parsedUserData.email || '',
          phone: parsedUserData.phoneNumber || '',
          userType: parsedUserData.role || 'Patient'
        };
      }

      // Prepare product data
      const productDataForEmail = {
        name: product.name,
        shortDescription: product.shortDescription,
        price: product.price,
        originalPrice: product.originalPrice,
        category: product.category,
        brand: product.brand,
        quantity: quantity
      };


      // Send notification to admin
      const response = await fetch('/api/product-purchase-notification', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          productData: productDataForEmail,
          customerData: customerData
        }),
      });

      const result = await response.json();

      if (result.success) {
        alert("🛒 Purchase request submitted! Our admin team has been notified and will contact you shortly to complete your order.");
      } else {
        console.error("❌ Failed to send notification:", result.error);
        alert("Product request submitted! However, there was an issue sending the notification. Please contact admin@medcrossing.com directly.");
      }

    } catch (error) {
      console.error("❌ Error submitting purchase request:", error);
      alert("Product request submitted! Please contact admin@medcrossing.com to complete your order.");
    }
  };

  if (!product) {
    return <div>Loading...</div>;
  }

  return (
    <>
      <style jsx>{`
        @keyframes slideDown {
          from {
            opacity: 0;
            transform: translateX(-50%) translateY(-20px);
          }
          to {
            opacity: 1;
            transform: translateX(-50%) translateY(0);
          }
        }
      `}</style>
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
              fontSize: "32px",
              fontWeight: "700",
              color: "#333",
              marginBottom: "30px",
              ...styles.heading,
            }}
          >
            Medical Device
          </h1>
        </div>

        {/* Product Detail Section */}
        <div
          style={{
            backgroundColor: "#ffffff",
            borderRadius: "12px",
            padding: "40px",
            boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
            marginBottom: "30px",
          }}
        >
          <div className="row">
            {/* Product Images */}
            <div className="col-md-6">
              <div className="row">
                {/* Thumbnail Images */}
                <div className="col-3">
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: "15px",
                    }}
                  >
                    {product.images.map((img, index) => (
                      <div
                        key={index}
                        style={{
                          width: "80px",
                          height: "80px",
                          border: selectedImage === index ? "2px solid #8C181B" : "1px solid #ddd",
                          borderRadius: "8px",
                          padding: "10px",
                          cursor: "pointer",
                          backgroundColor: selectedImage === index ? "#f8f9fa" : "#fff",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                        onClick={() => setSelectedImage(index)}
                      >
                        <Image
                          src={img}
                          alt={`${product.name} ${index + 1}`}
                          width={50}
                          height={50}
                          style={{
                            maxWidth: "100%",
                            maxHeight: "100%",
                            objectFit: "contain",
                          }}
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Main Product Image */}
                <div className="col-9">
                  <div
                    style={{
                      backgroundColor: "#f8f9fa",
                      borderRadius: "12px",
                      padding: "40px",
                      height: "400px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Image
                      src={product.images[selectedImage]}
                      alt={product.name}
                      width={300}
                      height={300}
                      style={{
                        maxWidth: "100%",
                        maxHeight: "100%",
                        objectFit: "contain",
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Product Info */}
            <div className="col-md-6">
              <div style={{ paddingLeft: "30px" }}>
                <h2
                  style={{
                    fontSize: "28px",
                    fontWeight: "600",
                    color: "#333",
                    marginBottom: "10px",
                    ...styles.bold,
                  }}
                >
                  {product.name}
                </h2>
                
                <p
                  style={{
                    fontSize: "16px",
                    color: "#666",
                    marginBottom: "20px",
                    ...styles.subheading,
                  }}
                >
                  {product.shortDescription}
                </p>

                {/* Price */}
                <div style={{ marginBottom: "20px" }}>
                  <span
                    style={{
                      fontSize: "24px",
                      fontWeight: "700",
                      color: "#8C181B",
                      marginRight: "10px",
                      ...styles.bold,
                    }}
                  >
                    {product.price}
                  </span>
                  <span
                    style={{
                      fontSize: "18px",
                      color: "#999",
                      textDecoration: "line-through",
                      ...styles.subheading,
                    }}
                  >
                    {product.originalPrice}
                  </span>
                </div>

                {/* Rating */}
                <div style={{ marginBottom: "20px", display: "flex", alignItems: "center", gap: "10px" }}>
                  <div style={{ display: "flex", gap: "2px" }}>
                    {[...Array(5)].map((_, i) => (
                      <span
                        key={i}
                        style={{
                          color: i < product.rating ? "#ffc107" : "#ddd",
                          fontSize: "16px",
                        }}
                      >
                        ★
                      </span>
                    ))}
                  </div>
                  <span
                    style={{
                      fontSize: "14px",
                      color: "#666",
                      ...styles.subheading,
                    }}
                  >
                    {product.reviews} reviews
                  </span>
                </div>

                {/* Brand Info */}
                <div style={{ marginBottom: "20px" }}>
                  <p
                    style={{
                      fontSize: "14px",
                      color: "#666",
                      margin: "5px 0",
                      ...styles.subheading,
                    }}
                  >
                    {product.brand}
                  </p>
                  <p
                    style={{
                      fontSize: "14px",
                      color: "#666",
                      margin: "5px 0",
                      ...styles.subheading,
                    }}
                  >
                    More From - {product.category}
                  </p>
                </div>

                {/* Quantity */}
                <div style={{ marginBottom: "30px" }}>
                  <span
                    style={{
                      fontSize: "16px",
                      fontWeight: "600",
                      color: "#333",
                      marginRight: "15px",
                      ...styles.bold,
                    }}
                  >
                    Quantity
                  </span>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <button
                      onClick={() => handleQuantityChange(-1)}
                      style={{
                        width: "30px",
                        height: "30px",
                        border: "1px solid #ddd",
                        background: "#fff",
                        borderRadius: "4px",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      -
                    </button>
                    <input
                      type="text"
                      value={quantity}
                      readOnly
                      style={{
                        width: "50px",
                        height: "30px",
                        textAlign: "center",
                        border: "1px solid #ddd",
                        borderRadius: "4px",
                      }}
                    />
                    <button
                      onClick={() => handleQuantityChange(1)}
                      style={{
                        width: "30px",
                        height: "30px",
                        border: "1px solid #ddd",
                        background: "#fff",
                        borderRadius: "4px",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      +
                    </button>
                  </div>
                </div>

                {/* Purchase Button */}
                <button
                  onClick={handleProceedToPurchase}
                  style={{
                    backgroundColor: "#8C181B",
                    color: "white",
                    padding: "12px 30px",
                    border: "none",
                    borderRadius: "6px",
                    fontSize: "16px",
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
                >
                  Proceed To Purchase
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Product Description */}
        <div
          style={{
            backgroundColor: "#ffffff",
            borderRadius: "12px",
            padding: "40px",
            boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
          }}
        >
          <h3
            style={{
              fontSize: "24px",
              fontWeight: "600",
              color: "#333",
              textAlign: "center",
              marginBottom: "30px",
              ...styles.bold,
            }}
          >
            Product Description
          </h3>

          <div className="row">
            <div className="col-md-6">
              <p
                style={{
                  fontSize: "16px",
                  fontWeight: "600",
                  color: "#333",
                  marginBottom: "20px",
                  ...styles.bold,
                }}
              >
                {product.description.title}
              </p>

              {Object.entries(product.description.features).map(([category, features]) => (
                <div key={category} style={{ marginBottom: "25px" }}>
                  <h4
                    style={{
                      fontSize: "16px",
                      fontWeight: "600",
                      color: "#333",
                      marginBottom: "10px",
                      ...styles.bold,
                    }}
                  >
                    {category}
                  </h4>
                  <ul style={{ paddingLeft: "20px", margin: 0 }}>
                    {features.map((feature, index) => (
                      <li
                        key={index}
                        style={{
                          fontSize: "14px",
                          color: "#666",
                          marginBottom: "5px",
                          ...styles.subheading,
                        }}
                      >
                        {feature}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <div className="col-md-6">
              <div
                style={{
                  backgroundColor: "#8C181B",
                  borderRadius: "12px",
                  padding: "40px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  minHeight: "300px",
                }}
              >
                <Image
                  src={product.images[0]}
                  alt={product.name}
                  width={250}
                  height={250}
                  style={{
                    maxWidth: "100%",
                    maxHeight: "100%",
                    objectFit: "contain",
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Back Button */}
        <div className="text-center mt-4">
          <button
            onClick={() => router.back()}
            style={{
              backgroundColor: "#6c757d",
              color: "white",
              padding: "10px 25px",
              border: "none",
              borderRadius: "6px",
              fontSize: "14px",
              fontWeight: "500",
              cursor: "pointer",
              ...styles.subheading,
            }}
          >
            ← Back to Products
          </button>
        </div>

        {/* Authentication Message */}
        {showAuthMessage && (
          <div 
            style={{
              position: "fixed",
              top: "20px",
              left: "50%",
              transform: "translateX(-50%)",
              backgroundColor: "#fff3cd",
              border: "1px solid #ffeaa7",
              borderRadius: "8px",
              padding: "15px 20px",
              boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
              zIndex: 9999,
              maxWidth: "400px",
              width: "90%",
              textAlign: "center",
              animation: "slideDown 0.3s ease-out"
            }}
          >
            <div style={{ marginBottom: "10px" }}>
              <p 
                style={{
                  color: "#856404",
                  margin: "0",
                  fontSize: "16px",
                  fontWeight: "600",
                  ...styles.bold
                }}
              >
                {authMessage}
              </p>
            </div>
            <div style={{ display: "flex", gap: "10px", justifyContent: "center" }}>
              <button
                onClick={() => handleAuthAction("login")}
                style={{
                  backgroundColor: "#8C181B",
                  color: "white",
                  padding: "8px 16px",
                  border: "none",
                  borderRadius: "4px",
                  fontSize: "14px",
                  fontWeight: "600",
                  cursor: "pointer",
                  ...styles.bold
                }}
              >
                Login
              </button>
              <button
                onClick={() => handleAuthAction("signup")}
                style={{
                  backgroundColor: "transparent",
                  color: "#8C181B",
                  padding: "8px 16px",
                  border: "2px solid #8C181B",
                  borderRadius: "4px",
                  fontSize: "14px",
                  fontWeight: "600",
                  cursor: "pointer",
                  ...styles.bold
                }}
              >
                Sign Up
              </button>
              <button
                onClick={hideAuthMessage}
                style={{
                  backgroundColor: "#6c757d",
                  color: "white",
                  padding: "8px 16px",
                  border: "none",
                  borderRadius: "4px",
                  fontSize: "14px",
                  fontWeight: "600",
                  cursor: "pointer",
                  ...styles.bold
                }}
              >
                Close
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
    </>
  );
};

export default ProductDetail;
