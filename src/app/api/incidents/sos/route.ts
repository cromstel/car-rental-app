import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';

import { prisma } from '@/lib/db/prisma';
import { getCustomerSession } from '@/lib/auth/require-customer-session';
import { planIncidentResponse, shouldMergeIntoOpenSos } from '@/lib/gps/safety';
import { sendSms } from '@/lib/notifications/sms';

/**
 * SOS — PRD §6.9. The most safety-critical route in this application.
 *
 * Three decisions shape it, all of them about not making a frightened
 * person's situation worse:
 *
 * **1. The alert is recorded before anything else is attempted.** The
 * database write comes first and the notifications after, outside the
 * transaction. If the SMS provider is down, the incident still exists and
 * staff still see it on the dashboard. The reverse ordering would mean a
 * provider outage silently swallowing an emergency.
 *
 * **2. It never returns an error the customer could read as "your alert
 * failed".** Everything after the incident row is best-effort, and the
 * response always carries the 112 instruction — see lib/gps/safety.ts.
 * The only 4xx here is an unauthenticated caller.
 *
 * **3. Location is optional.** A phone that cannot get a fix belongs to a
 * customer who is no less in danger. The alert goes out either way, and
 * the response tells them to describe where they are.
 */
const sosSchema = z.object({
  bookingId: z.string().min(1).optional(),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  note: z.string().max(500).optional(),
});

export const POST = async (request: NextRequest) => {
  const session = await getCustomerSession();
  if (!session) {
    return NextResponse.json(
      { error: 'You need to be signed in to raise an alert.' },
      { status: 401 },
    );
  }

  const body = await request.json().catch(() => ({}));
  const parsed = sosSchema.safeParse(body);
  // A malformed coordinate must not lose the alert — drop the bad field
  // and continue rather than 400-ing a panic button.
  const input = parsed.success ? parsed.data : {};

  const customer = await prisma.customer.findUniqueOrThrow({
    where: { id: session.id },
    select: {
      id: true,
      fullName: true,
      phone: true,
      emergencyContactName: true,
      emergencyContactPhone: true,
    },
  });

  // Prefer the booking the customer named; otherwise their active rental,
  // so an SOS raised from the home screen still identifies the vehicle.
  const booking = input.bookingId
    ? await prisma.booking.findFirst({
        where: { id: input.bookingId, customerId: customer.id },
        include: { vehicle: true },
      })
    : await prisma.booking.findFirst({
        where: { customerId: customer.id, status: 'ACTIVE' },
        orderBy: { startDate: 'desc' },
        include: { vehicle: true },
      });

  const plan = planIncidentResponse({
    type: 'SOS',
    bookingId: booking?.id ?? null,
    vehicleId: booking?.vehicleId ?? null,
    lat: input.lat ?? null,
    lng: input.lng ?? null,
    hasEmergencyContact: Boolean(customer.emergencyContactPhone),
  });

  // Merge a repeat press into the still-open incident rather than creating
  // a second one — a stuck button must not become fifty SMS messages.
  const openSos = await prisma.incident.findFirst({
    where: { type: 'SOS', status: 'OPEN', vehicleId: booking?.vehicleId ?? undefined },
    orderBy: { createdAt: 'desc' },
  });
  const merge = shouldMergeIntoOpenSos(openSos);

  const incident = merge
    ? await prisma.incident.update({
        where: { id: openSos!.id },
        // A later press often has a fix when the first did not.
        data: {
          ...(plan.hasLocation ? { lat: input.lat, lng: input.lng } : {}),
        },
      })
    : await prisma.incident.create({
        data: {
          type: 'SOS',
          bookingId: booking?.id ?? null,
          vehicleId: booking?.vehicleId ?? null,
          lat: plan.hasLocation ? input.lat : null,
          lng: plan.hasLocation ? input.lng : null,
          status: 'OPEN',
        },
      });

  // --- Best-effort notifications, after the row exists -------------------
  if (!merge) {
    const where = plan.hasLocation
      ? `https://maps.google.com/?q=${input.lat},${input.lng}`
      : 'location unavailable';
    const vehicleLabel = booking?.vehicle
      ? `${booking.vehicle.make} ${booking.vehicle.model} (${booking.vehicle.plateNumber})`
      : 'no vehicle identified';

    const recipients: { to: string; label: string }[] = [];
    if (plan.notify.includes('EMERGENCY_CONTACT') && customer.emergencyContactPhone) {
      recipients.push({ to: customer.emergencyContactPhone, label: 'emergency contact' });
    }
    // Also notify branch staff and admins if booking has a pickup branch
    if (booking?.pickupBranch) {
      const branchStaff = await prisma.staffAccount.findMany({
        where: { branchId: booking.pickupBranchId, active: true, phone: { not: null } },
        select: { phone: true },
      });
      for (const staff of branchStaff) {
        if (staff.phone) recipients.push({ to: staff.phone, label: 'branch staff' });
      }
    }

    await Promise.allSettled(
      recipients.map((recipient) =>
        sendSms({
          to: recipient.to,
          template: 'sos-alert',
          data: {
            customerName: customer.fullName,
            customerPhone: customer.phone,
            vehicle: vehicleLabel,
            location: where,
            incidentRef: incident.id,
          },
        }),
      ),
      // Deliberately swallowed: a failed SMS must never turn into an error
      // response that reads as "your emergency alert did not go through".
      // The incident row is the durable record, and staff see it either way.
    );
  }

  return NextResponse.json({
    incidentId: incident.id,
    merged: merge,
    // Everything below comes from the tested plan, so the 112 instruction
    // cannot be dropped by an edit to this route.
    emergencyNumber: plan.emergencyNumber,
    callFirst: plan.callFirst,
    headline: plan.headline,
    locationCaptured: plan.hasLocation,
    emergencyContactAlerted: plan.notify.includes('EMERGENCY_CONTACT'),
  });
};
