import { NextResponse, type NextRequest } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import {
  BLOCKING_BOOKING_STATUSES,
  filterAvailableVehicles,
  resolveTurnaroundMinutes,
  type ExistingBooking,
} from '@/lib/booking/availability';
import { quoteRental } from '@/lib/pricing';
import { resolveOneWayFeeGhs, toVehicleRates } from '@/lib/pricing/config';
import { isValidMarketplaceApiKey, MARKETPLACE_API_KEY_HEADER } from '@/lib/marketplace/auth';
import { toFeedPage, toListingPayload } from '@/lib/marketplace/feed';
import { checkRateLimit } from '@/lib/redis';
import { availabilitySearchSchema } from '@/types/booking';

/**
 * The partner-facing availability + pricing feed — TODO-CHECKLIST.md §11
 * (PRD §6.12).
 *
 * WHO THIS IS FOR. An external partner (a travel site, a corporate travel
 * desk, a comparison marketplace) that wants to show CIT's cars to its own
 * customers. CIT has not confirmed a partner yet, so this is
 * ready-to-connect infrastructure: with no `MARKETPLACE_PARTNER_API_KEYS`
 * configured, every request is 401 and the feed is closed. That is the
 * correct steady state — a fleet feed is not something to leave open.
 *
 * AUTH. A static API key in `x-marketplace-api-key`, compared in constant
 * time against the comma-separated `MARKETPLACE_PARTNER_API_KEYS`. One key
 * per partner, so revoking one partner does not disturb the others. NOT
 * anonymous, unlike `/api/availability`: the public search feed shows
 * prices to anyone, but this one also serves fleet inventory to a named
 * counterparty, and the key is what makes that revocable.
 *
 * WHAT IT SERVES. Only what a partner needs to sell a rental: vehicle
 * identity, branch, window and a full server-computed price breakdown.
 * Nothing about any customer — no names, no bookings, no GPS positions, no
 * internal notes. The serialiser in `lib/marketplace/feed.ts` is
 * deliberately minimal for the same reason.
 *
 * PRICING IS OURS, NOT THEIRS. Every price in this response is computed
 * here by `quoteRental` from the vehicle's own rates, the active tax rules
 * and the active fee rules. A partner can never set a price, and a partner
 * booking is re-priced server-side when it arrives (see
 * `POST /api/marketplace/bookings`).
 */
export const GET = async (request: NextRequest) => {
  const requestId = request.headers.get('x-request-id') ?? crypto.randomUUID();

  // --- Auth --------------------------------------------------------------
  const apiKey = request.headers.get(MARKETPLACE_API_KEY_HEADER);
  if (!isValidMarketplaceApiKey(apiKey)) {
    return NextResponse.json(
      {
        error: 'Unauthorized',
        message:
          'A valid marketplace partner API key is required. Send it in the ' +
          `\`${MARKETPLACE_API_KEY_HEADER}\` header.`,
        requestId,
      },
      { status: 401 },
    );
  }

  // Rate limit after API key validation. Limit: 60 req/min per IP.
  const ip =
    request.headers.get('x-forwarded-for')?.split(',')[0].trim() ??
    request.headers.get('x-real-ip') ??
    'unknown';
  const rateLimit = await checkRateLimit(`marketplace-availability:${ip}`, 60, 60);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        code: 'RATE_LIMITED',
        message: 'Too many requests. Please try again later.',
        statusCode: 429,
        requestId,
      },
      {
        status: 429,
        headers: {
          'Retry-After': '60',
          'X-RateLimit-Limit': '60',
          'X-RateLimit-Remaining': '0',
        },
      },
    );
  }

  // --- Validate the requested window --------------------------------------
  const parsed = availabilitySearchSchema.safeParse(
    Object.fromEntries(request.nextUrl.searchParams),
  );
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: 'Invalid request',
        message: 'branchId, startDate and endDate are required and must be valid.',
        details: parsed.error.flatten(),
        requestId,
      },
      { status: 400 },
    );
  }

  const { branchId, dropoffBranchId, vehicleTypeId, startDate, endDate } = parsed.data;

  // --- Read the fleet -----------------------------------------------------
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
    prisma.taxRule.findMany({ where: { active: true } }),
  ]);

  // One batched query for every candidate's bookings, exactly as the
  // public availability route does it — including the turnaround buffer,
  // which must widen the pre-filter or the buffer would silently not
  // apply.
  const turnaroundMinutes = resolveTurnaroundMinutes();
  const bufferMs = turnaroundMinutes * 60 * 1000;
  const overlapping = await prisma.booking.findMany({
    where: {
      vehicleId: { in: vehicles.map((vehicle) => vehicle.id) },
      status: { in: [...BLOCKING_BOOKING_STATUSES] },
      startDate: { lt: endDate },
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

  const data = available.map((vehicle) => {
    const quote = quoteRental({
      startDate,
      endDate,
      rates: toVehicleRates(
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
      ),
      oneWayFeeGhs,
      activeTaxRules: taxRules,
    });

    return toListingPayload(
      {
        id: vehicle.id,
        make: vehicle.make,
        model: vehicle.model,
        year: vehicle.year,
        plateNumber: vehicle.plateNumber,
        branchId: vehicle.branchId,
        vehicleType: { name: vehicle.vehicleType.name },
        branch: { name: vehicle.branch.name },
      },
      { startDate, endDate },
      quote,
    );
  });

  return NextResponse.json({
    ...toFeedPage(data, { page: 1, pageSize: data.length, total: data.length }),
    requestedPeriod: { startDate, endDate },
    requestId,
  });
};
