/**
 * Loyalty points — PRD §6.11 / TODO-CHECKLIST.md §10.
 *
 * Pure, Prisma-free (same discipline as lib/pricing and lib/booking) so the
 * earn rule can be unit-tested and shared with the mobile app.
 *
 * ⚠️ THE EARN RATE IS A PLACEHOLDER AWAITING CIT SIGN-OFF. The PRD names a
 * points-based BRONZE/SILVER/GOLD scheme but sets no rate anywhere, so this
 * uses a deliberately conservative 1 point per GHS 10 — the same "starting
 * values, review before launch" treatment the seeded fee rules get. Change
 * `POINTS_PER_GHS` once CIT confirms the real rate; nothing else needs to
 * move.
 *
 * TIER CALCULATION IS DELIBERATELY NOT HERE. §10 lists "Tier calculation"
 * as a separate item from points earning, and no BRONZE/SILVER/GOLD
 * thresholds exist in any source document — inventing them would bake a
 * guess into customer-visible status. Accounts stay at their default tier
 * until those numbers arrive.
 */

/** Points awarded per GHS 1 spent. Placeholder — see the note above. */
export const POINTS_PER_GHS = 0.1;

/**
 * Points earned by completing a booking of `totalGhs`.
 *
 * Floors, so a partial point is never rounded up into a free one, and
 * never returns a negative — a refunded/zero booking earns nothing rather
 * than silently debiting the customer's balance.
 */
export const pointsForBooking = (totalGhs: number): number => {
  if (!Number.isFinite(totalGhs) || totalGhs <= 0) return 0;
  return Math.floor(totalGhs * POINTS_PER_GHS);
};
