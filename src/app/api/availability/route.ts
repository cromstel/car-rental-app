import { NextResponse, type NextRequest } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import {
  BLOCKING_BOOKING_STATUSES,
  filterAvailableVehicles,
  type ExistingBooking,
} from '@/lib/booking/availability';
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

  const { branchId, dropoffBranchId, vehicleTypeId, startDate, endDate } = parsed.data;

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
  // is where it is unit-tested.
  const overlapping = await prisma.booking.findMany({
    where: {
      vehicleId: { in: vehicles.map((vehicle) => vehicle.id) },
      status: { in: [...BLOCKING_BOOKING_STATUSES] },
      startDate: { lt: endDate },
      endDate: { gt: startDate },
    },
    select: { id: true, vehicleId: true, startDate: true, endDate: true, status: true },
  });

  const available = filterAvailableVehicles(
    vehicles,
    { startDate, endDate },
    overlapping as ExistingBooking[],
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
      }),
    };
  });

  return NextResponse.json({
    results,
    totalAvailable: results.length,
    totalInFleet: vehicles.length,
    searchedPeriod: { startDate, endDate },
  });
};
