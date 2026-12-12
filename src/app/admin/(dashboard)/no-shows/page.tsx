import { requireRole } from '@/lib/auth/require-staff-session';
import { NoShowsPanel } from '@/components/dashboard/NoShowsPanel';

/**
 * No-shows — PRD §6.7. Branch-facing rather than finance-facing, because
 * the decision it supports is operational: release the vehicle and rebook
 * it. Role re-checked here as well as in the API routes behind it
 * (IMPLEMENT.md §12, CVE-2025-29927).
 */
const NoShowsPage = async () => {
  await requireRole('STAFF', 'BRANCH_MANAGER', 'FLEET_MANAGER', 'GLOBAL_SUPER_ADMIN');

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-xl font-semibold">No-shows Management</h1>
        <p className="text-sm text-muted-foreground">
          A booking becomes a no-show <span className="font-medium">2 hours</span> after the
          scheduled pickup if the customer has neither arrived nor contacted the branch. Confirming
          one applies the same 5% fee as a late cancellation, refunds the rest, and releases the
          vehicle back to available. Repeat no-shows are flagged for your review — they never
          blacklist an account automatically.
        </p>
      </div>

      <NoShowsPanel />
    </div>
  );
};

export default NoShowsPage;
