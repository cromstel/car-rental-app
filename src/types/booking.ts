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
    // Optional loyalty-points preview (PRD §6.11). The route is public, so
    // this only has an effect for a signed-in customer; the balance and the
    // 50%-of-base cap are re-checked server-side either way.
    pointsToRedeem: z.coerce.number().int().min(0).default(0),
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

/**
 * Where a booking came from — TODO-CHECKLIST.md §11 (Fleet Marketplace).
 *
 * EXACTLY two values, deliberately. A third channel would have to be added
 * to every channel-specific rule (payment handling, reporting, and the
 * commission decision CIT has not made yet) at the same time, so adding one
 * speculatively would be a promise the platform cannot keep.
 */
export const bookingSourceChannelSchema = z.enum(['DIRECT', 'MARKETPLACE']);
export type BookingSourceChannel = z.infer<typeof bookingSourceChannelSchema>;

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
    // Loyalty points to redeem against this booking (PRD §6.11). Optional and
    // defaulted to 0; the balance, the 50%-of-base cap and the rate are ALL
    // re-validated server-side inside the booking transaction — the client
    // value is only ever a request (TODO-CHECKLIST.md §10).
    pointsToRedeem: z.coerce.number().int().min(0).default(0),
    // Data Protection Act, 2012 (Act 843) — GPS location is personal data,
    // so consent must be an EXPLICIT, recorded act, never a default. A
    // boolean with no default makes a MISSING field a hard validation error
    // rather than a silent `false`: the customer has to say yes or no. The
    // route stamps `Booking.gpsConsentAcceptedAt` only when this is true
    // (TODO-CHECKLIST.md §15.9).
    gpsTrackingConsent: z.boolean({
      required_error: 'You must explicitly accept or decline GPS tracking for this rental.',
      invalid_type_error: 'You must explicitly accept or decline GPS tracking for this rental.',
    }),
    // Which channel the booking ARRIVED through (TODO-CHECKLIST.md §11).
    //
    // SECURITY: this field is accepted here only so the schema has ONE
    // definition of the channel vocabulary that both the direct route and
    // the partner webhook validate against. It is NOT trusted from the
    // client: `POST /api/bookings` OVERWRITES it with 'DIRECT' before it
    // reaches the database, so a customer cannot self-declare MARKETPLACE
    // and dodge any channel-specific rule. A MARKETPLACE booking is minted
    // only by the server-to-server partner path
    // (`POST /api/marketplace/bookings`), which sets it explicitly.
    // Default 'DIRECT' keeps direct bookings working with no body change.
    sourceChannel: bookingSourceChannelSchema.default('DIRECT'),
  })
  .refine((data) => data.endDate > data.startDate, {
    message: 'Return date must be after the pickup date',
    path: ['endDate'],
  });
/**
 * The type a CLIENT may send.
 *
 * This is `z.input`, not `z.infer`, and the difference is load-bearing:
 * `z.infer` has every field REQUIRED, so a caller must pass
 * `sourceChannel` — and a client that passed it would be declaring its own
 * channel. `z.input` has the defaulted fields OPTIONAL, so
 * `sourceChannel` can be omitted (and is then forced to 'DIRECT' by the
 * route), while `pointsToRedeem` can be omitted too.
 *
 * The server-side shape — what a validated booking actually IS — is
 * `z.infer`, exported as `ValidatedCreateBookingInput`.
 */
export type CreateBookingInput = z.input<typeof createBookingSchema>;
export type CreateBookingFormInput = z.input<typeof createBookingSchema>;
/** The validated, fully-defaulted booking — the server's own view of it. */
export type ValidatedCreateBookingInput = z.infer<typeof createBookingSchema>;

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
