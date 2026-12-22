/* eslint-disable @typescript-eslint/no-unused-vars -- Re-exports are intentional for public API consumers */
/**
 * Price calculation entry point for the booking flow.
 * Re-exports from the modular pricing system for convenient imports.
 *
 * This module serves as the single entry point for all pricing-related
 * operations across the application, ensuring consistency in how prices
 * are calculated and displayed.
 */

export {
  quoteRental,
  type RentalQuote,
  type RentalDayLine,
  type QuoteRentalArgs,
  type VehicleRates,
  type DiscountTier,
  calculateExtraFees,
  type ExtraFeeRates,
  type ReturnCondition,
  type ExtraFeeLine,
  type ExtraFeeResult,
  settleDeposit,
  rentalDayCount,
  resolveDiscountPct,
} from '@/lib/pricing/index';

export {
  toVehicleRates,
  type VehicleTypeRatesRow,
  type VehicleRatesRow,
  type FeeRuleRow,
  resolveDailyRateGhs,
  resolveOneWayFeeGhs,
  MissingFeeConfigError,
} from '@/lib/pricing/config';

export {
  calculateTax,
  type ActiveTaxRule,
  type TaxBreakdownLine,
  type TaxCalculationResult,
} from '@/lib/tax';

export type PriceBreakdown = {
  baseAmountGhs: number;
  discountGhs: number;
  loyaltyDiscountGhs: number;
  totalDiscountGhs: number;
  oneWayFeeGhs: number;
  taxableAmountGhs: number;
  taxLines: { name: string; ratePct: number; amountGhs: number }[];
  totalTaxGhs: number;
  totalGhs: number;
  depositGhs: number;
  totalDueAtBookingGhs: number;
};

export type BookingPriceInput = {
  vehicleId: string;
  startDate: Date;
  endDate: Date;
  pickupBranchId: string;
  dropoffBranchId: string;
  customerId?: string;
  pointsToRedeem?: number;
  addOns?: {
    childSeat?: boolean;
    additionalDriver?: boolean;
    insuranceUpgrade?: boolean;
  };
};

/**
 * Calculate the complete price breakdown for a booking.
 * This function coordinates all pricing components: daily rates, discounts,
 * one-way fees, taxes, and loyalty redemption.
 */
export const calculatePrice = async (input: BookingPriceInput): Promise<PriceBreakdown> => {
  const { prisma } = await import('@/lib/db/prisma');
  const { checkBookingEligibility, checkCorporateCredit } =
    await import('@/lib/booking/eligibility');
  const { validatePointsRedemption } = await import('@/lib/loyalty');
  const { toVehicleRates, resolveOneWayFeeGhs, feeRulesToExtraFeeRates } =
    await import('@/lib/pricing/config');
  const { quoteRental, rentalDayCount } = await import('@/lib/pricing/index');
  const { calculateTax } = await import('@/lib/tax');

  // Fetch vehicle and related data
  const [vehicle, feeRules, activeTaxRules, customer, loyaltyAccount] = await Promise.all([
    prisma.vehicle.findUnique({
      where: { id: input.vehicleId },
      include: {
        vehicleType: {
          include: { discountTiers: true },
        },
        branch: true,
      },
    }),
    prisma.feeRule.findMany(),
    prisma.taxRule.findMany({ where: { active: true } }),
    input.customerId
      ? prisma.customer.findUnique({
          where: { id: input.customerId },
          include: { corporateProfile: true, loyaltyAccount: true },
        })
      : Promise.resolve(null),
    input.customerId
      ? prisma.loyaltyAccount.findUnique({
          where: { customerId: input.customerId },
          select: { pointsBalance: true, tier: true },
        })
      : Promise.resolve(null),
  ]);

  if (!vehicle) {
    throw new Error('Vehicle not found');
  }

  // Check branch match
  if (vehicle.branchId !== input.pickupBranchId) {
    throw new Error('Vehicle not at selected pickup branch');
  }

  // Check customer eligibility if customer ID provided
  if (customer) {
    const issues = checkBookingEligibility(
      {
        verificationStatus: customer.verificationStatus,
        emailVerified: customer.emailVerified,
        phoneVerified: customer.phoneVerified,
        blacklisted: customer.blacklisted,
        licenseExpiry: customer.licenseExpiry,
        residentialAddress: customer.residentialAddress,
        ghanaPostGpsCode: customer.ghanaPostGpsCode,
        idType: customer.idType,
        idNumber: customer.idNumber,
        licenseNumber: customer.licenseNumber,
      },
      input.endDate,
    );

    if (issues.length > 0) {
      throw new Error(`Booking eligibility issues: ${issues.map((i) => i.code).join(', ')}`);
    }
  }

  // Calculate loyalty discount if points to redeem
  let loyaltyDiscountGhs = 0;
  if (input.pointsToRedeem && input.pointsToRedeem > 0 && loyaltyAccount) {
    const days = rentalDayCount(input.startDate, input.endDate);
    const subtotalGhs =
      Number(vehicle.dailyRateOverrideGhs ?? vehicle.vehicleType.baseDailyRateGhs) * days;
    const validation = validatePointsRedemption(
      input.pointsToRedeem,
      loyaltyAccount.pointsBalance,
      subtotalGhs,
    );

    if (validation.valid) {
      loyaltyDiscountGhs = validation.discountGhs;
    } else {
      throw new Error(validation.error ?? 'Invalid points redemption');
    }
  }

  // Build vehicle rates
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

  // Calculate one-way fee
  const feeRuleRows = feeRules.map((rule) => ({
    code: rule.code,
    amountGhs: Number(rule.amountGhs),
    active: rule.active,
  }));
  const oneWayFeeGhs = resolveOneWayFeeGhs(
    feeRuleRows,
    input.pickupBranchId,
    input.dropoffBranchId,
  );

  // Calculate taxes
  const taxRules = activeTaxRules.map((rule) => ({
    name: rule.name,
    ratePct: Number(rule.ratePct),
  }));

  // Generate quote
  const quote = quoteRental({
    startDate: input.startDate,
    endDate: input.endDate,
    rates,
    oneWayFeeGhs,
    activeTaxRules: taxRules,
    loyaltyDiscountGhs,
  });

  return {
    baseAmountGhs: quote.subtotalGhs,
    discountGhs: quote.discountGhs,
    loyaltyDiscountGhs: quote.loyaltyDiscountGhs,
    totalDiscountGhs: quote.totalDiscountGhs,
    oneWayFeeGhs: quote.oneWayFeeGhs,
    taxableAmountGhs: quote.taxableAmountGhs,
    taxLines: quote.taxLines,
    totalTaxGhs: quote.totalTaxGhs,
    totalGhs: quote.totalGhs,
    depositGhs: quote.depositGhs,
    totalDueAtBookingGhs: quote.totalDueAtBookingGhs,
  };
};

// Re-export utility functions for use in other modules
export { isGhanaPublicHoliday, isWeekend } from '@/lib/holidays/ghana';
export { BLOCKING_BOOKING_STATUSES } from '@/lib/booking/availability';
export {
  calculateCancellationSettlement,
  resolveCancellationTier,
} from '@/lib/booking/cancellation';
