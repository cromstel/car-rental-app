'use client';

import Image from 'next/image';
import type { ComponentProps } from 'react';
import { useTheme } from '@/context/ThemeContext';

export const LogoIcon = ({
  className,
  size = 32,
  variant = 'auto',
  ...props
}: Omit<ComponentProps<typeof Image>, 'src' | 'alt' | 'width' | 'height'> & {
  className?: string;
  size?: number;
  variant?: 'light' | 'dark' | 'auto';
}) => {
  const { theme } = useTheme();
  let logoSrc =
    theme === 'dark' ? '/assets/logo/app_logo_dark.avif' : '/assets/logo/app_logo_light.avif';
  if (variant === 'dark') logoSrc = '/assets/logo/app_logo_dark.avif';
  if (variant === 'light') logoSrc = '/assets/logo/app_logo_light.avif';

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
