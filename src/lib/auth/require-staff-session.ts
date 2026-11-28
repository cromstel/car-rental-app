import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

import { staffAuth } from '@/lib/auth/staff';
import type { Department, UserRole } from '@/types/user';

/**
 * Server-side authorization gate for every (admin) Server Component and
 * API route — IMPLEMENT.md §12: `proxy.ts` (this project's Next.js-16
 * successor to middleware.ts, see PROGRESS.md) is a first-pass filter
 * only, never the sole authorization gate (CVE-2025-29927). Every
 * privileged page/handler calls this directly against the live session,
 * re-checking role/branch scope itself rather than trusting anything the
 * client sent or that proxy.ts already looked friendly.
 *
 * Also where the "MFA is mandatory, non-skippable" rule (IMPLEMENT.md §12)
 * is actually enforced: a staff session without `twoFactorEnabled` is
 * redirected to enrollment, not merely warned.
 */
export type StaffSessionUser = {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  department: Department;
  branchId: string | null;
  twoFactorEnabled: boolean;
};

export const getStaffSession = async (): Promise<StaffSessionUser | null> => {
  const session = await staffAuth.api.getSession({ headers: await headers() });
  if (!session?.user) return null;
  const { user } = session;
  return {
    id: user.id,
    fullName: user.name,
    email: user.email,
    role: (user as unknown as { role: UserRole }).role,
    department: (user as unknown as { department: Department }).department,
    branchId: (user as unknown as { branchId: string | null }).branchId ?? null,
    twoFactorEnabled: Boolean((user as unknown as { twoFactorEnabled?: boolean }).twoFactorEnabled),
  };
};

/** Require any authenticated staff session with MFA enrolled; redirect
 * otherwise. Call at the top of every (admin) Server Component/layout. */
export const requireStaffSession = async (): Promise<StaffSessionUser> => {
  const user = await getStaffSession();
  if (!user) {
    redirect('/admin/auth/login');
  }
  if (!user.twoFactorEnabled) {
    redirect('/admin/auth/mfa-setup'); // mandatory, non-skippable — IMPLEMENT.md §12
  }
  return user;
};

/** Require a specific role (or one of several). Branch scoping (Staff /
 * Branch Manager see only their own branch) is enforced separately, per
 * query, in each route/Server Component that reads branch-scoped data. */
export const requireRole = async (...allowed: UserRole[]): Promise<StaffSessionUser> => {
  const user = await requireStaffSession();
  if (!allowed.includes(user.role)) {
    redirect('/admin/unauthorized');
  }
  return user;
};
