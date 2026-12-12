import { requireRole } from '@/lib/auth/require-staff-session';
import { InvoicesPanel } from '@/components/dashboard/InvoicesPanel';

/**
 * Corporate invoices — PRD §6.6, §6.14. Finance/Billing Admin only, and
 * re-checked here in the Server Component as well as in every API route
 * behind it (IMPLEMENT.md §12, CVE-2025-29927 — see ../tax/page.tsx).
 */
const InvoicesPage = async () => {
  await requireRole('FINANCE_ADMIN', 'GLOBAL_SUPER_ADMIN');

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-xl font-semibold">Invoices</h1>
        <p className="text-sm text-muted-foreground">
          Corporate invoice billing on {}
          <span className="font-medium">5 working days</span> terms — weekends and Ghanaian public
          holidays excluded (PRD §6.6). Recording a payment updates the account&rsquo;s on-time
          streak and overdue status automatically; raising a credit limit and clearing a suspension
          stay manual decisions.
        </p>
      </div>

      <InvoicesPanel />
    </div>
  );
};

export default InvoicesPage;
