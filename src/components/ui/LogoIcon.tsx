'use client';

import Image from 'next/image';
import type { ComponentProps } from 'react';
import { useTheme } from '@/context/ThemeContext';

/**
 * BRANDING.md §2 / IMPLEMENT.md §15 — the icon mark alone (favicon, app
 * icon, anywhere the mark stands alone). Uses theme-specific logos.
 */
export const LogoIcon = ({
  className,
  size = 32,
  ...props
}: Omit<ComponentProps<typeof Image>, 'src' | 'alt' | 'width' | 'height'> & {
  className?: string;
  size?: number;
}) => {
  const { theme } = useTheme();
  const logoSrc = theme === 'dark' ? '/assets/logo/app_logo_dark.avif' : '/assets/logo/app_logo_light.avif';

  return (
    <Image
      src={logoSrc}
      alt="CIT Car Rentals"
      width={size}
      height={size}
      className={className}
      style={{ width: 'auto', height: 'auto' }}
      priority
      {...props}
    />
  );
};
