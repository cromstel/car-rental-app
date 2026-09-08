import Image from 'next/image';
import type { ComponentProps } from 'react';

import logoFull from '../../../brand/logo-full.svg';

/**
 * BRANDING.md §2 / IMPLEMENT.md §15 — icon + wordmark lockup (site header,
 * landing page, printed materials). Minimum width 120px per BRANDING.md §2
 * — below that the ring's stroke weight breaks down.
 */
export const LogoFull = ({
  className,
  width = 160,
  ...props
}: Omit<ComponentProps<typeof Image>, 'src' | 'alt' | 'height'> & { className?: string }) => (
  <Image
    src={logoFull}
    alt="CIT Car Rentals"
    width={width}
    height={Math.round(Number(width) * (64 / 220))}
    className={className}
    style={{ width: 'auto', height: 'auto' }}
    priority
    {...props}
  />
);
