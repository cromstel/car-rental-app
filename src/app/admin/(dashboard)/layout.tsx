import Link from 'next/link';
import type { ReactNode } from 'react';

import { Providers } from '@/providers';
import { requireStaffSession } from '@/lib/auth/require-staff-session';

/**
 * Nav is deliberately flat and unfiltered by role here — every link's own
 * page/route re-checks role/branch scope server-side (IMPLEMENT.md §12,
 * CVE-2025-29927 note), so showing a link a viewer can't act on is a
 * no-op, not a security gap. Grows as more of TODO-CHECKLIST.md §13 gets
 * built (Bookings, Customers, Corporate, Tax, Support, Users, Reports).
 */
const NAV_LINKS = [
  { href: '/admin/bookings', label: 'Bookings' },
  { href: '/admin/customers', label: 'Customers' },
  { href: '/admin/verifications', label: 'Verifications' },
  { href: '/admin/users', label: 'Staff' },
  { href: '/admin/reports', label: 'Reports' },
  { href: '/admin/branches', label: 'Branches' },
  { href: '/admin/fleet', label: 'Fleet' },
  { href: '/admin/fleet/types', label: 'Vehicle Types' },
  { href: '/admin/fleet-map', label: 'Fleet Map' },
  { href: '/admin/geofences', label: 'Geofences' },
  { href: '/admin/users', label: 'Staff Users' },
  { href: '/admin/gps/trips', label: 'Trip History' },
  { href: '/admin/pricing', label: 'Pricing' },
  { href: '/admin/pricing-audit', label: 'Audit Trail' },
  { href: '/admin/invoices', label: 'Invoices' },
  { href: '/admin/corporate-accounts', label: 'Corporate Accounts' },
  { href: '/admin/handover', label: 'Handover' },
  { href: '/admin/no-shows', label: 'No-shows' },
  { href: '/admin/incidents', label: 'Incidents' },
  { href: '/admin/support', label: 'Support' },
  { href: '/admin/testimonials', label: 'Testimonials' },
  { href: '/admin/newsletter', label: 'Newsletter' },
  { href: '/admin/tax', label: 'Tax' },
  { href: '/admin/backup', label: 'Backups' },
  { href: '/admin/settings', label: 'Site Settings' },
];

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
    <Providers>
      <div className="flex min-h-screen flex-col">
        <header className="flex items-center justify-between border-b border-border bg-card px-6 py-3">
          <span className="font-display text-sm font-semibold">CIT Car Rentals — Staff</span>
          <Link
            href="/admin/account"
            className="text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            {staff.fullName} · {staff.role.replaceAll('_', ' ')}
          </Link>
        </header>
        <nav className="flex gap-4 border-b border-border bg-card px-6 py-2">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <main className="flex-1 p-6">{children}</main>
      </div>
    </Providers>
  );
};

export default AdminDashboardLayout;
