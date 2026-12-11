'use client';

import Image from 'next/image';
import type { ReactNode } from 'react';

interface HeroSectionProps {
  /** Background image path (e.g., "/assets/images/hero-banner.webp") */
  backgroundImage: string;
  /** Alt text for the background image */
  backgroundAlt: string;
  /** Badge text (optional) */
  badge?: string;
  /** Main heading */
  title: ReactNode;
  /** Subtitle/description */
  description: string;
  /** Additional content below description */
  children?: ReactNode;
  /** Minimum height override */
  minHeight?: string;
  /** Overlay opacity (0-1) */
  overlayOpacity?: number;
  /** Image object fit mode */
  imageFit?: 'cover' | 'contain';
}

/**
 * Reusable hero section with background image, gradient overlays, and content.
 * Used across all non-auth pages for consistent branding.
 */
export const HeroSection = ({
  backgroundImage,
  backgroundAlt,
  badge,
  title,
  description,
  children,
  minHeight = 'relative flex min-h-[600px] w-full items-center overflow-hidden bg-black lg:min-h-[680px]',
  overlayOpacity = 0.25,
  imageFit = 'cover',
}: HeroSectionProps) => (
  <section className={`relative w-full bg-ink text-cloud ${minHeight} overflow-hidden`}>
    {/* Background Image & Overlays */}
    <div className="absolute inset-0 z-0">
      <Image
        src={backgroundImage}
        alt={backgroundAlt}
        fill
        priority
        quality={100}
        sizes="100vw"
        className={`w-full h-full ${imageFit === 'contain' ? 'object-contain' : 'object-cover'} object-center`}
      />
      {/* Dynamic Overlay controlled by overlayOpacity */}
      <div
        className="absolute inset-0 bg-black z-10 pointer-events-none transition-opacity duration-700"
        style={{ opacity: overlayOpacity }}
      />
      <div className="absolute inset-0 bg-gradient-to-r from-black/40 via-black/20 to-transparent z-10 pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/10 z-10 pointer-events-none" />

      {/* Ambient Animated Glow Effects */}
      <div className="absolute -top-32 -left-32 w-96 h-96 bg-gold/20 rounded-full blur-[120px] z-10 pointer-events-none animate-pulse" />
      <div
        className="absolute top-1/2 right-0 w-96 h-96 bg-primary/25 rounded-full blur-[140px] z-10 pointer-events-none animate-pulse"
        style={{ animationDuration: '6s' }}
      />
    </div>

    <div className="relative z-20 mx-auto w-full max-w-[1400px] px-4 pb-24 pt-36 sm:px-6 lg:px-8 lg:pt-40">
      <div className="max-w-3xl space-y-6">
        {badge && (
          <div className="inline-flex items-center gap-2 rounded-full border border-gold/40 bg-ink/60 backdrop-blur-md px-4 py-1.5 text-sm font-medium text-gold shadow-sm">
            <span>{badge}</span>
          </div>
        )}
        <h1 className="font-display text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-bold tracking-tight text-white leading-tight sm:leading-snug drop-shadow-sm break-words">
          {title}
        </h1>
        <p className="text-lg md:text-xl text-gray-200 leading-relaxed max-w-2xl font-normal drop-shadow-sm">
          {description}
        </p>
        {children && <div className="pt-4">{children}</div>}
      </div>
    </div>
  </section>
);
