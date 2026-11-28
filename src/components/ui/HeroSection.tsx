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
  title: string;
  /** Subtitle/description */
  description: string;
  /** Additional content below description */
  children?: ReactNode;
  /** Minimum height override */
  minHeight?: string;
  /** Overlay opacity (0-1) */
  overlayOpacity?: number;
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
  minHeight = 'py-24 md:py-32 lg:py-40',
  overlayOpacity = 0.4,
}: HeroSectionProps) => (
  <section className={`relative w-full bg-ink text-cloud ${minHeight} overflow-hidden`}>
    {/* Background Image & Overlays */}
    <div className="absolute inset-0 z-0">
      <Image
        src={backgroundImage}
        alt={backgroundAlt}
        fill
        priority
        className={`object-cover object-center opacity-${overlayOpacity * 100}`}
      />
      <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/70 to-ink/40 z-10" />
      <div className="absolute inset-0 bg-gradient-to-t from-ink via-transparent to-black/30 z-10" />
    </div>

    <div className="relative z-20 max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl space-y-6">
        {badge && (
          <div className="inline-flex items-center gap-2 rounded-full border border-gold/40 bg-ink/60 backdrop-blur-md px-4 py-1.5 text-sm font-medium text-gold shadow-sm">
            <span>{badge}</span>
          </div>
        )}
        <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-white leading-tight drop-shadow-sm">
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
