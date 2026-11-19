"use client";
import React, { useState, useEffect, useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';

function ContactUs() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    subject: '',
    message: ''
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hasAnimated, setHasAnimated] = useState(false);
  const [count1, setCount1] = useState(0);
  const [count2, setCount2] = useState(0);
  const [count3, setCount3] = useState(0);
  const statsRef = useRef(null);

  // Intersection Observer for counting animation
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && !hasAnimated) {
            setHasAnimated(true);
            animateCount(setCount2, 1000, 2000); // 1000+ doctors
            animateCount(setCount3, 50000, 2000); // 50K+ patients
          }
        });
      },
      { threshold: 0.3 }
    );

    if (statsRef.current) {
      observer.observe(statsRef.current);
    }

    return () => {
      if (statsRef.current) {
        observer.unobserve(statsRef.current);
      }
    };
  }, [hasAnimated]);

  // Smooth counting animation function
  const animateCount = (setter, target, duration) => {
    const startTime = Date.now();
    const step = () => {
      const now = Date.now();
      const progress = Math.min((now - startTime) / duration, 1);
      
      // Easing function for smooth animation
      const easeOutQuart = 1 - Math.pow(1 - progress, 4);
      const current = Math.floor(easeOutQuart * target);
      
      setter(current);
      
      if (progress < 1) {
        requestAnimationFrame(step);
      }
    };
    requestAnimationFrame(step);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || "Unable to send your message.");
      }

      alert('Message sent successfully!');
      setFormData({ name: '', email: '', phone: '', subject: '', message: '' });
    } catch (error) {
      console.error('Contact form submission error:', error);
      alert(error.message || 'Failed to send message. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  return (
    <div className="contact-page">

      {/* Hero Section */}
      <div className="hero-section">
        <div className="container">
          <div className="row align-items-center">
            <div className="col-lg-6">
              <div className="hero-content">
                <h1 className="hero-title">Contact Our Healthcare Experts</h1>
                <p className="hero-subtitle">
                  Ready to transform your health journey? Get in touch with our medical professionals 
                  and discover personalized healthcare solutions.
                </p>
                <div className="hero-stats" ref={statsRef}>
                  <div className="stat-item">
                    <div className="stat-number">24/7</div>
                    <div className="stat-label">Support Available</div>
                  </div>
                  <div className={`stat-item ${hasAnimated ? 'counting' : ''}`}>
                    <div className="stat-number">
                      {count2.toLocaleString()}+
                    </div>
                    <div className="stat-label">Expert Doctors</div>
                  </div>
                  <div className={`stat-item ${hasAnimated ? 'counting' : ''}`}>
                    <div className="stat-number">
                      {count3 >= 1000 ? `${Math.floor(count3 / 1000)}K+` : `${count3}+`}
                    </div>
                    <div className="stat-label">Happy Patients</div>
                  </div>
                </div>
              </div>
            </div>
            <div className="col-lg-6">
              <div className="hero-image">
                <Image
                  src="/images/doctor1.svg"
                  alt="Healthcare Professional"
                  width={400}
                  height={400}
                  className="floating-image"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Contact Section */}
      <div className="contact-section">
        <div className="container">
          <div className="row g-5">
            {/* Contact Information */}
            <div className="col-lg-5">
              <div className="contact-info-card">
                <div className="card-header">
                  <h3 className="card-title">Get in Touch</h3>
                  <p className="card-subtitle">
                    We're here to help you with any questions about our healthcare services.
                  </p>
                </div>

                <div className="contact-methods">
                  <div className="contact-method">
                    <div className="method-icon phone-icon">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M22 12.29c-.16-.7-.5-1.33-.96-1.86l-1.59-1.59c-.9-.9-2.37-.9-3.27 0l-1.18 1.18c-.2.2-.46.31-.74.31s-.54-.11-.74-.31l-3.91-3.91c-.2-.2-.31-.46-.31-.74s.11-.54.31-.74l1.18-1.18c.9-.9.9-2.37 0-3.27L8.2 1.54C7.67 1.01 6.95.67 6.16.67S4.65 1.01 4.12 1.54L2.54 3.12C1.01 4.65.67 6.95 1.54 8.2l9.25 9.25c1.25.87 3.55.53 5.08-.99l1.58-1.58c.53-.53.87-1.25.87-2.04 0-.79-.34-1.51-.87-2.04z"/>
                      </svg>
                    </div>
                    <div className="method-content">
                      <h5>Call Us</h5>
                      <p>0333-3874557</p>
                      <small>Available 24/7 for emergencies</small>
                    </div>
                  </div>

                  <div className="contact-method">
                    <div className="method-icon email-icon">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4l-8 5-8-5V6l8 5 8-5v2z"/>
                      </svg>
                    </div>
                    <div className="method-content">
                      <h5>Email Us</h5>
                      <p>medcrossing@gmail.com</p>
                      <small>We'll respond within 24 hours</small>
                    </div>
                  </div>

                  <div className="contact-method">
                    <div className="method-icon chat-icon">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M20 2H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h4l4 4 4-4h4c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-2 12H6v-2h12v2zm0-3H6V9h12v2zm0-3H6V6h12v2z"/>
                      </svg>
                    </div>
                    <div className="method-content">
                      <h5>Live Chat</h5>
                      <p>Chat with our support team</p>
                      <small>Available during business hours</small>
                    </div>
                  </div>
                </div>

                <div className="social-section">
                  <h5>Follow Us</h5>
                  <div className="social-links">
                    <Link href="#" className="social-link facebook">
                      <Image src="/images/facebook.svg" alt="Facebook" width={10} height={10} />
                    </Link>
                    <Link href="#" className="social-link instagram">
                      <Image src="/images/instagram.svg" alt="Instagram" width={20} height={20} />
                    </Link>
                    <Link href="#" className="social-link linkedin">
                      <Image src="/images/linkedin.svg" alt="LinkedIn" width={20} height={20} />
                    </Link>
                  </div>
                </div>
              </div>
            </div>

            {/* Contact Form */}
            <div className="col-lg-7">
              <div className="contact-form-card">
                <div className="form-header">
                  <h3 className="form-title">Send us a Message</h3>
                  <p className="form-subtitle">
                    Fill out the form below and we'll get back to you as soon as possible.
                  </p>
                </div>

                <form onSubmit={handleSubmit} className="contact-form">
                  <div className="row g-4">
                    <div className="col-md-6">
                      <div className="form-group">
                        <label className="form-label">Full Name *</label>
                        <input
                          type="text"
                          className="form-control"
                          name="name"
                          value={formData.name}
                          onChange={handleChange}
                          placeholder="Enter your full name"
                          required
                        />
                      </div>
                    </div>
                    <div className="col-md-6">
                      <div className="form-group">
                        <label className="form-label">Email Address *</label>
                        <input
                          type="email"
                          className="form-control"
                          name="email"
                          value={formData.email}
                          onChange={handleChange}
                          placeholder="Enter your email"
                          required
                        />
                      </div>
                    </div>
                    <div className="col-md-6">
                      <div className="form-group">
                        <label className="form-label">Phone Number</label>
                        <input
                          type="tel"
                          className="form-control"
                          name="phone"
                          value={formData.phone}
                          onChange={handleChange}
                          placeholder="Enter your phone number"
                        />
                      </div>
                    </div>
                    <div className="col-md-6">
                      <div className="form-group">
                        <label className="form-label">Subject *</label>
                        <select
                          className="form-control"
                          name="subject"
                          value={formData.subject}
                          onChange={handleChange}
                          required
                        >
                          <option value="">Select a subject</option>
                          <option value="appointment">Book Appointment</option>
                          <option value="consultation">Medical Consultation</option>
                          <option value="support">Technical Support</option>
                          <option value="billing">Billing Inquiry</option>
                          <option value="other">Other</option>
                        </select>
                      </div>
                    </div>
                    <div className="col-12">
                      <div className="form-group">
                        <label className="form-label">Message *</label>
                        <textarea
                          className="form-control"
                          name="message"
                          value={formData.message}
                          onChange={handleChange}
                          rows="5"
                          placeholder="Tell us how we can help you..."
                          required
                        ></textarea>
                      </div>
                    </div>
                    <div className="col-12">
                      <button 
                        type="submit" 
                        className="btn btn-primary btn-lg w-100"
                        disabled={isSubmitting}
                      >
                        {isSubmitting ? (
                          <span>
                            <span className="spinner-border spinner-border-sm me-2"></span>
                            Sending Message...
                          </span>
                        ) : (
                          'Send Message'
                        )}
                      </button>
                    </div>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* CTA Section */}
      <div className="cta-section">
        <div className="container">
          <div className="row justify-content-center text-center">
            <div className="col-lg-8">
              <h3 className="cta-title">Ready to Start Your Health Journey?</h3>
              <p className="cta-subtitle">
                Join thousands of patients who trust MedCrossing for their healthcare needs.
              </p>
              <div className="cta-buttons">
                <Link href="/signup" className="btn btn-primary btn-lg me-3">
                  <span>Get Started Today</span>
                </Link>
                <Link href="/find-doctor" className="btn btn-outline-primary btn-lg">
                  <span>Find a Doctor</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>

      <style jsx>{`
        .contact-page {
          font-family: 'Gilroy-Regular', sans-serif;
          background: linear-gradient(180deg, #f8f9fa 0%, #ffffff 50%, #f8f9fa 100%);
          overflow-x: hidden;
          scroll-behavior: smooth;
          min-height: 100vh;
        }

        * {
          box-sizing: border-box;
        }

        /* Navigation */
        .navbar {
          padding: 0.8rem 0;
          border-bottom: 1px solid rgba(140, 24, 27, 0.1);
          background: rgba(255, 255, 255, 0.95);
          backdrop-filter: blur(10px);
        }

        .btn-outline-primary {
          color: #8C181B;
          border-color: #8C181B;
          padding: 8px 18px;
          border-radius: 8px;
          font-family: 'Gilroy-SemiBold', sans-serif;
          transition: all 0.3s ease;
          font-size: 0.95rem;
        }

        .btn-outline-primary:hover {
          background-color: #8C181B;
          border-color: #8C181B;
          color: white;
          transform: translateY(-1px);
          box-shadow: 0 4px 15px rgba(140, 24, 27, 0.2);
        }

        /* Hero Section */
        .hero-section {
          padding: 60px 0 80px 0;
          background: linear-gradient(135deg, #8C181B 0%, #a01b1f 50%, #8C181B 100%);
          position: relative;
          overflow: hidden;
        }

        .hero-section::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: radial-gradient(circle at 20% 50%, rgba(255, 255, 255, 0.1) 0%, transparent 50%),
                      radial-gradient(circle at 80% 80%, rgba(255, 255, 255, 0.1) 0%, transparent 50%);
          pointer-events: none;
        }

        .hero-section::after {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='0.03'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E");
          animation: backgroundMove 30s linear infinite;
          opacity: 0.4;
        }

        .hero-content {
          position: relative;
          z-index: 2;
        }

        .hero-title {
          font-family: 'Gilroy-Bold', sans-serif;
          font-size: 3rem;
          color: #ffffff;
          margin-bottom: 1.5rem;
          line-height: 1.2;
          text-shadow: 0 2px 10px rgba(0, 0, 0, 0.2);
          animation: fadeInUp 0.8s ease-out;
        }

        .hero-subtitle {
          font-size: 1.2rem;
          color: rgba(255, 255, 255, 0.95);
          margin-bottom: 2rem;
          line-height: 1.7;
          animation: fadeInUp 0.8s ease-out 0.2s both;
        }

        .hero-stats {
          display: flex;
          gap: 2.5rem;
          margin-top: 2.5rem;
          animation: fadeInUp 0.8s ease-out 0.4s both;
        }

        .stat-item {
          text-align: center;
          background: rgba(255, 255, 255, 0.1);
          backdrop-filter: blur(10px);
          padding: 1.5rem 2rem;
          border-radius: 15px;
          border: 1px solid rgba(255, 255, 255, 0.2);
          transition: all 0.3s ease;
          flex: 1;
          position: relative;
          overflow: hidden;
        }

        .stat-item::before {
          content: '';
          position: absolute;
          bottom: 0;
          left: 0;
          right: 0;
          height: 3px;
          background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.5), transparent);
          transform: scaleX(0);
          transition: transform 2s ease-out;
        }

        .stat-item.counting::before {
          transform: scaleX(1);
        }

        .stat-item:hover {
          background: rgba(255, 255, 255, 0.15);
          transform: translateY(-5px);
          box-shadow: 0 10px 30px rgba(0, 0, 0, 0.2);
        }

        .stat-number {
          font-family: 'Gilroy-Bold', sans-serif;
          font-size: 2.5rem;
          color: #ffffff;
          margin-bottom: 0.5rem;
          text-shadow: 0 2px 5px rgba(0, 0, 0, 0.2);
          min-height: 3.5rem;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: transform 0.3s ease;
        }

        .stat-number:hover {
          transform: scale(1.1);
        }

        .stat-label {
          font-size: 0.95rem;
          color: rgba(255, 255, 255, 0.9);
          font-family: 'Gilroy-Medium', sans-serif;
        }

        .hero-image {
          position: relative;
          z-index: 2;
        }

        .floating-image {
          animation: float 6s ease-in-out infinite;
          filter: drop-shadow(0 10px 30px rgba(0, 0, 0, 0.3));
        }

        /* Contact Section */
        .contact-section {
          padding: 80px 0;
          position: relative;
        }

        .contact-info-card, .contact-form-card {
          background: linear-gradient(145deg, #ffffff 0%, #fafafa 100%);
          border-radius: 20px;
          box-shadow: 0 10px 40px rgba(0, 0, 0, 0.08);
          padding: 2.5rem;
          height: 100%;
          border: 1px solid rgba(140, 24, 27, 0.08);
          transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
          position: relative;
          overflow: hidden;
        }

        .contact-info-card::before,
        .contact-form-card::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          height: 4px;
          background: linear-gradient(90deg, #8C181B, #dc3545, #8C181B);
          transform: scaleX(0);
          transition: transform 0.4s ease;
        }

        .contact-info-card:hover::before,
        .contact-form-card:hover::before {
          transform: scaleX(1);
        }

        .contact-info-card:hover, .contact-form-card:hover {
          transform: translateY(-5px);
          box-shadow: 0 15px 50px rgba(140, 24, 27, 0.15);
          border-color: rgba(140, 24, 27, 0.15);
        }

        .card-header, .form-header {
          margin-bottom: 2rem;
        }

        .card-title, .form-title {
          font-family: 'Gilroy-Bold', sans-serif;
          font-size: 1.8rem;
          color: #1a1a1a;
          margin-bottom: 1rem;
          position: relative;
          display: inline-block;
        }

        .card-title::after, .form-title::after {
          content: '';
          position: absolute;
          bottom: -5px;
          left: 0;
          width: 60px;
          height: 3px;
          background: linear-gradient(90deg, #8C181B, #dc3545);
          border-radius: 2px;
        }

        .card-subtitle, .form-subtitle {
          color: #666;
          margin-bottom: 0;
          font-size: 1rem;
          line-height: 1.6;
        }

        .contact-methods {
          margin-top: 2rem;
        }

        .contact-method {
          display: flex;
          align-items: flex-start;
          gap: 1.2rem;
          padding: 1.3rem;
          margin-bottom: 1rem;
          border-radius: 15px;
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
          background: rgba(248, 249, 250, 0.5);
          border: 1px solid transparent;
        }

        .contact-method:last-child {
          margin-bottom: 0;
        }

        .contact-method:hover {
          background: linear-gradient(145deg, rgba(140, 24, 27, 0.05) 0%, rgba(140, 24, 27, 0.02) 100%);
          border-color: rgba(140, 24, 27, 0.1);
          transform: translateX(5px);
          box-shadow: 0 5px 20px rgba(140, 24, 27, 0.08);
        }

        .method-icon {
          width: 50px;
          height: 50px;
          border-radius: 12px;
          display: flex;
          align-items: center;
          justify-content: center;
          color: white;
          flex-shrink: 0;
          box-shadow: 0 4px 15px rgba(0, 0, 0, 0.15);
          transition: all 0.3s ease;
        }

        .contact-method:hover .method-icon {
          transform: scale(1.1) rotate(5deg);
          box-shadow: 0 6px 20px rgba(0, 0, 0, 0.25);
        }

        .phone-icon { 
          background: linear-gradient(135deg, #28a745 0%, #20c997 100%);
        }
        .email-icon { 
          background: linear-gradient(135deg, #007bff 0%, #6f42c1 100%);
        }
        .location-icon { 
          background: linear-gradient(135deg, #dc3545 0%, #fd7e14 100%);
        }
        .chat-icon { 
          background: linear-gradient(135deg, #8C181B 0%, #dc3545 100%);
        }

        .method-content h5 {
          font-family: 'Gilroy-SemiBold', sans-serif;
          font-size: 1.15rem;
          color: #1a1a1a;
          margin-bottom: 0.6rem;
        }

        .method-content p {
          color: #333;
          margin-bottom: 0.4rem;
          font-size: 1rem;
          line-height: 1.5;
        }

        .method-content small {
          color: #666;
          font-size: 0.88rem;
        }

        .social-section {
          margin-top: 2rem;
          padding-top: 2rem;
          border-top: 2px solid rgba(140, 24, 27, 0.1);
        }

        .social-section h5 {
          font-family: 'Gilroy-SemiBold', sans-serif;
          color: #1a1a1a;
          margin-bottom: 1.2rem;
          font-size: 1.1rem;
        }

        .social-links {
          display: flex;
          gap: 1.2rem;
        }

        .social-link {
          width: 45px;
          height: 45px;
          border-radius: 12px;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
          border: 2px solid #e9ecef;
          background: white;
          position: relative;
          overflow: hidden;
        }

        .social-link::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: linear-gradient(135deg, #8C181B, #dc3545);
          opacity: 0;
          transition: opacity 0.3s ease;
        }

        .social-link img {
          position: relative;
          z-index: 2;
        }

        .social-link:hover {
          transform: translateY(-3px) scale(1.05);
          box-shadow: 0 8px 25px rgba(140, 24, 27, 0.2);
        }

        .social-link.facebook:hover { 
          border-color: #1877f2; 
          background: #1877f2; 
        }
        .social-link.instagram:hover { 
          border-color: #e4405f; 
          background: linear-gradient(135deg, #f09433 0%, #e6683c 25%, #dc2743 50%, #cc2366 75%, #bc1888 100%);
        }
        .social-link.linkedin:hover { 
          border-color: #0077b5; 
          background: #0077b5; 
        }

        /* Form Styles */
        .contact-form {
          margin-top: 2rem;
        }

        .form-group {
          margin-bottom: 1.5rem;
        }

        .form-label {
          font-family: 'Gilroy-SemiBold', sans-serif;
          color: #1a1a1a;
          margin-bottom: 0.7rem;
          display: block;
          font-size: 1rem;
        }

        .form-control {
          border: 2px solid #e9ecef;
          border-radius: 12px;
          padding: 1rem 1.2rem;
          font-size: 0.98rem;
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
          background: #f8f9fa;
          width: 100%;
          font-family: 'Gilroy-Regular', sans-serif;
        }

        .form-control:focus {
          border-color: #8C181B;
          box-shadow: 0 0 0 4px rgba(140, 24, 27, 0.08);
          background: white;
          outline: none;
          transform: translateY(-2px);
        }

        .form-control::placeholder {
          color: #adb5bd;
        }

        textarea.form-control {
          resize: vertical;
          min-height: 140px;
        }

        select.form-control {
          cursor: pointer;
          appearance: none;
          background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%238C181B' d='M10.293 3.293L6 7.586 1.707 3.293A1 1 0 00.293 4.707l5 5a1 1 0 001.414 0l5-5a1 1 0 10-1.414-1.414z'/%3E%3C/svg%3E");
          background-repeat: no-repeat;
          background-position: right 1rem center;
          padding-right: 3rem;
        }

        .btn-primary {
          background: linear-gradient(135deg, #8C181B 0%, #a01b1f 100%);
          border: none;
          padding: 1rem 2.5rem;
          font-family: 'Gilroy-SemiBold', sans-serif;
          font-size: 1.05rem;
          border-radius: 12px;
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
          position: relative;
          overflow: hidden;
          box-shadow: 0 4px 15px rgba(140, 24, 27, 0.2);
        }

        .btn-primary::before {
          content: '';
          position: absolute;
          top: 0;
          left: -100%;
          width: 100%;
          height: 100%;
          background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.2), transparent);
          transition: left 0.5s;
        }

        .btn-primary:hover::before {
          left: 100%;
        }

        .btn-primary:hover:not(:disabled) {
          background: linear-gradient(135deg, #7a1719 0%, #8C181B 100%);
          transform: translateY(-2px);
          box-shadow: 0 8px 25px rgba(140, 24, 27, 0.3);
        }

        .btn-primary:active:not(:disabled) {
          transform: translateY(0);
          box-shadow: 0 4px 15px rgba(140, 24, 27, 0.2);
        }

        .btn-primary:disabled {
          background: linear-gradient(135deg, #8C181B 0%, #a01b1f 100%);
          opacity: 0.7;
          cursor: not-allowed;
        }

        .spinner-border {
          width: 1rem;
          height: 1rem;
          border-width: 2px;
        }

        /* CTA Section */
        .cta-section {
          padding: 80px 0;
          background: linear-gradient(135deg, #8C181B 0%, #a01b1f 50%, #8C181B 100%);
          color: white;
          position: relative;
          overflow: hidden;
        }

        .cta-section::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='0.05'%3E%3Ccircle cx='30' cy='30' r='2'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E");
          animation: backgroundMove 20s linear infinite;
        }

        .cta-section::after {
          content: '';
          position: absolute;
          top: -50%;
          right: -10%;
          width: 500px;
          height: 500px;
          background: radial-gradient(circle, rgba(255, 255, 255, 0.1) 0%, transparent 70%);
          border-radius: 50%;
        }

        @keyframes backgroundMove {
          0% { transform: translateX(0) translateY(0); }
          100% { transform: translateX(-60px) translateY(-60px); }
        }

        .cta-title {
          font-family: 'Gilroy-Bold', sans-serif;
          font-size: 2.5rem;
          margin-bottom: 1.2rem;
          position: relative;
          z-index: 2;
          text-shadow: 0 2px 10px rgba(0, 0, 0, 0.15);
          letter-spacing: -0.5px;
        }

        .cta-subtitle {
          font-size: 1.2rem;
          margin-bottom: 2.5rem;
          opacity: 0.95;
          position: relative;
          z-index: 2;
          line-height: 1.7;
          max-width: 600px;
          margin-left: auto;
          margin-right: auto;
        }

        .cta-buttons {
          display: flex;
          justify-content: center;
          align-items: center;
          gap: 1.5rem;
          flex-wrap: wrap;
          position: relative;
          z-index: 2;
        }

        .cta-buttons .btn {
          margin: 0.5rem;
          min-width: 200px;
          font-weight: 600;
          position: relative;
          overflow: hidden;
          font-size: 1.1rem;
        }

        .cta-buttons .btn span {
          position: relative;
          z-index: 2;
        }

        .cta-section .btn-primary {
          background-color: white;
          color: #8C181B;
          border: 2px solid white;
          padding: 14px 35px;
          font-size: 1.1rem;
          border-radius: 12px;
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
          box-shadow: 0 6px 20px rgba(255, 255, 255, 0.25);
        }

        .cta-section .btn-primary::before {
          background: linear-gradient(90deg, transparent, rgba(140, 24, 27, 0.1), transparent);
        }

        .cta-section .btn-primary:hover {
          background-color: transparent;
          color: white;
          border-color: white;
          transform: translateY(-3px);
          box-shadow: 0 8px 30px rgba(255, 255, 255, 0.35);
        }

        .btn-outline-primary.btn-lg {
          color: white;
          border-color: white;
          background-color: rgba(255, 255, 255, 0.1);
          padding: 14px 35px;
          font-size: 1.1rem;
          border-radius: 12px;
          border-width: 2px;
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
          backdrop-filter: blur(10px);
          box-shadow: 0 6px 20px rgba(0, 0, 0, 0.1);
        }

        .btn-outline-primary.btn-lg:hover {
          background-color: white;
          color: #8C181B;
          transform: translateY(-3px);
          box-shadow: 0 8px 30px rgba(255, 255, 255, 0.35);
          border-color: white;
        }

        /* Animations */
        @keyframes float {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-20px); }
        }

        @keyframes fadeInUp {
          from {
            opacity: 0;
            transform: translateY(30px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes pulse {
          0%, 100% { 
            transform: scale(1);
          }
          50% { 
            transform: scale(1.05);
          }
        }

        @keyframes countGlow {
          0%, 100% {
            text-shadow: 0 2px 5px rgba(0, 0, 0, 0.2);
          }
          50% {
            text-shadow: 0 2px 15px rgba(255, 255, 255, 0.4),
                         0 4px 25px rgba(255, 255, 255, 0.3);
          }
        }

        @keyframes shimmer {
          0% {
            transform: translateX(-100%);
          }
          100% {
            transform: translateX(100%);
          }
        }

        .stat-item::after {
          content: '';
          position: absolute;
          top: 0;
          left: -100%;
          width: 100%;
          height: 100%;
          background: linear-gradient(
            90deg,
            transparent,
            rgba(255, 255, 255, 0.1),
            transparent
          );
          transition: left 0.5s;
        }

        .stat-item.counting::after {
          animation: shimmer 2s ease-in-out;
        }

        .stat-item.counting .stat-number {
          animation: countGlow 2s ease-in-out;
        }

        .contact-info-card {
          animation: fadeInUp 0.6s ease-out;
        }

        .contact-form-card {
          animation: fadeInUp 0.6s ease-out 0.2s both;
        }

        /* Responsive */
        @media (max-width: 768px) {
          .hero-section {
            padding: 40px 0 50px 0;
          }

          .hero-title {
            font-size: 2.2rem;
            margin-bottom: 1.2rem;
          }

          .hero-subtitle {
            font-size: 1.05rem;
          }

          .hero-stats {
            flex-direction: row;
            gap: 1rem;
            margin-top: 1.5rem;
          }

          .stat-item {
            padding: 1rem 1.2rem;
          }

          .stat-number {
            font-size: 2rem;
          }

          .stat-label {
            font-size: 0.85rem;
          }

          .contact-section {
            padding: 50px 0;
          }

          .contact-info-card, .contact-form-card {
            padding: 2rem;
            margin-bottom: 2rem;
          }

          .card-title, .form-title {
            font-size: 1.5rem;
          }

          .contact-method {
            padding: 1rem;
          }

          .method-icon {
            width: 45px;
            height: 45px;
          }

          .method-content h5 {
            font-size: 1.05rem;
          }

          .cta-section {
            padding: 60px 0;
          }

          .cta-title {
            font-size: 2rem;
          }

          .cta-subtitle {
            font-size: 1.05rem;
          }

          .cta-buttons {
            flex-direction: column;
            gap: 1rem;
          }

          .cta-buttons .btn {
            display: block;
            width: 100%;
            max-width: 320px;
            margin: 0.5rem auto;
            min-width: auto;
          }
        }

        @media (max-width: 576px) {
          .hero-title {
            font-size: 1.8rem;
          }

          .hero-stats {
            flex-direction: column;
            gap: 0.8rem;
          }

          .stat-item {
            padding: 1rem;
          }

          .contact-info-card, .contact-form-card {
            padding: 1.5rem;
          }

          .social-links {
            justify-content: center;
          }

          .btn-primary,
          .cta-section .btn-primary,
          .btn-outline-primary.btn-lg {
            padding: 12px 25px;
            font-size: 1rem;
          }
        }
      `}</style>
    </div>
  );
}

export default ContactUs;
