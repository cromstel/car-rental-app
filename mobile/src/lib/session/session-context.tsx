import { createContext, useContext, useMemo, type ReactNode } from 'react';

import { customerAuthClient } from '@/lib/auth/client';

/**
 * Session state for the authenticated area gate. Thin adapter over Better
 * Auth's own useSession() (data/isPending/error) — kept as this simpler
 * {status, customerId} shape since that's what index.tsx and (app)/
 * _layout.tsx were already written against from Phase 1's stub, and there
 * is no reason for every screen to know Better Auth's own response shape.
 */
type SessionState = {
  status: 'loading' | 'authenticated' | 'unauthenticated';
  customerId: string | null;
};

const SessionContext = createContext<SessionState>({
  status: 'loading',
  customerId: null,
});

export const SessionProvider = ({ children }: { children: ReactNode }) => {
  const { data, isPending } = customerAuthClient.useSession();

  const value = useMemo<SessionState>(() => {
    if (isPending) return { status: 'loading', customerId: null };
    if (!data) return { status: 'unauthenticated', customerId: null };
    return { status: 'authenticated', customerId: data.user.id };
  }, [data, isPending]);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
};

export const useSession = () => useContext(SessionContext);
