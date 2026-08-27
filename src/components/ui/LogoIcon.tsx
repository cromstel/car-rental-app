import Image from 'next/image';
import type { ComponentProps } from 'react';

import logoIcon from '../../../brand/logo-icon.svg';

/**
 * BRANDING.md §2 / IMPLEMENT.md §15 — the icon mark alone (favicon, app
 * icon, anywhere the mark stands alone). Import the SVG once here and
 * reuse this component everywhere rather than re-exporting the file or
 * inlining paths across the codebase.
 */
export const LogoIcon = ({
  className,
  size = 32,
  ...props
}: Omit<ComponentProps<typeof Image>, 'src' | 'alt' | 'width' | 'height'> & {
  className?: string;
  size?: number;
}) => (
  <Image
    src={logoIcon}
    alt="CIT Car Rentals"
    width={size}
    height={size}
    className={className}
    priority
    {...props}
  />
);
