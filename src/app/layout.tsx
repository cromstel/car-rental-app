import type { Metadata } from 'next';
import localFont from 'next/font/local';
import type { ReactNode } from 'react';

import './globals.css';

import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { Providers } from './providers';

/**
 * BRANDING.md §4 / IMPLEMENT.md §15 — Space Grotesk (display) + Inter
 * (body), self-hosted and optimized by `next/font`, so there is no
 * render-blocking font request and no layout shift (a direct LCP/CLS
 * budget contributor, BRANDING.md §7).
 *
 * DEVIATION FROM IMPLEMENT.md §15, flagged per AGENT.md §7: §15 specifies
 * `next/font/google`, which downloads the font files from Google at BUILD
 * time. These are the same two typefaces, same weights, same CSS variable
 * names — but the files are vendored into the repo (from the
 * `@fontsource-variable/*` npm packages) and loaded with
 * `next/font/local`. Three reasons this is the better call for this
 * project, not merely a workaround:
 *
 *   1. The build no longer needs network access to fonts.googleapis.com,
 *      so it works in CI, in restricted networks, and offline. That is
 *      what blocked `npm run build` from ever completing during
 *      development (see PROGRESS.md).
 *   2. No end-user request to Google. The app handles Ghanaian customers'
 *      ID documents and live GPS location under the Data Protection Act,
 *      2012 (Act 843) — not leaking every visitor's IP to a third party
 *      for a font is consistent with the §15 compliance review.
 *   3. The exact font version is pinned in the repo rather than being
 *      whatever Google serves that day.
 *
 * Variable fonts, so one file per family covers the whole weight range.
 * To revert to §15 as literally written, swap these two declarations back
 * to `Space_Grotesk(...)`/`Inter(...)` from `next/font/google` and delete
 * `src/app/fonts/` — nothing else references them.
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
    <body className="antialiased flex min-h-screen flex-col">
      <Providers>
        <Header />
        <div className="flex-1">{children}</div>
        <Footer />
      </Providers>
    </body>
  </html>
);

export default RootLayout;
