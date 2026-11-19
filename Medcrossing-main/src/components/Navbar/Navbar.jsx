"use client";
import React, { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
// Styles now imported globally
//
// --- ADD THIS TO YOUR GLOBAL STYLESHEET ---
// .nav-link-featured {
//   display: inline-flex;
//   align-items: center;
//   gap: 6px;
//   font-weight: 700;
//   color: #0d6efd; /* swap for your brand primary color */
//   background: rgba(13, 110, 253, 0.08);
//   padding: 8px 14px;
//   border-radius: 999px;
//   transition: background 0.2s ease, transform 0.2s ease;
// }
// .nav-link-featured:hover {
//   background: rgba(13, 110, 253, 0.15);
//   transform: translateY(-1px);
// }
// .mobile-nav-link-featured {
//   display: inline-flex;
//   align-items: center;
//   gap: 8px;
//   font-weight: 700;
//   color: #0d6efd;
// }
// --------------------------------------------

const FindDoctorIcon = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <circle cx="11" cy="11" r="8" />
    <line x1="21" y1="21" x2="16.65" y2="16.65" />
  </svg>
);

const Navbar = () => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const router = useRouter();
  const pathname = usePathname();

  const toggleMobileMenu = () => {
    setIsMobileMenuOpen(!isMobileMenuOpen);
  };

  // Prevent body scroll when mobile menu is open
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;

    if (isMobileMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = previousOverflow;
    }

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isMobileMenuOpen]);

  // Handle escape key press to close mobile menu
  useEffect(() => {
    const handleEscapeKey = (event) => {
      if (event.key === 'Escape' && isMobileMenuOpen) {
        setIsMobileMenuOpen(false);
      }
    };

    if (isMobileMenuOpen) {
      document.addEventListener('keydown', handleEscapeKey);
    }

    return () => {
      document.removeEventListener('keydown', handleEscapeKey);
    };
  }, [isMobileMenuOpen]);

  const handleAppointmentClick = () => {
    // Logged-in patients go straight to their appointments; guests land in
    // the dashboard's "find a doctor" view and can browse/book freely from
    // there — login is only requested at the moment of actually booking.
    const userData = localStorage.getItem("userData");
    if (userData) {
      router.push("/patient-dashboard?section=appointments");
    } else {
      router.push("/patient-dashboard?section=categories");
    }
  };

  // Check if we're on the login page
  const isLoginPage = pathname === "/login";

  return (
    <>
      <div className="navbar-wrapper" data-login-page={isLoginPage}>
        <div className="container-fluid">
          <nav className="navbar navbar-expand-lg navbar-light bg-transparent custom-navbar">
            <div className="container">
              {/* Logo */}
              <Link href="/" className={`navbar-brand ${isLoginPage ? 'login-page-brand' : ''}`}>
                <Image
                  src="/images/medcrossing-original-logo.png"
                  alt="Medcrossing"
                  width={170}
                  height={48}
                  className="nav-logo-img"
                  priority
                />
              </Link>

              {/* Mobile Toggle Button */}
              <button
                className={`navbar-toggler custom-toggler ${isLoginPage ? 'login-page-toggler' : ''}`}
                type="button"
                onClick={toggleMobileMenu}
                aria-expanded={isMobileMenuOpen}
                aria-label="Toggle navigation"
              >
                <span className={`hamburger ${isMobileMenuOpen ? "active" : ""}`}>
                  <span></span>
                  <span></span>
                  <span></span>
                </span>
              </button>

              {/* Desktop Navigation Links - Hidden on mobile */}
              <div className="collapse navbar-collapse d-none d-lg-block" id="navbarNav">
                <ul className="navbar-nav mx-auto">
                  <li className="nav-item">
                    <Link href="/" className="nav-link nav-link-featured">
                      <FindDoctorIcon />
                      Find a Doctor
                    </Link>
                  </li>
                  <li className="nav-item">
                    <Link href="/about" className="nav-link">
                      About
                    </Link>
                  </li>
                </ul>
              </div>

              {/* Desktop Actions */}
              <div className="nav-actions d-none d-lg-flex">
                <Link href="/contact" className="nav-contact-btn">
                  Contact Us
                </Link>
                {!isLoginPage && (
                  <Link href="/login">
                    <button className="login-btn">Log in</button>
                  </Link>
                )}
                <button
                  className="btn nav-appointment-btn"
                  onClick={handleAppointmentClick}
                >
                  Book an Appointment
                </button>
              </div>
            </div>
          </nav>
        </div>
      </div>

      {/* Mobile Full-Screen Overlay Menu */}
      <div className={`mobile-menu-overlay ${isMobileMenuOpen ? 'active' : ''}`}>
        <div className="mobile-menu-backdrop" onClick={toggleMobileMenu}></div>
        <div className="mobile-menu-content">
          <div className="mobile-menu-header">
            <Link href="/" className="mobile-menu-logo" onClick={toggleMobileMenu}>
              <Image
                src="/images/medcrossing-original-logo.png"
                alt="Medcrossing"
                width={150}
                height={42}
                className="mobile-logo-img"
              />
            </Link>
            <button
              className="mobile-menu-close"
              onClick={toggleMobileMenu}
              aria-label="Close navigation"
            >
              <span className="close-icon">
                <span></span>
                <span></span>
              </span>
            </button>
          </div>
          
          <nav className="mobile-menu-nav">
            <ul className="mobile-nav-list">
              <li className="mobile-nav-item">
                <Link
                  href="/"
                  className="mobile-nav-link mobile-nav-link-featured"
                  onClick={toggleMobileMenu}
                >
                  <FindDoctorIcon />
                  Find a Doctor
                </Link>
              </li>
              <li className="mobile-nav-item">
                <Link
                  href="/contact"
                  className="mobile-nav-link"
                  onClick={toggleMobileMenu}
                >
                  Contact Us
                </Link>
              </li>
              <li className="mobile-nav-item">
                <Link
                  href="/about"
                  className="mobile-nav-link"
                  onClick={toggleMobileMenu}
                >
                  About
                </Link>
              </li>
            </ul>

            <div className="mobile-menu-actions">
              {!isLoginPage && (
                <Link href="/login" onClick={toggleMobileMenu}>
                  <button className="mobile-login-btn">
                    Login
                  </button>
                </Link>
              )}
              <button
                className="mobile-appointment-btn"
                onClick={() => {
                  handleAppointmentClick();
                  toggleMobileMenu();
                }}
              >
                Book an Appointment
              </button>
            </div>
          </nav>
        </div>
      </div>
    </>
  );
};

export default Navbar;