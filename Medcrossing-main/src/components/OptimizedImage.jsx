/**
 * Optimized Image Component for MedCrossing
 * Automatically handles lazy loading, blur placeholders, proper sizing, and prevents CLS
 * Enhanced for better performance and SEO
 */

"use client";
import Image from 'next/image';
import { useState } from 'react';

export default function OptimizedImage({
  src,
  alt = "",
  width,
  height,
  priority = false,
  className = '',
  quality = 85,
  fill = false,
  sizes,
  objectFit = 'cover',
  style = {},
  ...props
}) {
  const [isLoading, setIsLoading] = useState(true);

  // If using fill layout (for responsive containers)
  if (fill) {
    return (
      <div className={`relative ${className}`} style={{ width: '100%', height: '100%', ...style }}>
        <Image
          src={src}
          alt={alt}
          fill
          quality={quality}
          priority={priority}
          loading={priority ? 'eager' : 'lazy'}
          sizes={sizes || "100vw"}
          style={{ objectFit }}
          className={`
            duration-300 ease-in-out
            ${isLoading ? 'scale-105 blur-sm' : 'scale-100 blur-0'}
          `}
          onLoadingComplete={() => setIsLoading(false)}
          {...props}
        />
      </div>
    );
  }

  // Standard layout with explicit dimensions (prevents CLS)
  return (
    <div 
      className={`relative ${className}`} 
      style={{ 
        width: '100%',
        aspectRatio: width && height ? `${width} / ${height}` : undefined,
        maxWidth: width,
        ...style 
      }}
    >
      <Image
        src={src}
        alt={alt}
        width={width}
        height={height}
        quality={quality}
        priority={priority}
        loading={priority ? 'eager' : 'lazy'}
        sizes={sizes}
        style={{
          width: '100%',
          height: 'auto',
          objectFit: objectFit
        }}
        className={`
          duration-300 ease-in-out
          ${isLoading ? 'scale-105 blur-sm' : 'scale-100 blur-0'}
        `}
        onLoadingComplete={() => setIsLoading(false)}
        {...props}
      />
    </div>
  );
}

// Usage examples:
// Standard usage with dimensions (prevents CLS):
// <OptimizedImage 
//   src="/images/doctor.svg" 
//   alt="Doctor" 
//   width={300} 
//   height={300} 
//   priority={false}
// />
//
// Fill container (responsive):
// <OptimizedImage 
//   src="/images/hero.jpg" 
//   alt="Hero" 
//   fill
//   sizes="(max-width: 768px) 100vw, 50vw"
//   priority={true}
// />
