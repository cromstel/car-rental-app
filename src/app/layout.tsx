import type { Metadata } from 'next';
import localFont from 'next/font/local';
import type { ReactNode } from 'react';

import { WebVitals } from '@/components/web-vitals/WebVitals';

import './globals.css';

/**
 * BRANDING.md §4 / IMPLEMENT.md §15 — Space Grotesk (display) + Inter
 * (body) + JetBrains Mono (codes), self-hosted and optimized by
 * `next/font`, so there is no render-blocking font request and no
 * layout shift (a direct LCP/CLS budget contributor, BRANDING.md §7).
 */
const spaceGrotesk = localFont({
  src: './fonts/space-grotesk-latin-wght-normal.woff2',
  weight: '300 700',
  variable: '--font-space-grotesk',
  display: 'swap',
  fallback: ['ui-sans-serif', 'system-ui', 'sans-serif'],
});

const inter = localFont({
  src: './fonts/inter-latin-wght-normal.woff2',
  weight: '100 900',
  variable: '--font-inter',
  display: 'swap',
  fallback: ['ui-sans-serif', 'system-ui', 'sans-serif'],
});

const jetbrainsMono = localFont({
  src: './fonts/jetbrains-mono-latin-wght-normal.woff2',
  weight: '400 500',
  variable: '--font-jetbrains-mono',
  display: 'swap',
  fallback: ['ui-monospace', 'monospace'],
});

export const metadata: Metadata = {
  title: {
    default: 'CIT Car Rental Service',
    template: '%s · CIT Car Rental Service',
  },
  description:
    'Book verified, GPS-tracked rental vehicles across Ghana — Salon Cars and SUVs, transparent GHS pricing, and 24/7 support.',
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/favicon-32.png', type: 'image/png', sizes: '32x32' },
    ],
    apple: [
      { url: '/favicon-180.png', sizes: '180x180', type: 'image/png' },
    ],
  },
};

const RootLayout = ({ children }: { children: ReactNode }) => (
  <html
    lang="en"
    className={`${spaceGrotesk.variable} ${inter.variable} ${jetbrainsMono.variable}`}
    suppressHydrationWarning
  >
    <body className="antialiased flex min-h-screen flex-col" suppressHydrationWarning>
      <WebVitals />
      {children}
    </body>
  </html>
);

export default RootLayout;
