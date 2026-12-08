'use client';

import { useState, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from '@/components/ui/sonner';
import { AuthProvider, type AuthSessionUser } from '@/context/AuthContext';
import { BookingProvider } from '@/context/BookingContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { LanguageProvider } from '@/context/LanguageContext';

/**
 * Client-side provider tree, mounted once from the root layout. Kept as a
 * single "use client" boundary so the rest of app/layout.tsx can stay a
 * Server Component (IMPLEMENT.md §1 — Server Components by default).
 */
export const Providers = ({
  children,
  initialUser = null,
}: {
  children: ReactNode;
  initialUser?: AuthSessionUser | null;
}) => {
  // One QueryClient per browser session, not per render (TanStack Query
  // docs pattern for the App Router) — IMPLEMENT.md §10 tunes per-query
  // staleTime/gcTime in the hooks themselves.
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000,
            retry: 1,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider initialUser={initialUser}>
        <BookingProvider>
          <ThemeProvider>
            <LanguageProvider>
              {children}
              <Toaster />
            </LanguageProvider>
          </ThemeProvider>
        </BookingProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
};
