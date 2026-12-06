'use client';

import Image from 'next/image';
import { useState, useEffect, type ComponentProps } from 'react';
import { useTheme } from '@/context/ThemeContext';

export const LogoFull = ({
  className,
  width = 160,
  variant = 'auto',
  ...props
}: Omit<ComponentProps<typeof Image>, 'src' | 'alt' | 'height'> & {
  className?: string;
  variant?: 'light' | 'dark' | 'auto';
}) => {
  const { theme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  let logoSrc =
    !mounted || theme === 'dark' ? '/assets/logo/app_logo_dark.avif' : '/assets/logo/app_logo_light.avif';
  if (variant === 'dark') logoSrc = '/assets/logo/app_logo_dark.avif';
  if (variant === 'light') logoSrc = '/assets/logo/app_logo_light.avif';

  const height = Math.round(Number(width) * (64 / 220));

  return (
    <Image
      src={logoSrc}
      alt="CIT Car Rental Service"
      width={width}
      height={height}
      style={{ width: 'auto', height: 'auto' }}
      className={className}
      priority
      {...props}
    />
  );
};
