import Link from 'next/link';

import { requireRole } from '@/lib/auth/require-staff-session';
import { DiscountTiersPanel } from '@/components/dashboard/DiscountTiersPanel';
import { PriceHistoryPanel } from '@/components/dashboard/PriceHistoryPanel';
import { PricingFeesPanel } from '@/components/dashboard/PricingFeesPanel';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

/**
 * Pricing — PRD §6.4, GUIDE.md §5. Extra fees and the thresholds that gate
 * them, plus the multi-day discount tiers (TODO-CHECKLIST.md §4). Daily
 * rates, deposits and weekend/holiday multipliers are set per vehicle type
 * (they live on the VehicleType record), so this screen links there rather
 * than duplicating those fields in two places.
 *
 * Server-side role check here as well as in every API route behind it —
 * IMPLEMENT.md §12, see the note in ../tax/page.tsx.
 */
const PricingPage = async () => {
  await requireRole('FINANCE_ADMIN', 'GLOBAL_SUPER_ADMIN');

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-xl font-semibold">Pricing Configuration & Billing</h1>
        <p className="text-sm text-muted-foreground">
          Manage extra return fees, mileage/grace thresholds, multi-day discount tiers, and audit
          history (PRD §6.4). Daily rates, deposits and weekend/holiday multipliers are set per{' '}
          <Link
            href="/admin/fleet/types"
            className="underline underline-offset-4 font-medium text-foreground"
          >
            vehicle type
          </Link>
          .
        </p>
      </div>

      <Tabs defaultValue="fees" className="flex flex-col gap-6">
        <TabsList className="grid w-full grid-cols-3 lg:w-[450px]">
          <TabsTrigger value="fees">Extra Fees & Thresholds</TabsTrigger>
          <TabsTrigger value="tiers">Discount Tiers</TabsTrigger>
          <TabsTrigger value="history">Price History</TabsTrigger>
        </TabsList>

        <TabsContent value="fees" className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="font-display text-base font-semibold">Extra Fees & Return Thresholds</h2>
            <p className="text-sm text-muted-foreground">
              Configure return penalties, cleaning charges, fuel shortfalls, mileage allowances, and
              grace periods.
            </p>
          </div>
          <PricingFeesPanel />
        </TabsContent>

        <TabsContent value="tiers" className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="font-display text-base font-semibold">Multi-Day Discount Tiers</h2>
            <p className="text-sm text-muted-foreground">
              Discounts that kick in for longer rentals, set per vehicle type (PRD §4/§6.4).
            </p>
          </div>
          <DiscountTiersPanel />
        </TabsContent>

        <TabsContent value="history" className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="font-display text-base font-semibold">Price Change History</h2>
            <p className="text-sm text-muted-foreground">
              Every pricing change across fees, vehicle types, discount tiers and tax rules.
            </p>
          </div>
          <PriceHistoryPanel />
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default PricingPage;
