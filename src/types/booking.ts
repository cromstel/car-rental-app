import { z } from 'zod';
import { paymentMethodSchema } from './payment';

/** Search & Booking — PRD §6.5. */
export const availabilitySearchSchema = z
  .object({
    branchId: z.string().min(1, 'Select a pickup branch'),
    dropoffBranchId: z.string().optional(), // one-way rental if different, PRD §6.2
    vehicleTypeId: z.string().optional(),
    startDate: z.coerce.date(),
    endDate: z.coerce.date(),
  })
  .refine((data) => data.endDate > data.startDate, {
    message: 'Return date must be after the pickup date',
    path: ['endDate'],
  });
export type AvailabilitySearchInput = z.infer<typeof availabilitySearchSchema>;

export const bookingAddOnsSchema = z.object({
  childSeat: z.boolean().default(false),
  additionalDriver: z.boolean().default(false),
  insuranceUpgrade: z.boolean().default(false),
});
export type BookingAddOns = z.infer<typeof bookingAddOnsSchema>;

export const createBookingSchema = z
  .object({
    vehicleId: z.string().min(1),
    pickupBranchId: z.string().min(1),
    dropoffBranchId: z.string().min(1),
    startDate: z.coerce.date(),
    endDate: z.coerce.date(),
    addOns: bookingAddOnsSchema.optional(),
    // Which method the customer intends to pay by. INVOICE is Corporate-
    // only and is re-verified server-side against the corporate profile's
    // approval status, suspension flag and credit limit — never trusted
    // from the client (PRD §6.6, IMPLEMENT.md §12).
    paymentMethod: paymentMethodSchema,
  })
  .refine((data) => data.endDate > data.startDate, {
    message: 'Return date must be after the pickup date',
    path: ['endDate'],
  });
export type CreateBookingInput = z.infer<typeof createBookingSchema>;
export type CreateBookingFormInput = z.input<typeof createBookingSchema>;

export const bookingStatusSchema = z.enum([
  'PENDING',
  'CONFIRMED',
  'ACTIVE',
  'COMPLETED',
  'CANCELLED',
  'NO_SHOW',
]);
export type BookingStatus = z.infer<typeof bookingStatusSchema>;

/** Cancellation — PRD §6.7. */
export const cancelBookingSchema = z.object({
  bookingId: z.string().min(1),
  reason: z.string().min(3).optional(),
});
export type CancelBookingInput = z.infer<typeof cancelBookingSchema>;

/** Handover & Return — PRD §6.10. */
export const inspectionReportSchema = z.object({
  bookingId: z.string().min(1),
  vehicleId: z.string().min(1),
  stage: z.enum(['PICKUP', 'RETURN']),
  fuelLevel: z.enum(['EMPTY', 'QUARTER', 'HALF', 'THREE_QUARTER', 'FULL']).optional(),
  mileage: z.coerce.number().int().nonnegative().optional(),
  notes: z.string().default(''),
  photoUrls: z.array(z.string().url()).default([]),
});
export type InspectionReportInput = z.infer<typeof inspectionReportSchema>;
