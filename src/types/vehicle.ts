import { z } from 'zod';

import { paginationQuerySchema } from '@/types/common';

/** Vehicle types at launch: Salon, SUV — extensible without a code change
 * (PRD §6.3), so this is a free-form name, not an enum of two literals. */
export const vehicleTypeSchema = z.object({
  name: z.string().min(2),
  baseDailyRateGhs: z.coerce.number().positive('Daily rate must be greater than 0'),
  depositGhs: z.coerce.number().nonnegative(),
  weekendMultiplier: z.coerce.number().positive().default(1),
  holidayMultiplier: z.coerce.number().positive().default(1),
});
export type VehicleTypeInput = z.infer<typeof vehicleTypeSchema>;
// `weekendMultiplier`/`holidayMultiplier` use `.default(1)` and every
// numeric field uses `z.coerce.number()` (form inputs arrive as strings) —
// both mean this schema's input shape (pre-parse, what a form's raw field
// values look like) differs from its output shape (`VehicleTypeInput`
// above, guaranteed numbers/defaults applied). `useForm`'s field-values
// generic needs the input shape; see VehicleTypeForm.tsx and
// BranchForm.tsx's identical comment for the general pattern.
export type VehicleTypeFormInput = z.input<typeof vehicleTypeSchema>;

/**
 * Multi-day discount tier — PRD §4/§6.4 ("7+ days" style discounts), managed
 * per vehicle type from the admin Pricing screen (TODO-CHECKLIST.md §4).
 *
 * `discountPct` is in (0, 100]: 0% would be indistinguishable from having no
 * tier at all, and anything above 100% would make the rental charge negative
 * (a refund the booking flow never asked for) — both rejected here and
 * re-validated server-side in the discount-tiers API route via
 * lib/pricing/tiers.validateTierFields.
 */
export const discountTierSchema = z.object({
  minDays: z.coerce.number().int().positive('Minimum days must be a positive whole number'),
  discountPct: z.coerce
    .number()
    .gt(0, 'Discount must be greater than 0%')
    .max(100, 'Discount cannot exceed 100% — that would make the charge negative'),
});
export type DiscountTierInput = z.infer<typeof discountTierSchema>;
export type DiscountTierFormInput = z.input<typeof discountTierSchema>;

/**
 * Create payload for POST /api/discount-tiers — a tier belongs to exactly one
 * vehicle type, so `vehicleTypeId` is required (and checked for existence
 * server-side). Duplicate `minDays` within the same type is rejected with a
 * 409 by the route: `resolveDiscountPct` picks the highest qualifying
 * `minDays`, so two tiers at the same threshold would be ambiguous.
 */
export const discountTierCreateSchema = discountTierSchema.extend({
  vehicleTypeId: z.string().min(1, 'Select a vehicle type'),
});
export type DiscountTierCreateInput = z.infer<typeof discountTierCreateSchema>;
export type DiscountTierCreateFormInput = z.input<typeof discountTierCreateSchema>;

/**
 * Update payload for PATCH /api/discount-tiers/[id]. Every field is
 * optional; `vehicleTypeId` may be changed to move a tier between types,
 * in which case the duplicate-`minDays` check runs against the target type.
 */
export const discountTierUpdateSchema = discountTierSchema
  .partial()
  .extend({ vehicleTypeId: z.string().min(1, 'Select a vehicle type').optional() });
export type DiscountTierUpdateInput = z.infer<typeof discountTierUpdateSchema>;

/**
 * List query for GET /api/discount-tiers — the shared pagination window plus
 * an optional vehicle-type filter.
 */
export const discountTierListQuerySchema = paginationQuerySchema.extend({
  vehicleTypeId: z.string().min(1).optional(),
});
export type DiscountTierListQuery = z.infer<typeof discountTierListQuerySchema>;

export const vehicleStatusSchema = z.enum(['AVAILABLE', 'BOOKED', 'MAINTENANCE', 'OUT_OF_SERVICE']);
export type VehicleStatus = z.infer<typeof vehicleStatusSchema>;

export const gpsProviderSchema = z.enum(['CARTRACK', 'TRAMIGO']);
export type GpsProviderName = z.infer<typeof gpsProviderSchema>;

export const vehicleSchema = z.object({
  branchId: z.string().min(1, 'Assign a home branch'),
  vehicleTypeId: z.string().min(1, 'Select a vehicle type'),
  make: z.string().min(1),
  model: z.string().min(1),
  year: z.coerce
    .number()
    .int()
    .min(1990)
    .max(new Date().getFullYear() + 1),
  color: z.string().optional(),
  plateNumber: z.string().min(4, 'Enter the license plate number'),
  vin: z.string().min(5, 'Enter the VIN'),
  transmission: z.enum(['AUTOMATIC', 'MANUAL']).optional(),
  fuelType: z.enum(['PETROL', 'DIESEL', 'HYBRID', 'ELECTRIC']).optional(),
  // Tank capacity in litres. The reference the fuel-level tier is measured
  // against — without it a "1/2" reading cannot become a litre count, so
  // litres consumed and shortfall could not be measured for this vehicle.
  fuelTankCapacityLitres: z.coerce.number().positive().optional(),
  seatingCapacity: z.coerce.number().int().positive().optional(),
  gpsDeviceId: z.string().optional(),
  gpsProvider: gpsProviderSchema.default('CARTRACK'),
  dailyRateOverrideGhs: z.coerce.number().positive().optional(),
});
export type VehicleInput = z.infer<typeof vehicleSchema>;
// Same input/output split as VehicleTypeFormInput above — `year`,
// `seatingCapacity`, `dailyRateOverrideGhs` are `z.coerce.number()` and
// `gpsProvider` has a `.default()`. See VehicleForm.tsx.
export type VehicleFormInput = z.input<typeof vehicleSchema>;

export const maintenanceLogSchema = z.object({
  vehicleId: z.string().min(1),
  description: z.string().min(3),
  odometerAtService: z.coerce.number().int().nonnegative().optional(),
  cost: z.coerce.number().nonnegative().optional(),
});
export type MaintenanceLogInput = z.infer<typeof maintenanceLogSchema>;
export type MaintenanceLogFormInput = z.input<typeof maintenanceLogSchema>;
