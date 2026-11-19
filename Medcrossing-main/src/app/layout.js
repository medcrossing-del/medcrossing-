"use client";
import "./tailwind.css";
import "../styles/bootstrap-custom.scss";
import "./globals.scss";
import "../sass/main.scss";
import "../sass/sass_global.css";
import { Inter, Roboto } from "next/font/google";
import { usePathname } from 'next/navigation';
import { SpeedInsights } from "@vercel/speed-insights/next";
import { Analytics } from "@vercel/analytics/next";
import { useEffect, useState, useRef, lazy, Suspense, useMemo } from 'react';
import Navbar from "../components/Navbar/Navbar";
import Footer from "../components/Footer/Footer";
import { NotificationProvider } from "../contexts/NotificationContext";
import { GlobalLoadingProvider } from "../contexts/GlobalLoadingContext";
import { AuthProvider } from "../context/AuthContext";
import NotificationContainer from "../components/NotificationContainer/NotificationContainer";

// Lazy load heavy components for better performance
const MedCrossingAI = lazy(() => import("../components/MedCrossingAI/MedCrossingAI"));
const ChatbotButton = lazy(() => import("../components/ChatbotButton/ChatbotButton"));

// Optimize font loading with display swap for better performance
const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  preload: true,
  variable: '--font-inter',
});

const roboto = Roboto({
  weight: ['300', '400', '500', '700'],
  subsets: ['latin'],
  display: 'swap',
  preload: true,
  variable: '--font-roboto',
});

const DASHBOARD_PATHS = new Set([
  '/home',
  '/patient-dashboard',
  '/doctor-dashboard',
  '/admin-dashboard',
  '/payment',
]);

export default function RootLayout({ children }) {
  const pathname = usePathname();
  const isDashboardRoute = DASHBOARD_PATHS.has(pathname ?? '');
  const [isHydrated, setIsHydrated] = useState(false);
  const [isChatbotOpen, setIsChatbotOpen] = useState(false);
  const chatRef = useRef(null);

  // Handle click outside to close chat
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (chatRef.current && !chatRef.current.contains(event.target)) {
        setIsChatbotOpen(false);
      }
    };

    if (isChatbotOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isChatbotOpen]);

  // Toggle chat function
  const toggleChat = () => {
    setIsChatbotOpen(!isChatbotOpen);
  };

  useEffect(() => {
    setIsHydrated(true);
  }, []);

  // Don't show chatbot on admin pages, doctor dashboard, or login/signup pages
  const shouldShowChatbot = useMemo(() => (
    !pathname?.includes('/admin') &&
    !pathname?.includes('/doctor-dashboard') &&
    !pathname?.includes('/login') &&
    !pathname?.includes('/signup')
  ), [pathname]);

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
    <html lang="en">
      <head>
        {/* Primary Meta Tags */}
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>MedCrossing - Your Trusted Healthcare Platform | Online Doctor Appointments</title>
        <meta name="title" content="MedCrossing - Your Trusted Healthcare Platform | Online Doctor Appointments" />
        <meta name="description" content="MedCrossing is a comprehensive healthcare platform offering online doctor appointments, medical consultations, health monitoring, and expert medical advice. Find qualified doctors, book appointments, and manage your health records easily." />
        <meta name="keywords" content="healthcare, online doctor, medical consultation, book appointment, health monitoring, telemedicine, doctors near me, medical advice, health records, EMR, patient care, medical services, online healthcare, doctor appointment booking" />
        <meta name="author" content="MedCrossing" />
        <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" />
        <link rel="canonical" href="https://medcrossing.com" />
        
        {/* Open Graph / Facebook */}
        <meta property="og:type" content="website" />
        <meta property="og:url" content="https://medcrossing.com" />
        <meta property="og:title" content="MedCrossing - Your Trusted Healthcare Platform | Online Doctor Appointments" />
        <meta property="og:description" content="MedCrossing is a comprehensive healthcare platform offering online doctor appointments, medical consultations, health monitoring, and expert medical advice. Find qualified doctors and manage your health records easily." />
        <meta property="og:image" content="https://medcrossing.com/images/medcrossing-og-image.png" />
        <meta property="og:site_name" content="MedCrossing" />
        <meta property="og:locale" content="en_US" />
        
        {/* Twitter */}
        <meta property="twitter:card" content="summary_large_image" />
        <meta property="twitter:url" content="https://medcrossing.com" />
        <meta property="twitter:title" content="MedCrossing - Your Trusted Healthcare Platform | Online Doctor Appointments" />
        <meta property="twitter:description" content="MedCrossing is a comprehensive healthcare platform offering online doctor appointments, medical consultations, health monitoring, and expert medical advice." />
        <meta property="twitter:image" content="https://medcrossing.com/images/medcrossing-twitter-image.png" />
        
        {/* Additional SEO Meta Tags */}
        <meta name="format-detection" content="telephone=no" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="theme-color" content="#ffffff" />
        
        {/* Favicon */}
        <link rel="icon" href="/favicon.ico" />
        <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
        <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
        <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png" />
        <link rel="manifest" href="/manifest.json" />
        
        {/* Preconnect to external resources */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="preconnect" href="https://firebasestorage.googleapis.com" />
        <link rel="dns-prefetch" href="https://lottie.host" />
        
        {/* JSON-LD Structured Data */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "MedicalOrganization",
              "name": "MedCrossing",
              "description": "Comprehensive healthcare platform offering online doctor appointments, medical consultations, and health monitoring services",
              "url": "https://medcrossing.com",
              "logo": "https://medcrossing.com/images/loginlogo.svg",
              "image": "https://medcrossing.com/images/medcrossing-og-image.png",
              "medicalSpecialty": [
                "GeneralPractice",
                "Cardiology",
                "Dermatology",
                "Pediatrics",
                "Orthopedics"
              ],
              "address": {
                "@type": "PostalAddress",
                "addressCountry": "US"
              },
              "contactPoint": {
                "@type": "ContactPoint",
                "contactType": "customer service",
                "availableLanguage": ["English"]
              },
              "sameAs": [
                "https://www.facebook.com/medcrossing",
                "https://www.instagram.com/medcrossing",
                "https://www.linkedin.com/company/medcrossing"
              ]
            })
          }}
        />
        
        {/* WebSite Schema */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "WebSite",
              "name": "MedCrossing",
              "url": "https://medcrossing.com",
              "potentialAction": {
                "@type": "SearchAction",
                "target": "https://medcrossing.com/find-doctor?q={search_term_string}",
                "query-input": "required name=search_term_string"
              }
            })
          }}
        />
      </head>
      <body style={{ fontFamily: 'Gilroy ' }}>
        <AuthProvider>
          <NotificationProvider>
            <GlobalLoadingProvider>

              
              {!isDashboardRoute && <Navbar />}
              {children}
              {!isDashboardRoute && <Footer />}
              <NotificationContainer />
              <SpeedInsights />
              <Analytics />

            {/* MedCrossing AI Chatbot - Show on all pages except admin and auth */}
            {shouldShowChatbot && isHydrated && (
              <Suspense fallback={null}>
                <div ref={chatRef}>
                  <MedCrossingAI
                    isOpen={isChatbotOpen}
                    onClose={() => setIsChatbotOpen(false)}
                    styles={styles}
                  />
                </div>
                <ChatbotButton
                  onClick={toggleChat}
                  styles={styles}
                />
              </Suspense>
            )}


            </GlobalLoadingProvider>
          </NotificationProvider>
        </AuthProvider>
      </body>
    </html>
  );
}