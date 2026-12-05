import { NextResponse, type NextRequest } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { getCustomerSession } from '@/lib/auth/require-customer-session';
import {
  BLOCKING_BOOKING_STATUSES,
  filterAvailableVehicles,
  resolveTurnaroundMinutes,
  type ExistingBooking,
} from '@/lib/booking/availability';
import { calculateRedemptionDiscountGhs, validatePointsRedemption } from '@/lib/loyalty';
import { quoteRental } from '@/lib/pricing';
import { resolveOneWayFeeGhs, toVehicleRates } from '@/lib/pricing/config';
import { availabilitySearchSchema } from '@/types/booking';

/**
 * Search & availability — PRD §6.5. Returns the vehicles genuinely free
 * for the requested window, each with the full price breakdown from
 * lib/pricing so the customer sees the real total before committing
 * ("Price breakdown preview before confirmation").
 *
 * DELIBERATELY PUBLIC (no session required). Browsing what's available and
 * what it costs is how someone decides whether to register at all;
 * requiring a login to see prices would be hostile and is not something
 * the PRD asks for. Nothing customer-specific is exposed — no booking
 * belongs to anyone in this response, only counts and prices. Completing a
 * booking is where authentication and verification are enforced
 * (app/api/bookings/route.ts).
 */
export const GET = async (request: NextRequest) => {
  const parsed = availabilitySearchSchema.safeParse(
    Object.fromEntries(request.nextUrl.searchParams),
  );
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { branchId, dropoffBranchId, vehicleTypeId, startDate, endDate, pointsToRedeem } =
    parsed.data;

  const [vehicles, feeRules, activeTaxRules] = await Promise.all([
    prisma.vehicle.findMany({
      where: {
        branchId,
        status: 'AVAILABLE',
        ...(vehicleTypeId ? { vehicleTypeId } : {}),
      },
      include: { vehicleType: { include: { discountTiers: true } }, branch: true },
    }),
    prisma.feeRule.findMany(),
    // Only rules the Finance/Billing Admin has actually declared active —
    // currently none, so quotes show no tax lines (PRD §6.4a).
    prisma.taxRule.findMany({ where: { active: true } }),
  ]);

  // One batched query for every candidate vehicle's bookings rather than
  // one per vehicle. The date filter is a coarse pre-filter — the precise
  // half-open overlap decision belongs to lib/booking/availability, which
  // is where it is unit-tested. The pre-filter must be widened by the
  // turnaround buffer, or a booking whose own window ends before the
  // requested start (but whose buffer reaches into it) would never be
  // fetched and the buffer would silently not apply.
  const turnaroundMinutes = resolveTurnaroundMinutes();
  const bufferMs = turnaroundMinutes * 60 * 1000;
  const overlapping = await prisma.booking.findMany({
    where: {
      vehicleId: { in: vehicles.map((vehicle) => vehicle.id) },
      status: { in: [...BLOCKING_BOOKING_STATUSES] },
      startDate: { lt: endDate },
      // Bookings ending up to `turnaroundMinutes` after the requested start
      // still block it, so they must be fetched too.
      endDate: { gt: new Date(startDate.getTime() - bufferMs) },
    },
    select: { id: true, vehicleId: true, startDate: true, endDate: true, status: true },
  });

  const available = filterAvailableVehicles(
    vehicles,
    { startDate, endDate },
    overlapping as ExistingBooking[],
    turnaroundMinutes,
  );

  const oneWayFeeGhs = resolveOneWayFeeGhs(
    feeRules.map((rule) => ({
      code: rule.code,
      amountGhs: Number(rule.amountGhs),
      active: rule.active,
    })),
    branchId,
    dropoffBranchId ?? branchId,
  );

  const taxRules = activeTaxRules.map((rule) => ({
    name: rule.name,
    ratePct: Number(rule.ratePct),
  }));

  // Loyalty preview (PRD §6.11): the search route is public, so a
  // `pointsToRedeem` from an anonymous visitor is simply ignored. For a
  // signed-in customer the balance is read here and the redemption validated
  // against the 50%-of-base cap — the preview must show the same discount the
  // booking route will actually apply, and the booking route re-validates
  // inside its own transaction regardless (the authoritative check).
  let loyaltyDiscountGhs = 0;
  let loyaltyRedemptionError: string | null = null;
  if (pointsToRedeem > 0) {
    const customerSession = await getCustomerSession();
    const account = customerSession
      ? await prisma.loyaltyAccount.findUnique({
          where: { customerId: customerSession.id },
          select: { pointsBalance: true },
        })
      : null;
    // Base amount for the cap is the rental subtotal (before discount/tax),
    // matching the booking route's `validatePointsRedemption` call.
    const sampleSubtotal = available[0]
      ? quoteRental({
          startDate,
          endDate,
          rates: toVehicleRates(
            {
              dailyRateOverrideGhs: available[0].dailyRateOverrideGhs
                ? Number(available[0].dailyRateOverrideGhs)
                : null,
            },
            {
              baseDailyRateGhs: Number(available[0].vehicleType.baseDailyRateGhs),
              weekendMultiplier: Number(available[0].vehicleType.weekendMultiplier),
              holidayMultiplier: Number(available[0].vehicleType.holidayMultiplier),
              depositGhs: Number(available[0].vehicleType.depositGhs),
              discountTiers: available[0].vehicleType.discountTiers.map((tier) => ({
                minDays: tier.minDays,
                discountPct: Number(tier.discountPct),
              })),
            },
          ),
          oneWayFeeGhs,
          activeTaxRules: taxRules,
        }).subtotalGhs
      : 0;
    const validation = validatePointsRedemption(
      pointsToRedeem,
      account?.pointsBalance ?? 0,
      sampleSubtotal,
    );
    if (validation.valid) {
      loyaltyDiscountGhs = calculateRedemptionDiscountGhs(pointsToRedeem);
    } else {
      loyaltyRedemptionError = validation.error ?? 'Points cannot be redeemed for this search';
    }
  }

  const results = available.map((vehicle) => {
    const rates = toVehicleRates(
      {
        dailyRateOverrideGhs: vehicle.dailyRateOverrideGhs
          ? Number(vehicle.dailyRateOverrideGhs)
          : null,
      },
      {
        baseDailyRateGhs: Number(vehicle.vehicleType.baseDailyRateGhs),
        weekendMultiplier: Number(vehicle.vehicleType.weekendMultiplier),
        holidayMultiplier: Number(vehicle.vehicleType.holidayMultiplier),
        depositGhs: Number(vehicle.vehicleType.depositGhs),
        discountTiers: vehicle.vehicleType.discountTiers.map((tier) => ({
          minDays: tier.minDays,
          discountPct: Number(tier.discountPct),
        })),
      },
    );

    return {
      vehicle: {
        id: vehicle.id,
        make: vehicle.make,
        model: vehicle.model,
        year: vehicle.year,
        transmission: vehicle.transmission,
        fuelType: vehicle.fuelType,
        seatingCapacity: vehicle.seatingCapacity,
        photos: Array.isArray(vehicle.photos) ? vehicle.photos : [],
        vehicleType: { id: vehicle.vehicleType.id, name: vehicle.vehicleType.name },
        branch: { id: vehicle.branch.id, name: vehicle.branch.name },
      },
      quote: quoteRental({
        startDate,
        endDate,
        rates,
        oneWayFeeGhs,
        activeTaxRules: taxRules,
        loyaltyDiscountGhs,
      }),
    };
  });

  return NextResponse.json({
    results,
    totalAvailable: results.length,
    totalInFleet: vehicles.length,
    searchedPeriod: { startDate, endDate },
    // Loyalty preview outcome (PRD §6.11) — null when no points were
    // requested. The per-vehicle `quote.loyaltyDiscountGhs` carries the
    // discount; this field carries the refusal reason when the requested
    // redemption exceeds the balance or the 50%-of-base cap.
    loyaltyRedemptionError,
    // The effective turnaround buffer, so a client can explain the rule to
    // the customer ("this vehicle is back in the fleet at 14:00 — it needs
    // 2 hours for cleaning and inspection before the next rental"). 0
    // means no buffer: a vehicle may be collected the moment it is
    // returned. CIT has not set a duration — see BOOKING_TURNAROUND_MINUTES
    // in src/lib/env/registry.ts.
    turnaroundMinutes,
  });
};
