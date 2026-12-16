import { requireRole } from '@/lib/auth/require-staff-session';
import { PriceHistoryPanel } from '@/components/dashboard/PriceHistoryPanel';
import { TaxRulesPanel } from '@/components/dashboard/TaxRulesPanel';

/**
 * Tax configuration — PRD §6.4a, IMPLEMENT.md §14, GUIDE.md §5.
 *
 * This is a Server Component and it re-checks the session and role itself
 * rather than trusting the dashboard layout above it or `proxy.ts` before
 * it (IMPLEMENT.md §12, CVE-2025-29927). The API routes behind the panels
 * check again independently — three checks, none of them relying on
 * another having happened.
 *
 * IMPLEMENT.md §14 names this screen `app/(admin)/tax/`; it lives at
 * `app/admin/(dashboard)/tax/` to match the route structure actually built
 * in §0/§2 (a real `/admin` URL segment, with `(dashboard)` as the
 * layout-only group). Same screen, same restriction — noted in PROGRESS.md
 * so the difference from the doc is deliberate rather than drift.
 */
const TaxPage = async () => {
  await requireRole('FINANCE_ADMIN', 'GLOBAL_SUPER_ADMIN');

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="font-display text-xl font-semibold">Admin Tax Configuration</h1>
        <p className="text-sm text-muted-foreground">
          Which taxes CIT charges is your declaration, not a code setting (PRD §6.4a). Every change
          here is recorded against your account.
        </p>
      </div>

      <TaxRulesPanel />

      <div>
        <h2 className="font-display text-base font-semibold">Declaration history</h2>
        <p className="mb-3 text-sm text-muted-foreground">
          Every tax change, who made it, and what it was before.
        </p>
        <PriceHistoryPanel entity="TAX_RULE" />
      </div>
    </div>
  );
};

export default TaxPage;
