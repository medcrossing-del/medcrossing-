import React, { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";

const PatientProducts = ({ styles }) => {
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [selectedImage, setSelectedImage] = useState(0);
  const router = useRouter();

  // Extended products data with detailed information
  const productsData = {
    1: {
      id: 1,
      name: "Omron Blood Pressure Monitor",
      shortDescription: "Digital Blood Pressure Monitor with Cuff",
      price: "$23.00",
      originalPrice: "$34.00",
      discount: "10%",
      rating: 4,
      reviews: 32,
      brand: "John Lewis - Brand Information",
      category: "Medical Device",
      images: [
        "/images/medicaldevicepic.svg",
        "/images/medicaldevicepic1.svg",
        "/images/medicaldevicepic2.svg",
      ],
      description: {
        title: "Four-in-One (Endo Motor, Apex Locator, Filler and Obturator System)",
        features: {
          "Complete Solution for an Endodontist": [
            "One touch color wide screen",
            "Compact and light weight",
            "Endo motor and Apex Locator at the same time",
            "Options to Mount on dental chair or movable cart type",
            "Best accuracy and systematic diagnosis"
          ],
          "Endo Motor Features": [
            "Auto-reverse mode",
            "Torque control from 0.6 to 6.4Ncm",
            "Long shelf life with swiss motor",
            "10 Memory saving function"
          ],
          "Apex Locator Features": [
            "Best accuracy in any root canal",
            "Self test for system failure",
            "Simple, easy to use",
            "Color display"
          ]
        }
      }
    },
    2: {
      id: 2,
      name: "Digital Glucose Monitor",
      shortDescription: "Advanced Glucose Testing Kit",
      price: "$45.00",
      originalPrice: "$55.00",
      discount: "18%",
      rating: 5,
      reviews: 28,
      brand: "MedTech - Brand Information",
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
  };

  // Original products array
  const originalProducts = [
    {
      id: 1,
      name: "Digital Blood Pressure Monitor",
      price: "$23.00",
      originalPrice: "$34.00",
      discount: "10%",
      image: "/images/medicaldevicepic.svg",
      sale: true,
    },
    {
      id: 2,
      name: "Digital Glucose Monitor Kit",
      price: "$45.00",
      originalPrice: "$55.00",
      discount: "18%",
      image: "/images/medicaldevicepic1.svg",
      sale: true,
    },
    {
      id: 3,
      name: "Digital Thermometer",
      price: "$67.00",
      originalPrice: "$78.00",
      discount: "14%",
      image: "/images/medicaldevicepic2.svg",
      sale: true,
    },
    {
      id: 4,
      name: "Pulse Oximeter",
      price: "$89.00",
      originalPrice: "$95.00",
      discount: "6%",
      image: "/images/medicaldevicepic3.svg",
      sale: true,
    },
    {
      id: 5,
      name: "Nebulizer Machine",
      price: "$112.00",
      originalPrice: "$125.00",
      discount: "10%",
      image: "/images/medicaldevicepic4.svg",
      sale: true,
    },
    {
      id: 6,
      name: "Digital Weight Scale",
      price: "$134.00",
      originalPrice: "$150.00",
      discount: "11%",
      image: "/images/medicaldevicepic5.svg",
      sale: true,
    },
    {
      id: 7,
      name: "Peak Flow Meter",
      price: "$156.00",
      originalPrice: "$170.00",
      discount: "8%",
      image: "/images/medicaldevicepic6.svg",
      sale: true,
    },
    {
      id: 8,
      name: "CPAP Machine",
      price: "$449.00",
      originalPrice: "$499.00",
      discount: "10%",
      image: "/images/medicaldevicepic7.svg",
      sale: true,
    },
  ];

  // Duplicate products to create more pages
  const products = [
    ...originalProducts,
    ...originalProducts.map((product) => ({ ...product, id: product.id + 8 })),
    ...originalProducts.map((product) => ({ ...product, id: product.id + 16 })),
  ];

  const productsPerPage = 8; // 8 products per page
  const totalPages = Math.ceil(products.length / productsPerPage);

  const handlePageChange = (page) => {
    setCurrentPage(page);
  };

  // Get current page products
  const startIndex = (currentPage - 1) * productsPerPage;
  const currentProducts = products.slice(
    startIndex,
    startIndex + productsPerPage,
  );

  const getPaginationNumbers = () => {
    const pages = [];
    for (let i = 1; i <= totalPages; i++) {
      pages.push(i);
    }
    return pages;
  };

  const handleProductClick = (productId) => {
    const product = productsData[productId] || productsData[1];
    setSelectedProduct(product);
    setQuantity(1);
    setSelectedImage(0);
  };

  const handleQuantityChange = (change) => {
    setQuantity(Math.max(1, quantity + change));
  };

  const handleProceedToPurchase = async () => {
    try {
      // Get user data from localStorage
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
        name: selectedProduct.name,
        shortDescription: selectedProduct.shortDescription,
        price: selectedProduct.price,
        originalPrice: selectedProduct.originalPrice,
        category: selectedProduct.category,
        brand: selectedProduct.brand,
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

  const handleBackToProducts = () => {
    setSelectedProduct(null);
  };

  // If a product is selected, show product details
  if (selectedProduct) {
    return (
      <div
        style={{
          backgroundColor: "#ffffff",
          borderRadius: "12px",
          padding: "30px",
          boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
        }}
      >
        {/* Header with Back Button */}
        <div style={{ marginBottom: "30px", display: "flex", alignItems: "center", gap: "15px" }}>
          <button
            onClick={handleBackToProducts}
            style={{
              background: "#8C181B",
              color: "white",
              border: "none",
              borderRadius: "8px",
              padding: "8px 16px",
              cursor: "pointer",
              fontSize: "14px",
              fontWeight: "500",
              ...styles.bold,
            }}
          >
            ← Back to Products
          </button>
          <h2
            style={{
              fontSize: "24px",
              fontWeight: "600",
              color: "#333",
              margin: 0,
              ...styles.bold,
            }}
          >
            Product Details
          </h2>
        </div>

        {/* Product Detail Section */}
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
                  {selectedProduct.images.map((img, index) => (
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
                        alt={`${selectedProduct.name} ${index + 1}`}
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
                    src={selectedProduct.images[selectedImage]}
                    alt={selectedProduct.name}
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
                {selectedProduct.name}
              </h2>

              <p
                style={{
                  fontSize: "16px",
                  color: "#666",
                  marginBottom: "20px",
                  ...styles.subheading,
                }}
              >
                {selectedProduct.shortDescription}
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
                  {selectedProduct.price}
                </span>
                <span
                  style={{
                    fontSize: "18px",
                    color: "#999",
                    textDecoration: "line-through",
                    ...styles.subheading,
                  }}
                >
                  {selectedProduct.originalPrice}
                </span>
              </div>

              {/* Rating */}
              <div style={{ marginBottom: "20px", display: "flex", alignItems: "center", gap: "10px" }}>
                <div style={{ display: "flex", gap: "2px" }}>
                  {[...Array(5)].map((_, i) => (
                    <span
                      key={i}
                      style={{
                        color: i < selectedProduct.rating ? "#ffc107" : "#ddd",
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
                  {selectedProduct.reviews} reviews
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
                  {selectedProduct.brand}
                </p>
                <p
                  style={{
                    fontSize: "14px",
                    color: "#666",
                    margin: "5px 0",
                    ...styles.subheading,
                  }}
                >
                  More From - {selectedProduct.category}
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

        {/* Product Description */}
        <div
          style={{
            marginTop: "40px",
            padding: "30px",
            backgroundColor: "#f8f9fa",
            borderRadius: "12px",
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
                {selectedProduct.description.title}
              </p>

              {Object.entries(selectedProduct.description.features).map(([category, features]) => (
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
                  src={selectedProduct.images[0]}
                  alt={selectedProduct.name}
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
      </div>
    );
  }

  return (
    <div
      style={{
        backgroundColor: "#ffffff",
        borderRadius: "12px",
        padding: "30px",
        boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
      }}
    >
      <h2
        style={{
          fontSize: "24px",
          fontWeight: "600",
          color: "#333",
          marginBottom: "30px",
          ...styles.bold,
        }}
      >
        Medical Device
      </h2>

      {/* Products Grid */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
          gap: "20px",
          marginBottom: "30px",
        }}
      >
        {currentProducts.map((product) => (
          <div
            key={product.id}
            style={{
              backgroundColor: "#f8f9fa",
              borderRadius: "12px",
              padding: "20px",
              textAlign: "center",
              position: "relative",
              transition: "all 0.3s ease",
              cursor: "pointer",
            }}
            onClick={() => handleProductClick(product.id)}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = "translateY(-5px)";
              e.currentTarget.style.boxShadow = "0 8px 20px rgba(0,0,0,0.15)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = "translateY(0)";
              e.currentTarget.style.boxShadow = "none";
            }}
          >
            {/* Sale Badge */}
            {product.sale && (
              <div
                style={{
                  position: "absolute",
                  top: "15px",
                  left: "15px",
                  backgroundColor: "#8C181B",
                  color: "white",
                  padding: "4px 8px",
                  borderRadius: "4px",
                  fontSize: "10px",
                  fontWeight: "600",
                  ...styles.bold,
                }}
              >
                Sale
              </div>
            )}

            {/* Product Image */}
            <div
              style={{
                width: "120px",
                height: "120px",
                margin: "0 auto 20px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Image
                src={product.image}
                alt={product.name}
                width={100}
                height={100}
                style={{
                  maxWidth: "100%",
                  maxHeight: "100%",
                  objectFit: "contain",
                }}
              />
            </div>

            {/* Product Info */}
            <h4
              style={{
                fontSize: "14px",
                fontWeight: "500",
                color: "#333",
                margin: "0 0 10px 0",
                ...styles.subheading,
              }}
            >
              {product.name}
            </h4>

            {/* Price */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "8px",
                marginBottom: "5px",
              }}
            >
              <span
                style={{
                  fontSize: "16px",
                  fontWeight: "600",
                  color: "#8C181B",
                  ...styles.bold,
                }}
              >
                {product.price}
              </span>
              <span
                style={{
                  fontSize: "12px",
                  color: "#999",
                  textDecoration: "line-through",
                  ...styles.subheading,
                }}
              >
                {product.originalPrice}
              </span>
            </div>

            {/* Discount */}
            <p
              style={{
                fontSize: "12px",
                color: "#28a745",
                margin: 0,
                fontWeight: "500",
                ...styles.subheading,
              }}
            >
              -{product.discount}
            </p>
          </div>
        ))}
      </div>

      {/* Pagination - Find Doctor Style */}
      {totalPages > 1 && (
        <div
          style={{
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            gap: "5px",
          }}
        >
          {/* Previous Button */}
          <button
            onClick={() => handlePageChange(Math.max(1, currentPage - 1))}
            disabled={currentPage === 1}
            style={{
              width: "40px",
              height: "40px",
              border: "1px solid #ddd",
              backgroundColor:
                currentPage === 1
                  ? "rgba(217, 217, 217, 1)"
                  : "rgba(217, 217, 217, 1)",
              color:
                currentPage === 1 ? "rgba(0, 0, 0, 1)" : "rgba(0, 0, 0, 1)",
              borderRadius: "30px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: currentPage === 1 ? "not-allowed" : "pointer",
              fontSize: "16px",
              boxShadow: "none",
            }}
          >
            ‹
          </button>

          {/* Page Numbers */}
          {getPaginationNumbers().map((page) => (
            <button
              key={page}
              onClick={() => handlePageChange(page)}
              style={{
                width: "40px",
                height: "40px",
                border: "1px solid #ddd",
                backgroundColor:
                  currentPage === page
                    ? "rgba(217, 217, 217, 1)"
                    : "rgba(217, 217, 217, 1)",
                color:
                  currentPage === page
                    ? "rgba(0, 0, 0, 1)"
                    : "rgba(0, 0, 0, 1)",
                borderRadius: "30px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                boxShadow: "none",
                fontSize: "14px",
                fontWeight: currentPage === page ? "600" : "400",
                ...styles.subheading,
              }}
            >
              {page}
            </button>
          ))}

          {/* Next Button */}
          <button
            onClick={() =>
              handlePageChange(Math.min(totalPages, currentPage + 1))
            }
            disabled={currentPage === totalPages}
            style={{
              width: "40px",
              height: "40px",
              border: "1px solid #ddd",
              backgroundColor:
                currentPage === totalPages
                  ? "rgba(217, 217, 217, 1)"
                  : "rgba(217, 217, 217, 1)",
              color:
                currentPage === totalPages
                  ? "rgba(0, 0, 0, 1)"
                  : "rgba(0, 0, 0, 1)",
              borderRadius: "30px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: currentPage === totalPages ? "not-allowed" : "pointer",
              fontSize: "14px",
              boxShadow: "none",
            }}
          >
            ›
          </button>
        </div>
      )}
    </div>
  );
};

export default PatientProducts;