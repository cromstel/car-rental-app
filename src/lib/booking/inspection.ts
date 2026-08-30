import type { ReturnCondition } from '@/lib/pricing';

/**
 * Pure logic for the pickup/return inspection flow — PRD §6.10. Deliberately
 * separate from execute-inspection.ts (the Prisma shell), same split as
 * cancellation.ts/execute-cancellation.ts: this half is unit-tested with no
 * database, that half is proven against a real database in
 * verify-handover.ts.
 */

const MS_PER_HOUR = 1000 * 60 * 60;
const MS_PER_DAY = MS_PER_HOUR * 24;

export const isPickupEligibleStatus = (status: string): boolean => status === 'CONFIRMED';
export const isReturnEligibleStatus = (status: string): boolean => status === 'ACTIVE';

/** Contracted rental length in whole days, from the booked dates — not the
 * actual return time, so the included-mileage allowance reflects what was
 * booked rather than rewarding a late return with extra free kilometres. */
export const contractedRentalDays = (startDate: Date, endDate: Date): number =>
  Math.max(1, Math.ceil((endDate.getTime() - startDate.getTime()) / MS_PER_DAY));

/** Hours past the scheduled return time, floored at zero for an on-time or
 * early return. */
export const hoursLateAt = (scheduledEndDate: Date, returnedAt: Date): number =>
  Math.max(0, (returnedAt.getTime() - scheduledEndDate.getTime()) / MS_PER_HOUR);

export type BuildReturnConditionArgs = {
  startDate: Date;
  endDate: Date;
  returnedAt: Date;
  pickupMileage: number;
  returnMileage: number;
  needsCleaning: boolean;
  fuelShortfallLitres: number;
};

/** Turns raw inspection readings into the `ReturnCondition` shape
 * `calculateExtraFees` (lib/pricing) already knows how to price. */
export const buildReturnCondition = (args: BuildReturnConditionArgs): ReturnCondition => {
  if (args.returnMileage < args.pickupMileage) {
    throw new Error('Return mileage cannot be less than the pickup mileage');
  }
  return {
    rentalDays: contractedRentalDays(args.startDate, args.endDate),
    hoursLate: hoursLateAt(args.endDate, args.returnedAt),
    kmDriven: args.returnMileage - args.pickupMileage,
    needsCleaning: args.needsCleaning,
    fuelShortfallLitres: args.fuelShortfallLitres,
  };
};
