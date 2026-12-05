/* eslint-disable max-classes-per-file -- one error class per failure mode
   (409 availability vs 400 loyalty redemption); they are unrelated types. */
import { NextResponse, type NextRequest } from 'next/server';
import { Prisma } from '@prisma/client';

import { prisma } from '@/lib/db/prisma';
import { getCustomerSession } from '@/lib/auth/require-customer-session';
import {
  BLOCKING_BOOKING_STATUSES,
  checkVehicleAvailability,
  resolveTurnaroundMinutes,
  type ExistingBooking,
} from '@/lib/booking/availability';
import { checkBookingEligibility, checkCorporateCredit } from '@/lib/booking/eligibility';
import { calculateTier, validatePointsRedemption } from '@/lib/loyalty';
import { quoteRental } from '@/lib/pricing';
import { resolveOneWayFeeGhs, toVehicleRates } from '@/lib/pricing/config';
import { createBookingSchema } from '@/types/booking';
import { paginationQuerySchema } from '@/types/common';
import type { PrismaTransactionClient } from '@/lib/pricing/audit';
import { handleApiError } from '@/lib/api-error';
import { ErrorCode } from '@/lib/errors';

/**
 * Booking creation — PRD §6.5, §6.6. This is the route where four separate
 * rules all have to hold at once, so it is worth being explicit about the
 * order and about which of them are race-sensitive:
 *
 *   1. Authenticated customer          (session, re-checked server-side)
 *   2. Eligible to book                (verification + licence, §6.5/§6.1)
 *   3. Vehicle genuinely free          (§6.5 — RACE-SENSITIVE)
 *   4. Corporate credit available      (§6.6, invoice-billed only)
 *
 * Only (3) can change between checking and acting, because another
 * customer can book the same vehicle in the gap. It is therefore
 * re-checked INSIDE the transaction that creates the booking, at
 * Serializable isolation — checking availability before opening the
 * transaction would be a textbook time-of-check/time-of-use bug that shows
 * up exactly when the system is busiest.
 *
 * Honest limit: Serializable is the strongest guarantee available through
 * Prisma against both of this project's targets, and on MySQL/InnoDB it
 * takes gap locks that make the double-book genuinely impossible. Under
 * heavy contention a losing transaction surfaces as a write conflict
 * rather than silent corruption — handled below and returned as a 409 the
 * customer can retry. The stronger long-term fix is a database-level
 * exclusion constraint on (vehicleId, period), which neither MySQL nor
 * SQLite supports natively; flagged in PROGRESS.md rather than pretended
 * away.
 */
class BookingUnavailableError extends Error {
  readonly reason: string;
  /** Present when a blocking booking (not vehicle status) caused this —
   * the earliest the vehicle could be re-let, buffer included. */
  readonly blockedUntil?: Date;

  constructor(reason: string, blockedUntil?: Date) {
    super(`Vehicle unavailable: ${reason}`);
    this.name = 'BookingUnavailableError';
    this.reason = reason;
    this.blockedUntil = blockedUntil;
  }
}

/**
 * A redemption the server refused — insufficient balance, or more points
 * than the 50%-of-base cap allows. Raised from INSIDE the booking
 * transaction (the balance is re-read there), so it must roll the whole
 * booking back rather than create one without the discount.
 */

class LoyaltyRedemptionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LoyaltyRedemptionError';
  }
}

export const POST = async (request: NextRequest) => {
  const requestId = request.headers.get('x-request-id') ?? crypto.randomUUID();

  try {
    const customerSession = await getCustomerSession();
    if (!customerSession) {
      return NextResponse.json(
        {
          code: ErrorCode.SESSION_INVALID,
          message: 'You need to sign in to book.',
          statusCode: 401,
          requestId,
        },
        { status: 401 },
      );
    }

    const body = await request.json();
    const parsed = createBookingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          code: ErrorCode.VALIDATION_FAILED,
          message: 'Validation failed',
          statusCode: 400,
          details: { issues: parsed.error.flatten() },
          requestId,
        },
        { status: 400 },
      );
    }
    const {
      vehicleId,
      pickupBranchId,
      dropoffBranchId,
      startDate,
      endDate,
      addOns,
      paymentMethod,
      pointsToRedeem,
      gpsTrackingConsent,
    } = parsed.data;

    // Data Protection Act, 2012 (Act 843) — GPS location is personal data, so
    // consent must be recorded when (and only when) the customer actually gave
    // it. `gpsTrackingConsent === true` stamps `gpsConsentAcceptedAt` below;
    // `false` deliberately leaves it NULL — a null timestamp is the auditable
    // record that tracking was NOT consented to, and the tracking read path
    // plus GPS ingestion both refuse on null (TODO-CHECKLIST.md §15.9).
    const gpsConsentAcceptedAt = gpsTrackingConsent ? new Date() : null;

    // --- (2) Eligibility ----------------------------------------------------
    const customer = await prisma.customer.findUniqueOrThrow({
      where: { id: customerSession.id },
      include: { corporateProfile: true },
    });

    const eligibilityIssues = checkBookingEligibility(
      {
        verificationStatus: customer.verificationStatus,
        emailVerified: customer.emailVerified,
        phoneVerified: customer.phoneVerified,
        blacklisted: customer.blacklisted,
        licenseExpiry: customer.licenseExpiry,
      },
      endDate,
    );
    if (eligibilityIssues.length > 0) {
      return NextResponse.json(
        {
          code: ErrorCode.FORBIDDEN,
          message: 'Booking not permitted',
          statusCode: 403,
          details: { issues: eligibilityIssues },
          requestId,
        },
        { status: 403 },
      );
    }

    // --- Price the rental ---------------------------------------------------
    const [vehicle, feeRules, activeTaxRules] = await Promise.all([
      prisma.vehicle.findUnique({
        where: { id: vehicleId },
        include: { vehicleType: { include: { discountTiers: true } } },
      }),
      prisma.feeRule.findMany(),
      prisma.taxRule.findMany({ where: { active: true } }),
    ]);
    if (!vehicle) {
      return NextResponse.json(
        {
          code: ErrorCode.VEHICLE_NOT_FOUND,
          message: 'Vehicle not found',
          statusCode: 404,
          requestId,
        },
        { status: 404 },
      );
    }
    if (vehicle.branchId !== pickupBranchId) {
      return NextResponse.json(
        {
          code: ErrorCode.INVALID_INPUT,
          message: 'That vehicle is not at the selected pickup branch.',
          statusCode: 400,
          requestId,
        },
        { status: 400 },
      );
    }

    const feeRuleRows = feeRules.map((rule) => ({
      code: rule.code,
      amountGhs: Number(rule.amountGhs),
      active: rule.active,
    }));

    const quoteArgs = {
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
      oneWayFeeGhs: resolveOneWayFeeGhs(feeRuleRows, pickupBranchId, dropoffBranchId),
      activeTaxRules: activeTaxRules.map((rule) => ({
        name: rule.name,
        ratePct: Number(rule.ratePct),
      })),
    };

    const quote = quoteRental(quoteArgs);

    // --- (4) Corporate credit ----------------------------------------------
    if (paymentMethod === 'INVOICE') {
      const profile = customer.corporateProfile;
      if (customer.accountType !== 'CORPORATE' || !profile) {
        // PRD §6.6 / TODO-CHECKLIST.md §6: verify at the API layer, not just
        // the UI, that only Corporate accounts can select Invoice.
        return NextResponse.json(
          {
            code: ErrorCode.FORBIDDEN,
            message: 'Invoice billing is available to approved corporate accounts only.',
            statusCode: 403,
            requestId,
          },
          { status: 403 },
        );
      }

      // Outstanding = unpaid invoices PLUS the value of bookings already
      // committed but not yet invoiced. Counting invoices alone would let a
      // company stack up bookings faster than they are billed and sail past
      // the limit (see lib/booking/eligibility.ts).
      const [unpaidInvoices, uninvoicedBookings] = await Promise.all([
        prisma.invoice.aggregate({
          where: { corporateProfileId: profile.id, status: { in: ['ISSUED', 'OVERDUE'] } },
          _sum: { amountGhs: true },
        }),
        prisma.booking.aggregate({
          where: {
            customerId: customer.id,
            status: { in: [...BLOCKING_BOOKING_STATUSES] },
          },
          _sum: { totalGhs: true },
        }),
      ]);

      // eslint-disable-next-line no-underscore-dangle -- `_sum` is Prisma's own aggregate result shape, not our naming
      const invoicedGhs = Number(unpaidInvoices._sum.amountGhs ?? 0);
      // eslint-disable-next-line no-underscore-dangle -- same: Prisma's aggregate shape
      const committedGhs = Number(uninvoicedBookings._sum.totalGhs ?? 0);
      const outstandingGhs = invoicedGhs + committedGhs;

      const creditIssues = checkCorporateCredit(
        {
          approvalStatus: profile.approvalStatus,
          invoiceSuspended: profile.invoiceSuspended,
          creditLimitGhs: Number(profile.creditLimitGhs),
        },
        outstandingGhs,
        quote.totalGhs,
      );
      if (creditIssues.length > 0) {
        return NextResponse.json(
          {
            code: ErrorCode.FORBIDDEN,
            message: 'Booking not permitted',
            statusCode: 403,
            details: { issues: creditIssues },
            requestId,
          },
          { status: 403 },
        );
      }
    }

    // --- (3) Availability + create, atomically ------------------------------
    try {
      // The turnaround buffer is read ONCE per request and used for BOTH the
      // conflict query and the availability decision, so the two can never
      // disagree — a search that shows a vehicle as free must not then be
      // refused here for a buffer it never applied. Defaults to 0 (CIT has
      // not set a duration — see BOOKING_TURNAROUND_MINUTES).
      const turnaroundMinutes = resolveTurnaroundMinutes();
      const bufferMs = turnaroundMinutes * 60 * 1000;

      const { booking, finalQuote } = await prisma.$transaction(
        async (tx: PrismaTransactionClient) => {
          const conflicting = await tx.booking.findMany({
            where: {
              vehicleId,
              status: { in: [...BLOCKING_BOOKING_STATUSES] },
              startDate: { lt: endDate },
              // A booking that ends before the requested start still blocks
              // it while its turnaround window is open, so those rows must
              // be fetched too.
              endDate: { gt: new Date(startDate.getTime() - bufferMs) },
            },
            select: { id: true, vehicleId: true, startDate: true, endDate: true, status: true },
          });

          // Re-read the vehicle inside the transaction too: a Fleet Manager
          // could have moved it to MAINTENANCE since the search results the
          // customer is looking at were rendered.
          const current = await tx.vehicle.findUniqueOrThrow({
            where: { id: vehicleId },
            select: { id: true, status: true },
          });

          const availability = checkVehicleAvailability(
            current,
            { startDate, endDate },
            conflicting as ExistingBooking[],
            turnaroundMinutes,
          );
          if (!availability.available) {
            throw new BookingUnavailableError(
              availability.reason ?? 'ALREADY_BOOKED',
              availability.blockedUntil,
            );
          }

          // --- Loyalty redemption, read + deducted INSIDE this transaction --
          // PRD §6.11 / TODO-CHECKLIST.md §10. The balance is read here (not
          // before the transaction) and re-validated here, so two concurrent
          // bookings cannot both spend the same points: at Serializable
          // isolation the loser hits a write conflict and gets the 409 below
          // instead of an over-drawn balance.
          //
          // Composition with the multi-day discount: the loyalty discount is
          // applied ON TOP of the discount-tier amount in `quoteRental`
          // (lib/pricing) — `discountGhs` on the Booking row stays the
          // multi-day tier amount ONLY, and the loyalty part reduces
          // `totalGhs` (and the taxable base) without overwriting that
          // column, so existing readers of `discountGhs` are unaffected.
          if (pointsToRedeem > 0) {
            const loyaltyAccount = await tx.loyaltyAccount.findUnique({
              where: { customerId: customer.id },
              select: { id: true, pointsBalance: true, tier: true },
            });
            // The cap is against the BASE amount (rental subtotal before any
            // discount), matching lib/loyalty's validatePointsRedemption
            // contract and the availability preview.
            const redemption = validatePointsRedemption(
              pointsToRedeem,
              loyaltyAccount?.pointsBalance ?? 0,
              quote.subtotalGhs,
            );
            if (!redemption.valid) {
              throw new LoyaltyRedemptionError(
                redemption.error ?? 'Those points cannot be redeemed for this booking.',
              );
            }
            const loyaltyDiscountGhs = redemption.discountGhs;

            // Re-price with the loyalty discount so tax and total reflect it.
            const discountedQuote = quoteRental({ ...quoteArgs, loyaltyDiscountGhs });

            const redemptionBooking = await tx.booking.create({
              data: {
                customerId: customer.id,
                vehicleId,
                pickupBranchId,
                dropoffBranchId,
                startDate,
                endDate,
                status: 'PENDING', // becomes CONFIRMED once payment succeeds (§6.6)
                addOns: addOns ? JSON.stringify(addOns) : undefined,
                baseAmountGhs: quote.subtotalGhs,
                discountGhs: quote.discountGhs,
                depositGhs: quote.depositGhs,
                oneWayFeeGhs: quote.oneWayFeeGhs,
                vatGhs:
                  discountedQuote.taxLines.find((line) => line.name === 'VAT')?.amountGhs ?? 0,
                nhilGhs:
                  discountedQuote.taxLines.find((line) => line.name === 'NHIL')?.amountGhs ?? 0,
                getfundGhs:
                  discountedQuote.taxLines.find((line) => line.name === 'GETFund')?.amountGhs ?? 0,
                totalGhs: discountedQuote.totalGhs,
                // Act 843 consent stamp — only when the customer consented.
                gpsConsentAcceptedAt,
              },
            });

            // Deduct the points and write the ledger entry in the same
            // transaction — a booking that commits always has its redemption
            // recorded, and a failed redemption rolls the booking back.
            // The account is upserted because nothing creates a
            // LoyaltyAccount at registration; a zero-balance account can
            // never pass the validation above, but upsert keeps the write
            // path uniform with the earn path.
            const account = await tx.loyaltyAccount.upsert({
              where: { customerId: customer.id },
              create: {
                customerId: customer.id,
                pointsBalance: -pointsToRedeem,
                tier: calculateTier(0),
              },
              update: { pointsBalance: { decrement: pointsToRedeem } },
            });
            await tx.loyaltyLedgerEntry.create({
              data: {
                loyaltyAccountId: account.id,
                points: -pointsToRedeem, // negative = redeemed
                reason: `Booking ${redemptionBooking.id} — points redeemed`,
              },
            });
            // Tier is derived from the balance, never trusted (same rule as
            // the earn path in lib/booking/execute-inspection.ts).
            const newTier = calculateTier(account.pointsBalance);
            if (newTier !== account.tier) {
              await tx.loyaltyAccount.update({
                where: { id: account.id },
                data: { tier: newTier },
              });
            }

            return { booking: redemptionBooking, finalQuote: discountedQuote };
          }

          const plainBooking = await tx.booking.create({
            data: {
              customerId: customer.id,
              vehicleId,
              pickupBranchId,
              dropoffBranchId,
              startDate,
              endDate,
              status: 'PENDING', // becomes CONFIRMED once payment succeeds (§6.6)
              addOns: addOns ? JSON.stringify(addOns) : undefined,
              baseAmountGhs: quote.subtotalGhs,
              discountGhs: quote.discountGhs,
              depositGhs: quote.depositGhs,
              oneWayFeeGhs: quote.oneWayFeeGhs,
              vatGhs: quote.taxLines.find((line) => line.name === 'VAT')?.amountGhs ?? 0,
              nhilGhs: quote.taxLines.find((line) => line.name === 'NHIL')?.amountGhs ?? 0,
              getfundGhs: quote.taxLines.find((line) => line.name === 'GETFund')?.amountGhs ?? 0,
              totalGhs: quote.totalGhs,
              // Act 843 consent stamp — only when the customer consented.
              gpsConsentAcceptedAt,
            },
          });
          return { booking: plainBooking, finalQuote: quote };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );

      return NextResponse.json(
        { data: { booking, quote: finalQuote }, requestId },
        { status: 201 },
      );
    } catch (error) {
      if (error instanceof LoyaltyRedemptionError) {
        return NextResponse.json(
          {
            code: ErrorCode.INVALID_INPUT,
            message: error.message,
            statusCode: 400,
            requestId,
          },
          { status: 400 },
        );
      }
      if (error instanceof BookingUnavailableError) {
        // A TURNAROUND conflict is not a competing booking: the vehicle is
        // free for the requested dates' rental period but still inside the
        // post-return cleaning/inspection window of an earlier booking. Say
        // so, and when it becomes available, instead of implying someone
        // else took the slot.
        let message = 'Someone just booked that vehicle for those dates. Please choose another.';
        if (error.reason === 'VEHICLE_NOT_RENTABLE') {
          message = 'That vehicle is no longer available to rent.';
        } else if (error.reason === 'TURNAROUND') {
          const availableAt = error.blockedUntil ? ` at ${error.blockedUntil.toISOString()}` : '';
          message =
            'That vehicle is in its post-return cleaning and inspection window and cannot be ' +
            `collected yet. It becomes available${availableAt}. ` +
            'Please choose different dates or another vehicle.';
        }
        return NextResponse.json(
          {
            code: ErrorCode.VEHICLE_NOT_AVAILABLE,
            message,
            statusCode: 409,
            requestId,
            details: {
              reason: error.reason,
              ...(error.blockedUntil ? { blockedUntil: error.blockedUntil.toISOString() } : {}),
            },
          },
          { status: 409 },
        );
      }
      // A Serializable write conflict means a concurrent booking won the
      // race — the customer's own request is fine, so say so and let them
      // retry rather than showing a 500.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === 'P2034' || error.code === 'P2002')
      ) {
        return NextResponse.json(
          {
            code: ErrorCode.VEHICLE_NOT_AVAILABLE,
            message: 'That vehicle was just booked by someone else. Please try again.',
            statusCode: 409,
            requestId,
          },
          { status: 409 },
        );
      }
      return handleApiError(error, requestId);
    }
  } catch (error) {
    return handleApiError(error, requestId);
  }
};

/** A customer's own bookings. Scoped to the session's customer id — never
 * queryable across customers (the same rule the AI support agent follows,
 * PRD §6.16). */
export const GET = async (request: NextRequest) => {
  const requestId = request.headers.get('x-request-id') ?? crypto.randomUUID();

  try {
    const customerSession = await getCustomerSession();
    if (!customerSession) {
      return NextResponse.json(
        {
          code: ErrorCode.SESSION_INVALID,
          message: 'You need to sign in.',
          statusCode: 401,
          requestId,
        },
        { status: 401 },
      );
    }

    const { page, pageSize } = paginationQuerySchema.parse(
      Object.fromEntries(request.nextUrl.searchParams),
    );

    const where = { customerId: customerSession.id };
    const [bookings, total] = await Promise.all([
      prisma.booking.findMany({
        where,
        orderBy: { startDate: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { vehicle: { include: { vehicleType: true } } },
      }),
      prisma.booking.count({ where }),
    ]);

    return NextResponse.json(
      { data: { bookings, total, page, pageSize }, requestId },
      { status: 200 },
    );
  } catch (error) {
    return handleApiError(error, requestId);
  }
};
