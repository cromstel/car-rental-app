import { AuthenticationError, ErrorCode } from '@/lib/errors';

import { getCustomerSession, type CustomerSessionUser } from './require-customer-session';

/**
 * API-route variant of the customer session gate — the customer-realm
 * counterpart to `requireApiStaffSession` (lib/auth/api-staff-session.ts).
 *
 * `requireCustomerSession` REDIRECTS to /auth/login, which in a Route
 * Handler becomes a 307 to an HTML page. The client `fetch()` follows it,
 * gets 200 + `text/html`, and `.json()` throws
 * `Unexpected token '<', "<!DOCTYPE "... is not valid JSON` — the caller
 * cannot tell "signed out" from "server broken".
 *
 * This throws an `AppError` instead, so the route's
 * `handleApiError(error)` returns a 401 JSON envelope.
 */
export const requireApiCustomerSession = async (): Promise<CustomerSessionUser> => {
  const customer = await getCustomerSession();
  if (!customer) {
    throw new AuthenticationError(
      ErrorCode.SESSION_EXPIRED,
      'You need to sign in to access this resource.',
    );
  }
  return customer;
};
