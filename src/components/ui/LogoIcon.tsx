'use client';

import Image from 'next/image';
import type { ComponentProps } from 'react';
import { useTheme } from '@/context/ThemeContext';

export const LogoIcon = ({
  className,
  size = 32,
  variant = 'auto',
  style,
  ...props
}: Omit<ComponentProps<typeof Image>, 'src' | 'alt' | 'width' | 'height'> & {
  className?: string;
  size?: number;
  variant?: 'light' | 'dark' | 'auto';
}) => {
  const { theme, mounted } = useTheme();
  let logoSrc = '/assets/logo/citg-light-theme-app-logo.webp';
  if (mounted) {
    logoSrc =
      theme === 'dark'
        ? '/assets/logo/citg-dark-theme-app-logo.webp'
        : '/assets/logo/citg-light-theme-app-logo.webp';
  }
  if (variant === 'dark') logoSrc = '/assets/logo/citg-dark-theme-app-logo.webp';
  if (variant === 'light') logoSrc = '/assets/logo/citg-light-theme-app-logo.webp';

  return (
    <Image
      src={logoSrc}
      alt="CIT Car Rentals"
      width={size}
      height={size}
      className={className}
      style={{ width: 'auto', height: 'auto', ...style }}
      priority
      {...props}
    />
  );
};
