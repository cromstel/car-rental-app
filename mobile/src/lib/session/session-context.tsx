import { createContext, useContext, type ReactNode } from 'react';

/**
 * Session state for the authenticated area gate. Phase 1 stub — always
 * unauthenticated, so (app) never renders yet. Phase 2 replaces the
 * hardcoded value with Better Auth's Expo client session.
 */
type SessionState = {
  status: 'loading' | 'authenticated' | 'unauthenticated';
  customerId: string | null;
};

const SessionContext = createContext<SessionState>({
  status: 'unauthenticated',
  customerId: null,
});

export const SessionProvider = ({ children }: { children: ReactNode }) => (
  <SessionContext.Provider value={{ status: 'unauthenticated', customerId: null }}>
    {children}
  </SessionContext.Provider>
);

export const useSession = () => useContext(SessionContext);
