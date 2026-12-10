import { AuthenticationError, AuthorizationError, ErrorCode } from '@/lib/errors';

import { getStaffSession, type StaffSessionUser } from './require-staff-session';
import type { UserRole } from '@/types/user';

/**
 * API-route variants of the staff session gates — PRD §12.
 *
 * WHY A SEPARATE PAIR EXISTS
 * --------------------------
 * `requireRole`/`requireStaffSession` (in require-staff-session.ts) REDIRECT
 * an unauthenticated or wrong-role caller to /admin/auth/login or
 * /admin/unauthorized. That is exactly right for a Server Component: the
 * browser should navigate to the login page.
 *
 * In a Route Handler it is actively harmful, and the failure mode is
 * confusing rather than obvious:
 *
 *   1. `redirect()` inside a Route Handler answers 307 with a `Location`
 *      header pointing at an HTML page.
 *   2. `fetch()` follows that redirect by default.
 *   3. The client receives 200 + `text/html`. `response.ok` is `true`, so
 *      every "did it work?" check passes, and then `response.json()` throws
 *      `Unexpected token '<', "<!DOCTYPE "... is not valid JSON`.
 *
 * Step 3 is the bug: a fetch-driven page cannot tell "signed out" from
 * "the server is broken", because both arrive as a JSON parse failure.
 *
 * These helpers THROW an `AppError` instead of redirecting, so the
 * handler's `catch (error) { return handleApiError(error) }` turns them
 * into a proper 401/403 JSON envelope — the same shape the customer realm
 * already uses via `getCustomerSessionOrNull`.
 *
 * The MFA rule is deliberately NOT added here. `requireStaffSession` in
 * this codebase does not enforce TOTP (the header comment describes MFA
 * as opt-in), so enforcing it here would change behaviour for every route
 * rather than fix a bug. Routes that DO need MFA enforcement (support
 * conversations) check `staff.twoFactorEnabled` themselves.
 */
export const requireApiStaffSession = async (): Promise<StaffSessionUser> => {
  const staff = await getStaffSession();
  if (!staff) {
    throw new AuthenticationError(
      ErrorCode.SESSION_EXPIRED,
      'You need to sign in to access this resource.',
    );
  }
  return staff;
};

/**
 * Require a staff session holding one of `allowed` roles, answering 403
 * (never a redirect) when the role is insufficient.
 *
 * `allowed` is empty => any authenticated staff member passes, which
 * mirrors `requireRole()` with no arguments.
 */
export const requireApiRole = async (...allowed: UserRole[]): Promise<StaffSessionUser> => {
  const staff = await requireApiStaffSession();
  if (allowed.length > 0 && !allowed.includes(staff.role)) {
    throw new AuthorizationError(
      ErrorCode.INSUFFICIENT_ROLE,
      'You do not have permission to access this resource.',
      { requiredRoles: allowed, actualRole: staff.role },
    );
  }
  return staff;
};
