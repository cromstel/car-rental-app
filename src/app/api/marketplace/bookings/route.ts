import { NextResponse, type NextRequest } from 'next/server';
import { Prisma } from '@prisma/client';

import { prisma } from '@/lib/db/prisma';
import { createBooking } from '@/lib/booking/create-booking';
import {
  BookingBranchMismatchError,
  BookingCustomerNotFoundError,
  BookingEligibilityError,
  BookingUnavailableError,
  BookingVehicleNotFoundError,
} from '@/lib/booking/errors';
import { InboundBookingValidationError, parseInboundBooking } from '@/lib/marketplace/inbound';
import { getMarketplaceAdapter } from '@/lib/marketplace';
import { getLogger } from '@/lib/logger';
import { checkRateLimit } from '@/lib/redis';
import {
  MARKETPLACE_SIGNATURE_HEADER,
  verifyMarketplaceWebhookSignature,
} from '@/lib/marketplace/auth';

/**
 * The inbound marketplace booking webhook — TODO-CHECKLIST.md §11
 * (PRD §6.12).
 *
 * THE DIRECTION OF TRUST. A partner tells CIT "this customer booked this
 * car for this window". Everything in that sentence is attacker-controlled
 * until the signature is verified, and even after that it is still a
 * CLAIM. So the order is:
 *
 *   1. Verify the HMAC over the RAW body. No signature, no booking.
 *   2. Parse and validate the body.
 *   3. Look the booking up by `partnerReference` — a retry must not create
 *      a second booking.
 *   4. Call the SAME `createBooking` module the direct route calls, with
 *      `sourceChannel: 'MARKETPLACE'`. That is what makes a partner
 *      booking pass through the standard KYC/eligibility, corporate-credit,
 *      availability and pricing rules rather than a parallel set of them.
 *
 * WHAT A PARTNER CANNOT DO. It cannot set a price (the quote is recomputed
 * server-side from the vehicle's rates and the active tax/fee rules), it
 * cannot bypass verification (the named customer must already be
 * VERIFIED, or the booking is refused exactly as a direct one would be),
 * it cannot book a vehicle that is not actually free, and it cannot spend
 * the customer's loyalty points (a partner has no customer session to spend
 * them from).
 *
 * GPS CONSENT. A partner cannot consent on a customer's behalf: Act 843
 * requires an explicit, recorded act from the customer. So a marketplace
 * booking is created with `gpsConsentAcceptedAt = NULL`, and live tracking
 * stays off for that rental until the customer consents through the normal
 * flow. The tracking read path and the GPS ingest both refuse on a null
 * stamp, so this is enforced rather than merely intended.
 */
export const POST = async (request: NextRequest) => {
  const requestId = request.headers.get('x-request-id') ?? crypto.randomUUID();

  // --- (1) Signature over the RAW body ------------------------------------
  // `request.text()` — never `request.json()`. The HMAC is computed over
  // the exact bytes the partner sent; re-serialising a parsed object would
  // change key order and whitespace and break the comparison.
  const rawBody = await request.text();

  let signatureValid: boolean;
  try {
    signatureValid = verifyMarketplaceWebhookSignature({
      rawBody,
      signatureHeader: request.headers.get(MARKETPLACE_SIGNATURE_HEADER),
    });
  } catch {
    // An unset secret is a DEPLOYMENT fault, not a forged request: every
    // legitimate webhook would be rejected, so this is a 500 that gets
    // noticed — never a 401 that looks like an attack while real bookings
    // silently never arrive.
    return NextResponse.json(
      {
        error: 'Webhook not configured',
        message:
          'The marketplace webhook secret is not configured, so this webhook cannot be verified.',
        requestId,
      },
      { status: 500 },
    );
  }

  if (!signatureValid) {
    return NextResponse.json(
      {
        error: 'Invalid signature',
        message: 'The marketplace webhook signature did not verify.',
        requestId,
      },
      { status: 401 },
    );
  }

  // Rate limit after signature verification. Limit: 30 req/min per IP.
  const ip =
    request.headers.get('x-forwarded-for')?.split(',')[0].trim() ??
    request.headers.get('x-real-ip') ??
    'unknown';
  const rateLimit = await checkRateLimit(`marketplace-bookings:${ip}`, 30, 60);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        code: 'RATE_LIMITED',
        message: 'Too many requests. Please try again later.',
        statusCode: 429,
        requestId,
      },
      {
        status: 429,
        headers: {
          'Retry-After': '60',
          'X-RateLimit-Limit': '30',
          'X-RateLimit-Remaining': '0',
        },
      },
    );
  }

  // --- (2) Parse + validate ------------------------------------------------
  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(rawBody);
  } catch {
    return NextResponse.json(
      {
        error: 'Invalid JSON',
        message: 'The webhook body was not valid JSON.',
        requestId,
      },
      { status: 400 },
    );
  }

  let inboundRequest: ReturnType<typeof parseInboundBooking>;
  try {
    inboundRequest = parseInboundBooking(parsedBody);
  } catch (error) {
    if (error instanceof InboundBookingValidationError) {
      return NextResponse.json(
        {
          error: 'Validation failed',
          message: error.message,
          details: error.issues,
          requestId,
        },
        { status: 400 },
      );
    }
    throw error;
  }

  const {
    partnerReference,
    vehicleId,
    pickupBranchId,
    dropoffBranchId,
    startDate,
    endDate,
    customerId,
    paymentMethod,
  } = inboundRequest;

  // --- (3) Idempotency -----------------------------------------------------
  // A partner that retries its webhook must resolve to the booking that
  // already exists. The lookup happens BEFORE any create, and the stored
  // reference is unique, so two concurrent deliveries cannot both win.
  const existing = await prisma.booking.findUnique({
    where: { marketplacePartnerReference: partnerReference },
    select: { id: true, status: true, totalGhs: true, startDate: true, endDate: true },
  });
  if (existing) {
    return NextResponse.json(
      {
        data: {
          bookingId: existing.id,
          status: existing.status,
          totalGhs: existing.totalGhs,
          period: { startDate: existing.startDate, endDate: existing.endDate },
          duplicate: true,
        },
        requestId,
      },
      { status: 200 },
    );
  }

  // --- (4) Create, through the SAME rules as a direct booking --------------
  try {
    const { booking, quote } = await createBooking({
      customerId,
      vehicleId,
      pickupBranchId,
      dropoffBranchId,
      startDate,
      endDate,
      paymentMethod,
      // A partner has no customer session to spend points from.
      pointsToRedeem: 0,
      // A partner cannot give GPS consent on the customer's behalf (Act 843).
      gpsConsentAcceptedAt: null,
      sourceChannel: 'MARKETPLACE',
      partnerReference,
    });

    // Give the adapter its hook — the partner-specific step (telling the
    // partner's own system CIT accepted the booking), if any. A failure
    // here is NOT a failed booking: the booking is already committed, so
    // the partner is told it succeeded and the error is logged. Making the
    // partner retry would risk a duplicate, which the idempotency lookup
    // above now handles, but a partner that retries a booking CIT already
    // accepted is worse than a partner that misses one confirmation.
    try {
      const adapter = getMarketplaceAdapter();
      const adapterResult = await adapter.handleInboundBooking(inboundRequest);
      if (!adapterResult.ok) {
        getLogger().error(
          {
            partnerReference,
            bookingId: booking.id,
            error: adapterResult.error,
          },
          'marketplace adapter declined the inbound booking notification',
        );
      }
    } catch (error) {
      getLogger().error(
        { partnerReference, bookingId: booking.id, error },
        'marketplace adapter threw while handling an inbound booking',
      );
    }

    return NextResponse.json(
      {
        data: {
          bookingId: booking.id,
          status: booking.status,
          totalGhs: quote.totalGhs,
          depositGhs: quote.depositGhs,
          period: { startDate: booking.startDate, endDate: booking.endDate },
          duplicate: false,
        },
        requestId,
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof BookingEligibilityError) {
      // The customer named by the partner has not passed verification, is
      // blacklisted, has an expired licence, or would breach their
      // corporate credit limit. The partner is told which rules failed so
      // it can tell its customer; the customer themselves are not exposed.
      return NextResponse.json(
        {
          error: 'Booking not permitted',
          message: 'The named customer is not eligible to book this vehicle.',
          details: { issues: error.issues },
          requestId,
        },
        { status: 403 },
      );
    }
    if (error instanceof BookingVehicleNotFoundError) {
      return NextResponse.json(
        { error: 'Vehicle not found', message: 'No such vehicle.', requestId },
        { status: 404 },
      );
    }
    if (error instanceof BookingCustomerNotFoundError) {
      return NextResponse.json(
        { error: 'Customer not found', message: 'No such customer.', requestId },
        { status: 404 },
      );
    }
    if (error instanceof BookingBranchMismatchError) {
      return NextResponse.json(
        {
          error: 'Invalid request',
          message: 'That vehicle is not at the selected pickup branch.',
          requestId,
        },
        { status: 400 },
      );
    }
    if (error instanceof BookingUnavailableError) {
      return NextResponse.json(
        {
          error: 'Vehicle unavailable',
          message: 'That vehicle is not free for the requested window.',
          details: {
            reason: error.reason,
            ...(error.blockedUntil ? { blockedUntil: error.blockedUntil.toISOString() } : {}),
          },
          requestId,
        },
        { status: 409 },
      );
    }
    // Two concurrent deliveries of the SAME partner reference raced, and the
    // unique index caught the loser. The winner's booking exists, so
    // resolve to it rather than reporting a failure the partner would then
    // retry into a duplicate.
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002' &&
      String(error.meta?.target ?? '').includes('marketplacePartnerReference')
    ) {
      const winner = await prisma.booking.findUnique({
        where: { marketplacePartnerReference: partnerReference },
        select: { id: true, status: true, totalGhs: true },
      });
      if (winner) {
        return NextResponse.json(
          {
            data: {
              bookingId: winner.id,
              status: winner.status,
              totalGhs: winner.totalGhs,
              duplicate: true,
            },
            requestId,
          },
          { status: 200 },
        );
      }
    }
    // A Serializable write conflict means a concurrent booking of the same
    // vehicle won the race.
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      (error.code === 'P2034' || error.code === 'P2002')
    ) {
      return NextResponse.json(
        {
          error: 'Vehicle unavailable',
          message: 'That vehicle was just booked by someone else.',
          requestId,
        },
        { status: 409 },
      );
    }
    throw error;
  }
};
