import type { ReactNode } from 'react';

import { Providers } from '@/providers';
import { requireStaffSession } from '@/lib/auth/require-staff-session';
import { DashboardSidebar } from '@/components/layout/DashboardSidebar';
import { AdminHeader } from '@/components/layout/AdminHeader';
import { StaffAiAssistantWidget } from '@/components/support/StaffAiAssistantWidget';

/**
 * Protected admin shell — every route under admin/(dashboard)/* requires a
 * live staff session (IMPLEMENT.md §12). This layout is
 * ONE gate; every Server Component/route handler beneath it still
 * independently re-checks role/branch scope for its own data
 * (CVE-2025-29927 — see proxy.ts and require-staff-session.ts headers).
 */
const AdminDashboardLayout = async ({ children }: { children: ReactNode }) => {
  const staff = await requireStaffSession();

  return (
    <Providers>
      <div className="flex min-h-screen bg-background">
        <DashboardSidebar portal="staff" user={staff} />
        <div className="flex-1 flex flex-col min-w-0">
          <AdminHeader staff={staff} />
          <main className="flex-1 p-8 overflow-y-auto">{children}</main>
        </div>
        <StaffAiAssistantWidget />
      </div>
    </Providers>
  );
};

export default AdminDashboardLayout;
