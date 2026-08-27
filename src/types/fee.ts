import { z } from 'zod';

/**
 * Extra-fee configuration — PRD §6.4. Maintained by Finance/Billing Admin
 * in the Pricing screen, never hard-coded (same principle as TaxRule,
 * §6.4a). `code` is the stable key application code looks up by; `label`
 * is what staff and customers read.
 */
export const feeRuleCodeSchema = z.enum([
  'LATE_RETURN_PER_HOUR',
  'LATE_RETURN_GRACE_HOURS',
  'EXCESS_MILEAGE_PER_KM',
  'INCLUDED_KM_PER_DAY',
  'CLEANING',
  'FUEL_SHORTFALL_PER_LITRE',
  'ONE_WAY_TRANSFER',
]);
export type FeeRuleCode = z.infer<typeof feeRuleCodeSchema>;

export const feeRuleUnitSchema = z.enum([
  'PER_HOUR',
  'PER_KM',
  'PER_LITRE',
  'FLAT',
  'KM_PER_DAY',
  'HOURS',
]);
export type FeeRuleUnit = z.infer<typeof feeRuleUnitSchema>;

export const feeRuleUpdateSchema = z.object({
  amountGhs: z.coerce.number().nonnegative('A fee cannot be negative'),
  active: z.boolean().optional(),
});
export type FeeRuleUpdateInput = z.infer<typeof feeRuleUpdateSchema>;
export type FeeRuleUpdateFormInput = z.input<typeof feeRuleUpdateSchema>;

/** Human-readable unit suffixes for the Pricing screen. */
export const FEE_UNIT_LABELS: Record<FeeRuleUnit, string> = {
  PER_HOUR: 'GHS / hour',
  PER_KM: 'GHS / km',
  PER_LITRE: 'GHS / litre',
  FLAT: 'GHS',
  KM_PER_DAY: 'km / day',
  HOURS: 'hours',
};
