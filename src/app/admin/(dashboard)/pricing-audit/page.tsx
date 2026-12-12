import { requireRole } from '@/lib/auth/require-staff-session';
import { PricingAuditPanel } from '@/components/dashboard/PricingAuditPanel';

/**
 * Pricing audit trail — PRD §6.4. Read-only view of every pricing
 * entity change: who changed what and when. Restricted to Finance/Billing
 * Admin and Administrator — the audit trail is historical fact.
 */
const PricingAuditPage = async () => {
  await requireRole('FINANCE_ADMIN', 'GLOBAL_SUPER_ADMIN');

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-xl font-semibold">Pricing Audit Trail</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Every change to pricing rules, vehicle rates, and fees — who made it and when.
        </p>
      </div>

      <PricingAuditPanel />
    </div>
  );
};

export default PricingAuditPage;
