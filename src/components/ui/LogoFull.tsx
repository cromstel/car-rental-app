'use client';

import Image from 'next/image';
import type { ComponentProps } from 'react';
import { useTheme } from '@/context/ThemeContext';

/**
 * BRANDING.md §2 / IMPLEMENT.md §15 — icon + wordmark lockup (site header,
 * landing page, printed materials). Minimum width 120px per BRANDING.md §2
 * — below that the ring's stroke weight breaks down. Uses theme-specific logos.
 */
export const LogoFull = ({
  className,
  width = 160,
  ...props
}: Omit<ComponentProps<typeof Image>, 'src' | 'alt' | 'height'> & { className?: string }) => {
  const { theme } = useTheme();
  const logoSrc = theme === 'dark' ? '/assets/logo/app_logo_dark.avif' : '/assets/logo/app_logo_light.avif';
  const height = Math.round(Number(width) * (64 / 220));

  return (
    <Image
      src={logoSrc}
      alt="CIT Car Rentals"
      width={width}
      height={height}
      className={className}
      style={{ width: 'auto', height: 'auto' }}
      priority
    />
  );
};
