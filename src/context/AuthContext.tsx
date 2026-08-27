'use client';

import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import type { VerificationStatus } from '@/types/customer';
import type { UserRole } from '@/types/user';

/**
 * AuthContext — IMPLEMENT.md §2. Client-side session/verification-status
 * convenience only. It is NEVER the source of authorization truth: every
 * route handler and Server Component independently re-checks the session
 * server-side via Better Auth (IMPLEMENT.md §12, CVE-2025-29927). This
 * context exists so client components (forms, nav, the booking flow) can
 * read "am I logged in / verified" without prop-drilling, not to gate
 * access to anything sensitive.
 */

export type AuthSessionUser =
  | {
      kind: 'customer';
      id: string;
      fullName: string;
      email: string;
      accountType: 'INDIVIDUAL' | 'CORPORATE';
      verificationStatus: VerificationStatus;
      mfaEnabled: boolean;
    }
  | {
      kind: 'staff';
      id: string;
      fullName: string;
      email: string;
      role: UserRole;
      branchId: string | null;
    };

type AuthContextValue = {
  user: AuthSessionUser | null;
  setUser: (user: AuthSessionUser | null) => void;
  isAuthenticated: boolean;
  isVerifiedCustomer: boolean;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider = ({
  children,
  initialUser = null,
}: {
  children: ReactNode;
  initialUser?: AuthSessionUser | null;
}) => {
  const [user, setUser] = useState<AuthSessionUser | null>(initialUser);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      setUser,
      isAuthenticated: user !== null,
      isVerifiedCustomer: user?.kind === 'customer' && user.verificationStatus === 'VERIFIED',
    }),
    [user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
};
