import { NextResponse, type NextRequest } from 'next/server';

import { requireRole, type StaffSessionUser } from '@/lib/auth/require-staff-session';
import { authorizeCronRequest, type CronAuthResult } from '@/lib/auth/cron-auth';
import type { UserRole } from '@/types/user';

/**
 * Authorization gate for the sweep/review routes.
 *
 * A sweep route is special: it has to answer to TWO kinds of caller.
 *
 *  - a human — a Finance admin or branch manager pressing a button in the
 *    admin UI, authenticated with a Better Auth staff session (the
 *    existing path, unchanged);
 *  - a machine — the scheduled job, which cannot hold a session, so it
 *    presents the `CRON_SECRET` bearer credential (see cron-auth.ts).
 *
 * `authorizeCronRequest` is tried FIRST and only short-circuits when a
 * credential was actually presented: with no `Authorization` header the
 * cron result is `via: 'none'` and the call falls through to `requireRole`,
 * so the manual button keeps working exactly as before. A presented but
 * wrong credential is an attack or a misconfiguration, not a human, so it
 * is answered 401 and the staff check is NOT attempted (a wrong cron
 * credential must not be silently "rescued" by a session cookie).
 *
 * Returns either the staff session user (human path) or `null` (cron path
 * succeeded — there is no user) — plus a pre-built 401/500 response when
 * the request is refused, so every sweep route answers identically:
 *
 *   const denied = await requireSweepAccess(request, '/api/bookings/no-shows', 'STAFF', ...);
 *   if (denied) return denied;
 */
export const requireSweepAccess = async (
  request: NextRequest,
  routePath: string,
  ...allowedRoles: UserRole[]
): Promise<{ staff: StaffSessionUser | null; denied: NextResponse | null }> => {
  const cronResult: CronAuthResult = authorizeCronRequest(request.headers, routePath);

  if (cronResult.authorized) {
    // Machine caller, allowlisted route, correct secret.
    return { staff: null, denied: null };
  }

  if (cronResult.via === 'misconfigured') {
    // A credential was presented for an allowlisted sweep but CRON_SECRET
    // is unset — a deployment fault, not a forgery. 500 so it is noticed,
    // same call as the Paystack webhook's missing-secret handling.
    return {
      staff: null,
      denied: NextResponse.json(
        { error: 'CRON_SECRET is not configured (.env.example, src/lib/env/registry.ts)' },
        { status: 500 },
      ),
    };
  }

  if (cronResult.via === 'invalid') {
    // A credential was presented but it is wrong, or was presented for a
    // route that is not an allowlisted sweep.
    return {
      staff: null,
      denied: NextResponse.json({ error: 'Invalid cron credential' }, { status: 401 }),
    };
  }

  // No cron credential presented — human path, unchanged.
  const staff = await requireRole(...allowedRoles);
  return { staff, denied: null };
};
