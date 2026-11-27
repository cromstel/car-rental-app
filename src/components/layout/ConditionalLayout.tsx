'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';

/**
 * Conditionally renders Header and Footer only on non-authentication pages.
 * Auth routes (/login, /register, /forgot-password, /reset-password, /admin/login, /admin/mfa-setup)
 * run full screen without global headers/footers.
 */
export const ConditionalLayout = ({ children }: { children: ReactNode }) => {
  const pathname = usePathname() || '';

  const isAuthRoute =
    pathname.startsWith('/login') ||
    pathname.startsWith('/register') ||
    pathname.startsWith('/forgot-password') ||
    pathname.startsWith('/reset-password') ||
    pathname.startsWith('/admin/login') ||
    pathname.startsWith('/admin/mfa-setup') ||
    pathname.startsWith('/admin/unauthorized');

  if (isAuthRoute) {
    return <>{children}</>;
  }

  return (
    <>
      <Header />
      <div className="flex-1">{children}</div>
      <Footer />
    </>
  );
};
