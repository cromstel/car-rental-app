import type { Metadata } from 'next';
import { Inter, Space_Grotesk } from 'next/font/google';
import type { ReactNode } from 'react';

import './globals.css';
import { Providers } from './providers';

// BRANDING.md §4 / IMPLEMENT.md §15 — loaded via next/font/google (not a
// CDN <link> tag) for automatic subsetting and no render-blocking font
// request, which is also a direct LCP-budget contributor (BRANDING.md §7).
const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-space-grotesk',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'CIT Car Rentals',
    template: '%s · CIT Car Rentals',
  },
  description:
    'Book verified, GPS-tracked rental vehicles across Ghana — Salon Cars and SUVs, transparent GHS pricing, and 24/7 support.',
};

const RootLayout = ({ children }: { children: ReactNode }) => (
  <html lang="en" className={`${spaceGrotesk.variable} ${inter.variable}`} suppressHydrationWarning>
    <body className="antialiased">
      <Providers>{children}</Providers>
    </body>
  </html>
);

export default RootLayout;
