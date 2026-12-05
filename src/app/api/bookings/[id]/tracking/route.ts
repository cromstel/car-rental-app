import { NextResponse } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { getCustomerSession } from '@/lib/auth/require-customer-session';
import { getVehicleLocation } from '@/lib/gps';

/**
 * Live location of the vehicle on the customer's OWN active booking —
 * PRD §6.8's customer-facing half.
 *
 * Every other GPS route (api/gps/trips, api/gps/fleet, api/geofences) is
 * staff-only and stays that way: those expose the whole fleet. This one is
 * deliberately narrow, and the narrowing is the security control:
 *
 *   1. an authenticated customer,
 *   2. who owns this booking (same 404 as "not found" on a mismatch, so a
 *      guessed id cannot be confirmed — matching [id]/cancel/route.ts), and
 *   3. only while the booking is ACTIVE.
 *
 * (3) matters: a customer has no reason to watch a vehicle before they
 * collect it or after they return it, and allowing it would turn a past
 * rental into an indefinite tracking feed on a vehicle someone else is now
 * driving.
 *
 * `degraded` is passed through to the client rather than hidden — a stale
 * position shown confidently during a vendor outage is worse than one
 * shown with a warning (see the note in lib/gps/index.ts).
 *
 * **CONSENT IS A FOURTH GATE, AND IT IS THE ONE THAT CANNOT BE TRADELED
 * AWAY.** Data Protection Act, 2012 (Act 843) makes a vehicle's live
 * location personal data, and consent to process it must be freely given,
 * specific and recorded. So the route refuses outright when
 * `gpsConsentAcceptedAt` is null — the customer did not consent (or
 * consented in a booking created before consent capture existed), and
 * returning a position anyway would be processing personal data without
 * a lawful basis. This is a LEGAL requirement, not a technical
 * inconvenience or a missing feature: a 403 here is the system working,
 * and it must not be softened into a "temporarily unavailable" message
 * that a customer might retry through. The refusal deliberately says so
 * in plain words (TODO-CHECKLIST.md §15.9).
 */
export const GET = async (_request: Request, { params }: { params: Promise<{ id: string }> }) => {
  const customerSession = await getCustomerSession();
  if (!customerSession) {
    return NextResponse.json({ error: 'You need to sign in.' }, { status: 401 });
  }

  const { id } = await params;

  const booking = await prisma.booking.findUnique({
    where: { id },
    select: {
      id: true,
      customerId: true,
      status: true,
      startDate: true,
      endDate: true,
      gpsConsentAcceptedAt: true,
      vehicle: {
        select: { id: true, plateNumber: true, make: true, model: true, color: true },
      },
    },
  });

  if (!booking || booking.customerId !== customerSession.id) {
    return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
  }

  if (booking.status !== 'ACTIVE') {
    return NextResponse.json(
      {
        error: 'Live tracking is only available while a rental is active.',
        status: booking.status,
      },
      { status: 409 },
    );
  }

  // Act 843 — no recorded consent, no live location. This check comes AFTER
  // the ownership and ACTIVE checks so that a stranger's booking still 404s
  // and an inactive one still 409s; only the owner of a live rental ever
  // reaches this branch, and for them the answer is a clear, non-retryable
  // refusal rather than a position.
  if (!booking.gpsConsentAcceptedAt) {
    return NextResponse.json(
      {
        error:
          'GPS tracking was not consented to for this booking, so live location is not available. ' +
          'Under the Data Protection Act, 2012 (Act 843) we can only track a vehicle with your recorded consent. ' +
          'Please contact CIT Car Rentals if you would like to consent for this rental.',
        code: 'GPS_CONSENT_REQUIRED',
        consentAccepted: false,
      },
      { status: 403 },
    );
  }

  try {
    const location = await getVehicleLocation(booking.vehicle.id);
    return NextResponse.json({
      booking: {
        id: booking.id,
        status: booking.status,
        startDate: booking.startDate,
        endDate: booking.endDate,
        gpsConsentAcceptedAt: booking.gpsConsentAcceptedAt,
      },
      vehicle: booking.vehicle,
      location,
    });
  } catch (error) {
    // A vehicle with no GPS device, or a provider that is down entirely.
    // 503 rather than 500: it is a dependency being unavailable, not this
    // app being broken, and the client should retry rather than treat the
    // booking as untrackable forever.
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : 'Vehicle location is temporarily unavailable',
      },
      { status: 503 },
    );
  }
};
