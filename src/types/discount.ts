import { z } from 'zod';

/** Discount Tier Configuration — PRD §6.4. Administrator only. */
export const discountTierCreateSchema = z.object({
  vehicleTypeId: z.string().min(1, 'Vehicle type is required'),
  minDays: z.coerce.number().int().positive('Minimum days must be a positive integer'),
  discountPct: z.coerce.number().min(0).max(100, 'Discount percentage must be between 0 and 100'),
});
export type DiscountTierCreateInput = z.infer<typeof discountTierCreateSchema>;

export const discountTierUpdateSchema = z
  .object({
    minDays: z.coerce.number().int().positive('Minimum days must be a positive integer').optional(),
    discountPct: z.coerce
      .number()
      .min(0)
      .max(100, 'Discount percentage must be between 0 and 100')
      .optional(),
  })
  .refine((data) => data.minDays !== undefined || data.discountPct !== undefined, {
    message: 'At least one field (minDays or discountPct) must be provided',
  });
export type DiscountTierUpdateInput = z.infer<typeof discountTierUpdateSchema>;
