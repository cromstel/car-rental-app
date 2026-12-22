'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { Providers } from '@/providers';
import { DashboardSidebar } from '@/components/layout/DashboardSidebar';
import { CustomerHeader } from '@/components/layout/CustomerHeader';

/**
 * Auth routes (login, register, forgot-password, reset-password, verify)
 * sit under the (customer) group but must NOT render the dashboard shell
 * (sidebar, header, page padding). Next.js composes layouts outward-in, so
 * without this check the parent shell leaks onto every auth page.
 */
const AUTH_PATHS = [
  '/auth/login',
  '/auth/register',
  '/auth/forgot-password',
  '/reset-password',
  '/verify',
];

const isAuthRoute = (pathname: string) =>
  AUTH_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));

export const CustomerLayout = ({ children }: { children: ReactNode }) => {
  const pathname = usePathname();
  const authRoute = isAuthRoute(pathname ?? '');

  return (
    <Providers>
      {authRoute ? (
        // No dashboard shell on auth pages — full-width layout owned by AuthLayout.
        <div className="flex min-h-screen flex-col">{children}</div>
      ) : (
        <div className="flex min-h-screen bg-background">
          <DashboardSidebar portal="customer" />
          <div className="flex-1 flex flex-col min-w-0">
            <CustomerHeader />
            <main className="flex-1 p-8 overflow-y-auto">{children}</main>
          </div>
        </div>
      )}
    </Providers>
  );
};

export default CustomerLayout;
