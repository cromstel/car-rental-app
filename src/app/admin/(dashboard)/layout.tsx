import type { ReactNode } from 'react';

import { requireStaffSession } from '@/lib/auth/require-staff-session';

/**
 * Protected admin shell — every route under admin/(dashboard)/* requires a
 * live staff session with MFA enrolled (IMPLEMENT.md §12). This layout is
 * ONE gate; every Server Component/route handler beneath it still
 * independently re-checks role/branch scope for its own data
 * (CVE-2025-29927 — see proxy.ts and require-staff-session.ts headers).
 * admin/login, admin/mfa-setup, and admin/unauthorized are deliberately
 * siblings of this route group, not children of it, so they stay reachable
 * without already having what this layout requires.
 */
const AdminDashboardLayout = async ({ children }: { children: ReactNode }) => {
  const staff = await requireStaffSession();

  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex items-center justify-between border-b border-border bg-card px-6 py-3">
        <span className="font-display text-sm font-semibold">CIT Car Rentals — Staff</span>
        <span className="text-sm text-muted-foreground">
          {staff.fullName} · {staff.role.replaceAll('_', ' ')}
        </span>
      </header>
      <main className="flex-1 p-6">{children}</main>
    </div>
  );
};

export default AdminDashboardLayout;
