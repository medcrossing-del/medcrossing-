"use client";
import React from "react";
import Image from "next/image";
import Link from "next/link";
import "./Footer.scss";

const Footer = () => {
  return (
    <footer className="footer-section">
      <div className="container">
        {/* Footer Links */}
        <div className="footer-links">
          <div className="footer-nav">
            <Link href="/contact" className="footer-link">
              Contact Us
            </Link>
            <span className="separator">|</span>
            <Link href="/about" className="footer-link">
              About Us
            </Link>
            <span className="separator">|</span>
            <Link href="/privacy-policy" className="footer-link">
              Privacy Policy
            </Link>
            <span className="separator">|</span>
            <Link href="/terms-conditions" className="footer-link">
              Terms & Conditions
            </Link>
            <span className="separator">|</span>
            <Link href="/refund-policy" className="footer-link">
              Cancellation/Refund Policy
            </Link>
          </div>
        </div>

        {/* Social Media Icons */}
        <div className="social-media">
          <div className="social-icons">
            <a href="https://www.facebook.com/profile.php?id=61595178150033" className="social-link" aria-label="Facebook" target="_blank" rel="noopener noreferrer">
              <Image
                src="/images/facebook.svg"
                alt="Facebook"
                width={18}
                height={18}
                className="social-icon"
              />
            </a>
            <a href="#" className="social-link" aria-label="Twitter">
              <Image
                src="/images/Twitter.svg"
                alt="Twitter"
                width={18}
                height={18}
                className="social-icon"
              />
            </a>
            <a href="https://www.linkedin.com/company/medcrossing/" className="social-link" aria-label="LinkedIn" target="_blank" rel="noopener noreferrer">
              <Image
                src="/images/linkedin.svg"
                alt="LinkedIn"
                width={18}
                height={18}
                className="social-icon"
              />
            </a>
            <a href="https://www.instagram.com/medcrossing?igsh=MXM4M3lscGswb2xvaQ==" className="social-link" aria-label="Instagram" target="_blank" rel="noopener noreferrer">
              <Image
                src="/images/instagram.svg"
                alt="Instagram"
                width={18}
                height={18}
                className="social-icon"
              />
            </a>
            <a href="#" className="social-link" aria-label="YouTube">
              <Image
                src="/images/youtube.svg"
                alt="YouTube"
                width={18}
                height={18}
                className="social-icon"
              />
            </a>
            <a href="https://www.tiktok.com/@medcrossing.com?_r=1&_t=ZS-910Jue5XZRg" className="social-link" aria-label="TikTok" target="_blank" rel="noopener noreferrer">
              <Image
                src="/images/tiktok.svg"
                alt="TikTok"
                width={18}
                height={18}
                className="social-icon"
              />
            </a>
          </div>
        </div>

        {/* Copyright */}
        <div className="footer-copyright">
          <p>© 2026 MedCrossing. All Rights Reserved.</p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
