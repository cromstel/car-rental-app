import Link from 'next/link';

import { requireStaffSession } from '@/lib/auth/require-staff-session';
import { prisma } from '@/lib/db/prisma';
import { isInvoiceOverdue } from '@/lib/payments/invoice';
import { CANCELLABLE_BOOKING_STATUSES, NO_SHOW_GRACE_HOURS } from '@/lib/booking/cancellation';

/**
 * Admin dashboard landing page — PRD §6.14.
 *
 * This route existed only as a redirect target until now: `mfa-setup`
 * sends a staff member to `/admin` the moment enrollment completes, and
 * `/admin` 404'd, so the very first thing every new staff account saw
 * after setting up MFA was a dead page. Found by walking the real login
 * flow against a live database.
 *
 * Deliberately a small set of counts that answer "what needs me today",
 * not a chart wall: the fuller reporting suite is §15 (PRD §6.14).
 */
async function Stat({
  label,
  value,
  href,
  hint,
  urgent = false,
}: {
  label: string;
  value: number;
  href: string;
  hint: string;
  urgent?: boolean;
}) {
  return <Link
    href={href}
    className={`flex flex-col gap-1 rounded-xl border p-5 transition-colors hover:bg-accent ${
      urgent && value > 0 ? 'border-destructive/50 bg-destructive/5' : 'border-border bg-card'
    }`}
  >
    <span className="text-sm text-muted-foreground">{label}</span>
    <span className="font-display text-3xl font-semibold">{value}</span>
    <span className="text-xs text-muted-foreground">{hint}</span>
  </Link>
}

async function AdminHomePage() {
  const staff = await requireStaffSession();
  const now = new Date();
  const graceCutoff = new Date(now.getTime() - NO_SHOW_GRACE_HOURS * 60 * 60 * 1000);

  // Branch-scoped for Staff and Branch Managers, per IMPLEMENT.md §12 —
  // the same scoping every other branch-aware query applies, rather than
  // a dashboard that quietly shows one branch's staff the whole company.
  const branchScope =
    staff.role === 'STAFF' || staff.role === 'BRANCH_MANAGER'
      ? { pickupBranchId: staff.branchId ?? '__none__' }
      : {};
  const vehicleScope =
    staff.role === 'STAFF' || staff.role === 'BRANCH_MANAGER'
      ? { branchId: staff.branchId ?? '__none__' }
      : {};

  const [availableVehicles, activeRentals, lapsedPickups, invoices] = await Promise.all([
    prisma.vehicle.count({ where: { ...vehicleScope, status: 'AVAILABLE' } }),
    prisma.booking.count({ where: { ...branchScope, status: 'ACTIVE' } }),
    prisma.booking.count({
      where: {
        ...branchScope,
        status: { in: [...CANCELLABLE_BOOKING_STATUSES] },
        startDate: { lt: graceCutoff },
        customerContactedAt: null,
      },
    }),
    prisma.invoice.findMany({ select: { status: true, dueDate: true } }),
  ]);

  const overdueInvoices = invoices.filter((invoice) => isInvoiceOverdue(invoice, now)).length;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-xl font-semibold">
          Good to see you, {staff.fullName.split(' ')[0]}
        </h1>
        <p className="text-sm text-muted-foreground">
          {staff.role.replace('_', ' ').toLowerCase()} ·{' '}
          {staff.branchId ? 'your branch' : 'all branches'}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label="Vehicles available"
          value={availableVehicles}
          href="/admin/fleet"
          hint="Ready to rent right now"
        />
        <Stat
          label="Rentals out"
          value={activeRentals}
          href="/admin/fleet"
          hint="Vehicles currently with a customer"
        />
        <Stat
          label="No-shows to review"
          value={lapsedPickups}
          href="/admin/no-shows"
          hint={`Past the ${NO_SHOW_GRACE_HOURS}-hour grace window`}
          urgent
        />
        <Stat
          label="Overdue invoices"
          value={overdueInvoices}
          href="/admin/invoices"
          hint="Corporate accounts past their terms"
          urgent
        />
      </div>
    </div>
  );
}

export default AdminHomePage;
