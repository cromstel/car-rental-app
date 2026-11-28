import type { Metadata } from 'next';
import localFont from 'next/font/local';
import type { ReactNode } from 'react';

import './globals.css';

import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { ScrollToTop } from '@/components/layout/ScrollToTop';
import { Providers } from './providers';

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
    default: 'CIT Car Rentals',
    template: '%s · CIT Car Rentals',
  },
  description:
    'Book verified, GPS-tracked rental vehicles across Ghana — Salon Cars and SUVs, transparent GHS pricing, and 24/7 support.',
};

const RootLayout = ({ children }: { children: ReactNode }) => (
  <html lang="en" className={`${spaceGrotesk.variable} ${inter.variable} ${jetbrainsMono.variable}`} suppressHydrationWarning>
    <body className="antialiased flex min-h-screen flex-col">
      <Providers>
        <Header />
        <div className="flex-1">{children}</div>
        <Footer />
        <ScrollToTop />
      </Providers>
    </body>
  </html>
);

export default RootLayout;
