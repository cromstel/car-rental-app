import { z } from 'zod';

import { paymentMethodSchema } from '@/types/payment';
import type { InboundBookingRequest } from './contract';

/**
 * Inbound marketplace booking webhook — the partner-to-CIT direction of
 * TODO-CHECKLIST.md §11.
 *
 * This module is pure (no Prisma, no I/O): the wire schema and the mapping
 * to the internal `InboundBookingRequest` are unit-tested without a
 * database. The route (`src/app/api/marketplace/bookings/route.ts`) does
 * signature verification first, then calls `parseInboundBooking`.
 *
 * IDEMPOTENCY: `partnerReference` is the idempotency key. A partner retrying
 * the same webhook must not create two bookings, so the route looks up an
 * existing booking by that reference before creating anything (see
 * `marketplacePartnerReferenceSchema` on the Booking model) and returns
 * the original booking on a repeat delivery.
 *
 * SECURITY: every field here is attacker-controlled once the signature
 * gate is passed, so NOTHING is trusted — `vehicleId` must exist and be at
 * the named pickup branch, the customer must exist and pass the SAME
 * `checkBookingEligibility` as a direct booking, and the price is always
 * recomputed server-side by `quoteRental`, never taken from the body.
 */
export const inboundBookingSchema = z
  .object({
    // Partner-assigned reference; unique per partner booking attempt.
    partnerReference: z.string().min(1).max(200),
    vehicleId: z.string().min(1),
    pickupBranchId: z.string().min(1),
    dropoffBranchId: z.string().min(1),
    startDate: z.coerce.date(),
    endDate: z.coerce.date(),
    // The CIT customer the partner is booking on behalf of. The partner
    // must have onboarded this customer through CIT's normal KYC first —
    // marketplace origin does NOT bypass verification (checklist §11).
    customerId: z.string().min(1),
    paymentMethod: paymentMethodSchema,
    customerEmail: z.string().email().optional(),
    customerPhone: z.string().optional(),
  })
  .refine((data) => data.endDate > data.startDate, {
    message: 'Return date must be after the pickup date',
    path: ['endDate'],
  });
export type InboundBookingInput = z.input<typeof inboundBookingSchema>;

export class InboundBookingValidationError extends Error {
  readonly issues: z.ZodIssue[];

  constructor(error: z.ZodError) {
    super('Inbound marketplace booking failed validation');
    this.name = 'InboundBookingValidationError';
    this.issues = error.issues;
  }
}

/** Parse + validate a raw webhook body into the internal request shape. */
export const parseInboundBooking = (body: unknown): InboundBookingRequest => {
  const parsed = inboundBookingSchema.safeParse(body);
  if (!parsed.success) {
    throw new InboundBookingValidationError(parsed.error);
  }
  return parsed.data as InboundBookingRequest;
};

/** The wire-level idempotency envelope a partner POSTs. */
export const inboundBookingEnvelopeSchema = z.object({
  event: z.literal('booking.created'),
  data: inboundBookingSchema,
});

export type InboundBookingEnvelope = z.infer<typeof inboundBookingEnvelopeSchema>;

export const parseInboundBookingEnvelope = (body: unknown): InboundBookingEnvelope => {
  const parsed = inboundBookingEnvelopeSchema.safeParse(body);
  if (!parsed.success) {
    throw new InboundBookingValidationError(parsed.error);
  }
  return parsed.data;
};
