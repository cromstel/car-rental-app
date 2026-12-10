import { Prisma } from '@prisma/client';

import { prisma } from '@/lib/db/prisma';
import {
  BLOCKING_BOOKING_STATUSES,
  checkVehicleAvailability,
  resolveTurnaroundMinutes,
  type ExistingBooking,
} from '@/lib/booking/availability';
import { checkBookingEligibility, checkCorporateCredit } from '@/lib/booking/eligibility';
import { calculateTier, validatePointsRedemption } from '@/lib/loyalty';
import { quoteRental, type RentalQuote } from '@/lib/pricing';
import { resolveOneWayFeeGhs, toVehicleRates } from '@/lib/pricing/config';
import type { PrismaTransactionClient } from '@/lib/pricing/audit';
import type { BookingAddOns, BookingSourceChannel } from '@/types/booking';
import type { PaymentMethodName } from '@/types/payment';
import {
  BookingBranchMismatchError,
  BookingCustomerNotFoundError,
  BookingEligibilityError,
  BookingUnavailableError,
  BookingVehicleNotFoundError,
  LoyaltyRedemptionError,
} from './errors';

/**
 * The ONE booking-creation path — PRD §6.5, §6.6, and TODO-CHECKLIST.md §11.
 *
 * WHY THIS EXISTS AS A SHARED MODULE: a marketplace-originated booking must
 * pass through EXACTLY the same KYC/eligibility, pricing, corporate-credit
 * and availability rules as a direct one. Two copies of these rules would
 * drift, and a partner booking is exactly where a drift would matter most
 * (it would let a partner mint bookings for customers who have not been
 * verified). Both `POST /api/bookings` (direct, customer session) and
 * `POST /api/marketplace/bookings` (partner, server-to-server) call
 * `createBooking` below, so there is one implementation of the rules.
 *
 * The caller decides only two things this module treats as facts it is
 * told, never guesses:
 *   - `sourceChannel` — DIRECT for a customer-initiated booking,
 *     MARKETPLACE for a partner-originated one. The DIRECT route hard-codes
 *     it (a customer may not self-declare MARKETPLACE); the partner route
 *     sets it after verifying the partner's signature.
 *   - `gpsConsentAcceptedAt` — the Act 843 consent stamp, which only a
 *     customer can give. A partner-originated booking leaves it NULL, so
 *     GPS tracking stays switched off for that rental until the customer
 *     consents in the normal flow.
 *
 * Everything else — who is eligible, what it costs, whether the vehicle is
 * free — is decided here, from database state.
 */

export type CreateBookingArgs = {
  customerId: string;
  vehicleId: string;
  pickupBranchId: string;
  dropoffBranchId: string;
  startDate: Date;
  endDate: Date;
  addOns?: BookingAddOns;
  paymentMethod: PaymentMethodName;
  /** Loyalty points to redeem. 0 for partner bookings — points are a
   * customer-session action and a partner webhook has no customer
   * session to spend them from. */
  pointsToRedeem?: number;
  /** Act 843 consent stamp; NULL when the customer did not consent (or
   * when the booking came from a partner, which cannot consent). */
  gpsConsentAcceptedAt: Date | null;
  /** Which channel this booking arrived through. */
  sourceChannel: BookingSourceChannel;
  /**
   * Partner-assigned idempotency key (marketplace bookings only). Stored
   * so a partner retrying the same webhook resolves to the booking that
   * already exists instead of creating a second one.
   */
  partnerReference?: string;
};

export type CreateBookingResult = {
  booking: {
    id: string;
    customerId: string;
    vehicleId: string;
    pickupBranchId: string;
    dropoffBranchId: string;
    startDate: Date;
    endDate: Date;
    status: string;
    totalGhs: unknown;
    depositGhs: unknown;
    sourceChannel: string;
  };
  quote: RentalQuote;
};

/**
 * Create a booking, applying every rule that governs one.
 *
 * Throws (rather than returning a result) so the caller maps each failure
 * onto its own HTTP response — the direct route and the partner webhook
 * want slightly different wording, but not different RULES.
 */
export const createBooking = async (args: CreateBookingArgs): Promise<CreateBookingResult> => {
  const {
    customerId,
    vehicleId,
    pickupBranchId,
    dropoffBranchId,
    startDate,
    endDate,
    addOns,
    paymentMethod,
    pointsToRedeem = 0,
    gpsConsentAcceptedAt,
    sourceChannel,
    partnerReference,
  } = args;

  // --- (1) Eligibility ------------------------------------------------------
  const customer = await prisma.customer.findUnique({
    where: { id: customerId },
    include: { corporateProfile: true },
  });
  if (!customer) {
    throw new BookingCustomerNotFoundError();
  }

  const eligibilityIssues = checkBookingEligibility(
    {
      verificationStatus: customer.verificationStatus,
      emailVerified: customer.emailVerified,
      phoneVerified: customer.phoneVerified,
      blacklisted: customer.blacklisted,
      licenseExpiry: customer.licenseExpiry,
      // The deferred profile fields — collected at checkout rather than at
      // registration. A NULL here means "not supplied yet", which the
      // eligibility rules refuse the booking for (PROFILE_INCOMPLETE).
      residentialAddress: customer.residentialAddress,
      ghanaPostGpsCode: customer.ghanaPostGpsCode,
      idType: customer.idType,
      idNumber: customer.idNumber,
      licenseNumber: customer.licenseNumber,
    },
    endDate,
  );
  if (eligibilityIssues.length > 0) {
    throw new BookingEligibilityError('Booking not permitted', eligibilityIssues);
  }

  // --- Price the rental -----------------------------------------------------
  const [vehicle, feeRules, activeTaxRules] = await Promise.all([
    prisma.vehicle.findUnique({
      where: { id: vehicleId },
      include: { vehicleType: { include: { discountTiers: true } } },
    }),
    prisma.feeRule.findMany(),
    prisma.taxRule.findMany({ where: { active: true } }),
  ]);
  if (!vehicle) {
    throw new BookingVehicleNotFoundError();
  }
  if (vehicle.branchId !== pickupBranchId) {
    throw new BookingBranchMismatchError();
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

  // --- Corporate credit (invoice-billed bookings only) ----------------------
  if (paymentMethod === 'INVOICE') {
    const profile = customer.corporateProfile;
    if (customer.accountType !== 'CORPORATE' || !profile) {
      // PRD §6.6 / TODO-CHECKLIST.md §6: verify at the API layer, not just
      // the UI, that only Corporate accounts can select Invoice.
      throw new BookingEligibilityError(
        'Invoice billing is available to approved corporate accounts only.',
        [],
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
      throw new BookingEligibilityError('Booking not permitted', creditIssues);
    }
  }

  // --- Availability + create, atomically ------------------------------------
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

      // --- Loyalty redemption, read + deducted INSIDE this transaction -------
      // PRD §6.11 / TODO-CHECKLIST.md §10. The balance is read here (not
      // before the transaction) and re-validated here, so two concurrent
      // bookings cannot both spend the same points: at Serializable
      // isolation the loser hits a write conflict and gets a 409 rather
      // than an over-drawn balance.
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
            vatGhs: discountedQuote.taxLines.find((line) => line.name === 'VAT')?.amountGhs ?? 0,
            nhilGhs: discountedQuote.taxLines.find((line) => line.name === 'NHIL')?.amountGhs ?? 0,
            getfundGhs:
              discountedQuote.taxLines.find((line) => line.name === 'GETFund')?.amountGhs ?? 0,
            totalGhs: discountedQuote.totalGhs,
            // Act 843 consent stamp — only when the customer consented.
            gpsConsentAcceptedAt,
            sourceChannel,
            ...(partnerReference ? { marketplacePartnerReference: partnerReference } : {}),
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
          sourceChannel,
          ...(partnerReference ? { marketplacePartnerReference: partnerReference } : {}),
        },
      });
      return { booking: plainBooking, finalQuote: quote };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );

  return { booking, quote: finalQuote };
};
