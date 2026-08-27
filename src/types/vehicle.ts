import { z } from 'zod';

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

export const discountTierSchema = z.object({
  minDays: z.coerce.number().int().positive(),
  discountPct: z.coerce.number().min(0).max(100),
});
export type DiscountTierInput = z.infer<typeof discountTierSchema>;
export type DiscountTierFormInput = z.input<typeof discountTierSchema>;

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
