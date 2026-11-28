import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

import { customerAuth } from '@/lib/auth/customer';

/**
 * Server-side session gate for the CUSTOMER realm — the counterpart to
 * lib/auth/require-staff-session.ts, and held to the same rule
 * (IMPLEMENT.md §12, CVE-2025-29927): `proxy.ts` is a first-pass filter
 * only, so every route handler and Server Component that touches a
 * customer's own data re-checks the session here against Better Auth
 * rather than trusting anything the client sent.
 *
 * Note what this deliberately does NOT check: identity-verification
 * status. "Is this a logged-in customer" and "is this customer allowed to
 * book" are different questions with different answers — a PENDING
 * customer can legitimately sign in, browse and see their own bookings,
 * they just can't complete one. That second question lives in
 * lib/booking/eligibility.ts, where it is unit-tested; conflating the two
 * here would scatter the booking rules across the auth layer.
 */
export type CustomerSessionUser = {
  id: string;
  fullName: string;
  email: string;
  accountType: 'INDIVIDUAL' | 'CORPORATE';
  verificationStatus: string;
};

export const getCustomerSession = async (): Promise<CustomerSessionUser | null> => {
  const session = await customerAuth.api.getSession({ headers: await headers() });
  if (!session?.user) return null;
  const { user } = session;
  return {
    id: user.id,
    fullName: user.name,
    email: user.email,
    accountType: (user as unknown as { accountType: 'INDIVIDUAL' | 'CORPORATE' }).accountType,
    verificationStatus: (user as unknown as { verificationStatus: string }).verificationStatus,
  };
};

/** Require a signed-in customer; redirect to the customer login otherwise. */
export const requireCustomerSession = async (): Promise<CustomerSessionUser> => {
  const user = await getCustomerSession();
  if (!user) redirect('/auth/login');
  return user;
};

/**
 * API-route variant: returns null instead of redirecting, so a handler can
 * answer 401 with a JSON body. A `redirect()` from a fetch-driven API call
 * surfaces to the client as an opaque 307 to an HTML page, which is
 * useless to a form trying to show an error.
 */
export const getCustomerSessionOrNull = getCustomerSession;
