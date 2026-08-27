import Link from 'next/link';

import { requireRole } from '@/lib/auth/require-staff-session';
import { PriceHistoryPanel } from '@/components/dashboard/PriceHistoryPanel';
import { PricingFeesPanel } from '@/components/dashboard/PricingFeesPanel';

/**
 * Pricing — PRD §6.4, GUIDE.md §5. Extra fees and the thresholds that gate
 * them. Daily rates, deposits and weekend/holiday multipliers are set per
 * vehicle type (they live on the VehicleType record), so this screen links
 * there rather than duplicating those fields in two places.
 *
 * Server-side role check here as well as in every API route behind it —
 * IMPLEMENT.md §12, see the note in ../tax/page.tsx.
 */
const PricingPage = async () => {
  await requireRole('FINANCE_ADMIN', 'ADMIN');

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="font-display text-xl font-semibold">Pricing</h1>
        <p className="text-sm text-muted-foreground">
          Extra fees charged at return, plus the mileage allowance and grace window they depend on
          (PRD §6.4). Daily rates, deposits and weekend/holiday multipliers are set per{' '}
          <Link href="/admin/fleet/types" className="underline underline-offset-4">
            vehicle type
          </Link>
          .
        </p>
      </div>

      <PricingFeesPanel />

      <div>
        <h2 className="font-display text-base font-semibold">Price history</h2>
        <p className="mb-3 text-sm text-muted-foreground">
          Every pricing change across fees, vehicle types and tax rules.
        </p>
        <PriceHistoryPanel />
      </div>
    </div>
  );
};

export default PricingPage;
