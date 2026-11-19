
"use client";
import React, { useEffect, useState } from "react";
import { requireAuth, redirectToLogin } from "../../lib/authMiddleware";

const ProtectedRoute = ({ children, requiredUserType = null, allowDirectAccess = true }) => {
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const checkAuth = () => {
      try {
        const authCheck = requireAuth(requiredUserType);
        
        if (!authCheck.authorized) {
          
          if (authCheck.reason === 'NOT_AUTHENTICATED') {
            redirectToLogin(requiredUserType || 'patient');
          } else if (authCheck.reason === 'WRONG_USER_TYPE') {
            // Redirect to appropriate dashboard based on user type
            if (authCheck.currentUserType === 'patient') {
              window.location.href = '/patient-dashboard';
            } else if (authCheck.currentUserType === 'doctor') {
              window.location.href = '/doctor-dashboard';
            } else {
              redirectToLogin();
            }
          }
          return;
        }

        // Additional check for routes that shouldn't be directly accessible
        if (!allowDirectAccess) {
          const referrer = document.referrer;
          const currentDomain = window.location.origin;
          
          // If accessing directly (no referrer or referrer is not from same domain)
          if (!referrer || !referrer.startsWith(currentDomain)) {
            window.location.href = '/';
            return;
          }
        }

        setIsAuthorized(true);
      } catch (error) {
        console.error("Error in protected route check:", error);
        redirectToLogin();
      } finally {
        setIsLoading(false);
      }
    };

    checkAuth();
  }, [requiredUserType, allowDirectAccess]);

  if (isLoading) {
    return (
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          minHeight: "100vh",
          backgroundColor: "#f5f5f5",
          fontFamily: "Gilroy-Regular, sans-serif",
        }}
      >
        <div
          style={{
            textAlign: "center",
            color: "#8C181B",
          }}
        >
          <div
            style={{
              fontSize: "18px",
              fontWeight: "600",
              marginBottom: "10px",
            }}
          >
            Verifying Access...
          </div>
          <div
            style={{
              width: "40px",
              height: "40px",
              border: "4px solid #f3f3f3",
              borderTop: "4px solid #8C181B",
              borderRadius: "50%",
              animation: "spin 1s linear infinite",
              margin: "0 auto",
            }}
          ></div>
        </div>
        <style jsx>{`
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    );
  }

  if (!isAuthorized) {
    return null; // Don't render anything while redirecting
  }

  return children;
};

export default ProtectedRoute;
