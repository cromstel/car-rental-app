import { NextResponse, type NextRequest } from 'next/server';
import { Prisma } from '@prisma/client';

import { prisma } from '@/lib/db/prisma';
import { getCustomerSession } from '@/lib/auth/require-customer-session';
import { createBooking } from '@/lib/booking/create-booking';
import {
  BookingBranchMismatchError,
  BookingCustomerNotFoundError,
  BookingEligibilityError,
  BookingUnavailableError,
  BookingVehicleNotFoundError,
  LoyaltyRedemptionError,
} from '@/lib/booking/errors';

import { createBookingSchema } from '@/types/booking';
import { paginationQuerySchema } from '@/types/common';
import { handleApiError } from '@/lib/api-error';
import { ErrorCode } from '@/lib/errors';

/**
 * Booking creation — PRD §6.5, §6.6. This is the route where four separate
 * rules all have to hold at once, so it is worth being explicit about the
 * order and about which of them are race-sensitive:
 *
 *   1. Authenticated customer          (session, re-checked server-side)
 *   2. Eligible to book                (verification + licence, §6.5/§6.1)
 *   3. Vehicle genuinely free          (§6.5 — RACE-SENSITIVE)
 *   4. Corporate credit available      (§6.6, invoice-billed only)
 *
 * Only (3) can change between checking and acting, because another
 * customer can book the same vehicle in the gap. It is therefore
 * re-checked INSIDE the transaction that creates the booking, at
 * Serializable isolation — checking availability before opening the
 * transaction would be a textbook time-of-check/time-of-use bug that shows
 * up exactly when the system is busiest.
 *
 * **THE RULES LIVE IN `lib/booking/create-booking.ts`, NOT HERE.** This
 * route used to carry its own inline copy of all four rules, and a
 * marketplace-originated booking (TODO-CHECKLIST.md §11) would have needed
 * a second copy — two copies of the eligibility/credit/availability rules
 * drift, and a partner booking is exactly where a drift matters most (it
 * would let a partner mint bookings for customers who have not been
 * verified). Both `POST /api/bookings` (direct, customer session) and
 * `POST /api/marketplace/bookings` (partner, server-to-server) now call
 * the SAME `createBooking` module, so there is one implementation of the
 * rules and this route only decides how to WORD a refusal.
 *
 * Honest limit: Serializable is the strongest guarantee available through
 * Prisma against both of this project's targets, and on MySQL/InnoDB it
 * takes gap locks that make the double-book genuinely impossible. Under
 * heavy contention a losing transaction surfaces as a write conflict
 * rather than silent corruption — handled below and returned as a 409 the
 * customer can retry. The stronger long-term fix is a database-level
 * exclusion constraint on (vehicleId, period), which neither MySQL nor
 * SQLite supports natively; flagged in PROGRESS.md rather than pretended
 * away.
 */

export const POST = async (request: NextRequest) => {
  const requestId = request.headers.get('x-request-id') ?? crypto.randomUUID();

  try {
    const customerSession = await getCustomerSession();
    if (!customerSession) {
      return NextResponse.json(
        {
          code: ErrorCode.SESSION_INVALID,
          message: 'You need to sign in to book.',
          statusCode: 401,
          requestId,
        },
        { status: 401 },
      );
    }

    const body = await request.json();
    const parsed = createBookingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          code: ErrorCode.VALIDATION_FAILED,
          message: 'Validation failed',
          statusCode: 400,
          details: { issues: parsed.error.flatten() },
          requestId,
        },
        { status: 400 },
      );
    }
    const {
      vehicleId,
      pickupBranchId,
      dropoffBranchId,
      startDate,
      endDate,
      addOns,
      paymentMethod,
      pointsToRedeem,
      gpsTrackingConsent,
    } = parsed.data;

    // TODO-CHECKLIST.md §11 — `sourceChannel` is NOT client-declared on
    // this route. This is a CUSTOMER-INITIATED booking, so the channel is
    // DIRECT by definition, whatever the body said. A client that could set
    // MARKETPLACE here could opt itself out of any channel-specific rule
    // (and, once CIT decides on marketplace commission, out of the fee it
    // owes) simply by adding a field to its JSON. The MARKETPLACE channel
    // is minted only by the authenticated server-to-server partner path
    // (`POST /api/marketplace/bookings`).
    const sourceChannel = 'DIRECT' as const;

    // Data Protection Act, 2012 (Act 843) — GPS location is personal data, so
    // consent must be recorded when (and only when) the customer actually gave
    // it. `gpsTrackingConsent === true` stamps `gpsConsentAcceptedAt` below;
    // `false` deliberately leaves it NULL — a null timestamp is the auditable
    // record that tracking was NOT consented to, and the tracking read path
    // plus GPS ingestion both refuse on null (TODO-CHECKLIST.md §15.9).
    const gpsConsentAcceptedAt = gpsTrackingConsent ? new Date() : null;

    try {
      // --- (2)(3)(4) Eligibility, pricing, availability, corporate credit ----
      //
      // All four rules, and the atomicity that binds them, live in
      // `lib/booking/create-booking.ts`. This route adds nothing but the
      // customer-facing WORDING of each refusal (see the catch below), so a
      // marketplace-originated booking (TODO-CHECKLIST.md §11) goes through
      // exactly the same rules as this one.
      const { booking, quote: finalQuote } = await createBooking({
        customerId: customerSession.id,
        vehicleId,
        pickupBranchId,
        dropoffBranchId,
        startDate,
        endDate,
        addOns,
        paymentMethod,
        pointsToRedeem,
        // Act 843 consent stamp — only when the customer consented.
        gpsConsentAcceptedAt,
        // Forced to DIRECT above — never taken from the request body.
        sourceChannel,
      });

      return NextResponse.json(
        { data: { booking, quote: finalQuote }, requestId },
        { status: 201 },
      );
    } catch (error) {
      // The shared module raises one error class per refusal reason. Each
      // maps onto the status the customer should see — and the wording is
      // this route's business, not the module's, so a partner webhook can
      // phrase the same refusal differently for its own protocol.
      if (error instanceof BookingEligibilityError) {
        return NextResponse.json(
          {
            code: ErrorCode.FORBIDDEN,
            message: 'Booking not permitted',
            statusCode: 403,
            details: { issues: error.issues },
            requestId,
          },
          { status: 403 },
        );
      }
      if (error instanceof BookingVehicleNotFoundError) {
        return NextResponse.json(
          {
            code: ErrorCode.VEHICLE_NOT_FOUND,
            message: 'Vehicle not found',
            statusCode: 404,
            requestId,
          },
          { status: 404 },
        );
      }
      if (error instanceof BookingBranchMismatchError) {
        return NextResponse.json(
          {
            code: ErrorCode.INVALID_INPUT,
            message: 'That vehicle is not at the selected pickup branch.',
            statusCode: 400,
            requestId,
          },
          { status: 400 },
        );
      }
      if (error instanceof BookingCustomerNotFoundError) {
        // The session names a customer who no longer exists — a deleted
        // account with a live session, not a client mistake.
        return NextResponse.json(
          {
            code: ErrorCode.CUSTOMER_NOT_FOUND,
            message: 'Account not found',
            statusCode: 404,
            requestId,
          },
          { status: 404 },
        );
      }
      if (error instanceof LoyaltyRedemptionError) {
        return NextResponse.json(
          {
            code: ErrorCode.INVALID_INPUT,
            message: error.message,
            statusCode: 400,
            requestId,
          },
          { status: 400 },
        );
      }
      if (error instanceof BookingUnavailableError) {
        // A TURNAROUND conflict is not a competing booking: the vehicle is
        // free for the requested dates' rental period but still inside the
        // post-return cleaning/inspection window of an earlier booking. Say
        // so, and when it becomes available, instead of implying someone
        // else took the slot.
        let message = 'Someone just booked that vehicle for those dates. Please choose another.';
        if (error.reason === 'VEHICLE_NOT_RENTABLE') {
          message = 'That vehicle is no longer available to rent.';
        } else if (error.reason === 'TURNAROUND') {
          const availableAt = error.blockedUntil ? ` at ${error.blockedUntil.toISOString()}` : '';
          message =
            'That vehicle is in its post-return cleaning and inspection window and cannot be ' +
            `collected yet. It becomes available${availableAt}. ` +
            'Please choose different dates or another vehicle.';
        }
        return NextResponse.json(
          {
            code: ErrorCode.VEHICLE_NOT_AVAILABLE,
            message,
            statusCode: 409,
            requestId,
            details: {
              reason: error.reason,
              ...(error.blockedUntil ? { blockedUntil: error.blockedUntil.toISOString() } : {}),
            },
          },
          { status: 409 },
        );
      }
      // A Serializable write conflict means a concurrent booking won the
      // race — the customer's own request is fine, so say so and let them
      // retry rather than showing a 500.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === 'P2034' || error.code === 'P2002')
      ) {
        return NextResponse.json(
          {
            code: ErrorCode.VEHICLE_NOT_AVAILABLE,
            message: 'That vehicle was just booked by someone else. Please try again.',
            statusCode: 409,
            requestId,
          },
          { status: 409 },
        );
      }
      return handleApiError(error, requestId);
    }
  } catch (error) {
    return handleApiError(error, requestId);
  }
};

/** A customer's own bookings. Scoped to the session's customer id — never
 * queryable across customers (the same rule the AI support agent follows,
 * PRD §6.16). */
export const GET = async (request: NextRequest) => {
  const requestId = request.headers.get('x-request-id') ?? crypto.randomUUID();

  try {
    const customerSession = await getCustomerSession();
    if (!customerSession) {
      return NextResponse.json(
        {
          code: ErrorCode.SESSION_INVALID,
          message: 'You need to sign in.',
          statusCode: 401,
          requestId,
        },
        { status: 401 },
      );
    }

    const { page, pageSize } = paginationQuerySchema.parse(
      Object.fromEntries(request.nextUrl.searchParams),
    );

    const where = { customerId: customerSession.id };
    const [bookings, total] = await Promise.all([
      prisma.booking.findMany({
        where,
        orderBy: { startDate: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { vehicle: { include: { vehicleType: true } } },
      }),
      prisma.booking.count({ where }),
    ]);

    return NextResponse.json(
      { data: { bookings, total, page, pageSize }, requestId },
      { status: 200 },
    );
  } catch (error) {
    return handleApiError(error, requestId);
  }
};
