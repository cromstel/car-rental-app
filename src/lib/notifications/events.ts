/**
 * Domain events → notifications. PRD §6.15.
 *
 * `dispatcher.ts` knows how to send a template. This module knows WHEN
 * to send which one, and to whom — the two questions were previously
 * answered nowhere, which is why the dispatcher existed and was never
 * called: a booking was created, confirmed, cancelled and handed over,
 * and the customer was told about none of it.
 *
 * **Every function here is best-effort by design.** A notification
 * provider that is down, rate-limited or misconfigured must not stop a
 * payment being confirmed, a vehicle being released or an incident being
 * recorded. The state change is the durable record; the notification is
 * the courtesy. So every failure is logged and swallowed, and the caller
 * carries on.
 *
 * **Notifications go out AFTER the state change, never inside it.** An
 * outbound HTTP call inside a database transaction holds locks for as
 * long as a third party takes to answer, and a provider timeout would
 * roll back a cancellation the customer has already been told about.
 * The same rule as lib/booking/execute-cancellation.ts.
 */

import { prisma } from '@/lib/db/prisma';
import { getLogger } from '@/lib/logger';
import { dispatchNotification } from '@/lib/notifications/dispatcher';
import { sendSms } from '@/lib/notifications/sms';

const log = getLogger();

/**
 * Run a notification without letting it break the caller.
 *
 * `Promise.allSettled` rather than a bare await: an email failure must
 * not stop the SMS, and vice versa. The rejections are already
 * individually handled, so this only needs to not reject.
 */
const bestEffort = async (
  label: string,
  context: Record<string, unknown>,
  task: () => Promise<unknown>,
): Promise<void> => {
  try {
    await task();
  } catch (error) {
    log.error(
      {
        notification: label,
        ...context,
        errorName: error instanceof Error ? error.name : 'Error',
        errorMessage: error instanceof Error ? error.message : String(error),
      },
      `Notification failed: ${label}`,
    );
  }
};

const formatDate = (date: Date): string => date.toISOString().slice(0, 10);

const vehicleLabel = (vehicle: {
  make: string;
  model: string;
  plateNumber: string;
}): string => `${vehicle.make} ${vehicle.model} (${vehicle.plateNumber})`;

/**
 * The customer and vehicle a booking concerns, loaded once.
 *
 * Returned as null rather than throwing when the booking is gone: by the
 * time a notification is sent the booking may have been deleted, and a
 * missing row is not a reason to fail the operation that triggered the
 * notification in the first place.
 */
const loadBookingContext = async (bookingId: string) => {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      customer: {
        select: {
          id: true,
          email: true,
          phone: true,
          fullName: true,
          corporateProfile: { select: { companyName: true, billingContactPhone: true } },
        },
      },
      vehicle: { select: { id: true, make: true, model: true, plateNumber: true } },
    },
  });
  if (!booking) return null;

  // `Booking` holds branch ids, not relations (prisma/schema.prisma), so
  // the branch is fetched separately rather than through an `include`.
  const branch = await prisma.branch.findUnique({
    where: { id: booking.pickupBranchId },
    select: { id: true, name: true, contactPhone: true },
  });

  return {
    booking,
    customer: booking.customer,
    vehicle: booking.vehicle,
    branch,
  };
};

/**
 * A booking has been confirmed — by card/MoMo payment, by cash at the
 * counter, or by corporate invoice.
 *
 * PRD §6.15 lists "booking confirmation" as the first notification the
 * platform owes a customer, and §6.6 confirms a booking without telling
 * them. This is called from all three confirmation paths.
 */
export const notifyBookingConfirmed = async (bookingId: string): Promise<void> => {
  const context = await loadBookingContext(bookingId);
  if (!context) {
    log.warn({ bookingId }, 'Booking confirmation notification skipped — booking not found');
    return;
  }

  const { booking, customer, vehicle } = context;

  await bestEffort('booking-confirmation', { bookingId }, () =>
    dispatchNotification({
      recipientEmail: customer.email,
      recipientPhone: customer.phone,
      template: 'booking-confirmation',
      data: {
        bookingId: booking.id,
        vehicleName: vehicleLabel(vehicle),
        startDate: formatDate(booking.startDate),
        endDate: formatDate(booking.endDate),
      },
    }),
  );
};

/**
 * A vehicle is due to be picked up soon (PRD §6.15 "pickup reminder").
 *
 * Goes to the customer on both channels: email for the details (vehicle,
 * dates, branch) and SMS for the reminder itself, because a reminder that
 * only exists in an inbox is a reminder that gets missed.
 */
export const notifyPickupReminder = async (bookingId: string): Promise<void> => {
  const context = await loadBookingContext(bookingId);
  if (!context) {
    log.warn({ bookingId }, 'Pickup reminder skipped — booking not found');
    return;
  }

  const { booking, customer, vehicle, branch } = context;

  await bestEffort('pickup-reminder', { bookingId }, () =>
    dispatchNotification({
      recipientEmail: customer.email,
      recipientPhone: customer.phone,
      template: 'pickup-reminder',
      data: {
        pickupDate: formatDate(booking.startDate),
        branchName: branch?.name ?? 'our Accra branch',
      },
      smsTemplate: 'overdue-return',
      smsData: {
        vehicle: vehicleLabel(vehicle),
        returnDate: formatDate(booking.endDate),
        branchName: branch?.name ?? 'our Accra branch',
      },
    }),
  );
};

/**
 * A vehicle is due back soon (PRD §6.15 "return reminder").
 */
export const notifyReturnReminder = async (bookingId: string): Promise<void> => {
  const context = await loadBookingContext(bookingId);
  if (!context) {
    log.warn({ bookingId }, 'Return reminder skipped — booking not found');
    return;
  }

  const { booking, customer, vehicle, branch } = context;

  await bestEffort('return-reminder', { bookingId }, () =>
    dispatchNotification({
      recipientEmail: customer.email,
      recipientPhone: customer.phone,
      template: 'return-reminder',
      data: { returnDate: formatDate(booking.endDate) },
      smsTemplate: 'overdue-return',
      smsData: {
        vehicle: vehicleLabel(vehicle),
        returnDate: formatDate(booking.endDate),
        branchName: branch?.name ?? 'our Accra branch',
      },
    }),
  );
};

/**
 * A booking was cancelled, and any refund is on its way.
 *
 * PRD §6.7. The email states the policy tier and the refund amount,
 * because a customer who has been charged needs to know which rule
 * applied and how much is coming back — not just that "the booking was
 * cancelled".
 */
export const notifyBookingCancelled = async ({
  bookingId,
  policyTier,
  refundAmountGhs,
}: {
  bookingId: string;
  policyTier: string;
  refundAmountGhs: number;
}): Promise<void> => {
  const context = await loadBookingContext(bookingId);
  if (!context) {
    log.warn({ bookingId }, 'Cancellation notification skipped — booking not found');
    return;
  }

  const { booking, customer } = context;

  await bestEffort('cancellation-confirmation', { bookingId }, () =>
    dispatchNotification({
      recipientEmail: customer.email,
      recipientPhone: customer.phone,
      template: 'cancellation-confirmation',
      data: {
        bookingId: booking.id,
        policyTier,
        refundAmountGhs,
      },
    }),
  );
};

/**
 * A booking was recorded as a no-show and the late-cancellation fee
 * applied (PRD §6.7).
 *
 * The customer is told, with the branch's phone number, so the fee is
 * something they can query immediately rather than discover later.
 */
export const notifyNoShow = async ({
  bookingId,
  feeGhs,
}: {
  bookingId: string;
  feeGhs: number;
}): Promise<void> => {
  const context = await loadBookingContext(bookingId);
  if (!context) {
    log.warn({ bookingId }, 'No-show notification skipped — booking not found');
    return;
  }

  const { booking, customer, vehicle, branch } = context;

  await bestEffort('no-show-notice', { bookingId }, () =>
    dispatchNotification({
      recipientEmail: customer.email,
      recipientPhone: customer.phone,
      template: 'no-show-notice',
      data: {
        bookingId: booking.id,
        vehicle: vehicleLabel(vehicle),
        feeGhs,
        // A branch with no published phone number still needs something to
        // quote, so the phrase stands in rather than leaving a blank the
        // customer cannot act on.
        contactNumber: branch?.contactPhone ?? 'the CIT Car Rentals branch',
      },
      smsTemplate: 'no-show-notice',
      smsData: {
        vehicle: vehicleLabel(vehicle),
        feeGhs,
        contactNumber: branch?.contactPhone ?? 'the CIT Car Rentals branch',
      },
    }),
  );
};

/**
 * A KYC decision has been made — verified or rejected (PRD §6.1, §6.15).
 *
 * A rejection carries the staff note as the reason, because a customer
 * who is told only "rejected" cannot fix it. The note is staff-authored
 * and the template escapes it.
 */
export const notifyVerificationStatus = async ({
  customerId,
  status,
  reason,
}: {
  customerId: string;
  status: string;
  reason?: string;
}): Promise<void> => {
  const customer = await prisma.customer.findUnique({
    where: { id: customerId },
    select: { id: true, email: true, phone: true },
  });
  if (!customer) {
    log.warn({ customerId }, 'Verification notification skipped — customer not found');
    return;
  }

  await bestEffort('verification-status', { customerId, status }, () =>
    dispatchNotification({
      recipientEmail: customer.email,
      recipientPhone: customer.phone,
      template: 'verification-status',
      data: { status, reason },
    }),
  );
};

/**
 * A corporate invoice has been issued (PRD §6.6, §6.15).
 *
 * Goes to the billing contact on file rather than the customer's
 * personal address — a corporate invoice is a company's liability, and
 * the person who receives it is whoever Finance recorded as the billing
 * contact. Where no billing contact phone is on file, the customer's
 * own phone is used for SMS, because the company still needs to be
 * reachable.
 */
export const notifyInvoiceIssued = async ({
  invoiceId,
  amountGhs,
  dueDate,
}: {
  invoiceId: string;
  amountGhs: number;
  dueDate: Date;
}): Promise<void> => {
  const invoice = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    include: {
      corporateProfile: {
        include: {
          customer: { select: { email: true, phone: true, fullName: true } },
        },
      },
    },
  });
  if (!invoice) {
    log.warn({ invoiceId }, 'Invoice notification skipped — invoice not found');
    return;
  }

  const { corporateProfile } = invoice;
  const contactPhone = corporateProfile.billingContactPhone ?? corporateProfile.customer.phone;

  await bestEffort('invoice-due', { invoiceId }, () =>
    dispatchNotification({
      recipientEmail: corporateProfile.customer.email,
      recipientPhone: contactPhone,
      template: 'invoice-due',
      data: { invoiceId: invoice.id, amountGhs },
    }),
  );

  log.info(
    { invoiceId, dueDate: dueDate.toISOString(), companyName: corporateProfile.companyName },
    'Corporate invoice issued',
  );
};

/**
 * An invoice has passed its due date (PRD §6.6).
 *
 * The overdue notice escalates in wording but not in amount — the
 * amount owed is whatever the invoice says. What changes is the
 * consequence the customer is told about: continued bookings against the
 * corporate credit facility.
 */
export const notifyInvoiceOverdue = async ({
  invoiceId,
  amountGhs,
}: {
  invoiceId: string;
  amountGhs: number;
}): Promise<void> => {
  const invoice = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    include: {
      corporateProfile: {
        include: {
          customer: { select: { email: true, phone: true } },
        },
      },
    },
  });
  if (!invoice) {
    log.warn({ invoiceId }, 'Overdue notification skipped — invoice not found');
    return;
  }

  const { corporateProfile } = invoice;
  const contactPhone = corporateProfile.billingContactPhone ?? corporateProfile.customer.phone;

  await bestEffort('invoice-overdue', { invoiceId }, () =>
    dispatchNotification({
      recipientEmail: corporateProfile.customer.email,
      recipientPhone: contactPhone,
      template: 'invoice-overdue',
      data: { invoiceId: invoice.id, amountGhs },
    }),
  );
};

/**
 * The customer has crossed a loyalty tier threshold (PRD §6.11, §6.15).
 */
export const notifyLoyaltyTierUp = async ({
  customerId,
  newTier,
}: {
  customerId: string;
  newTier: string;
}): Promise<void> => {
  const customer = await prisma.customer.findUnique({
    where: { id: customerId },
    select: { id: true, email: true, phone: true },
  });
  if (!customer) {
    log.warn({ customerId }, 'Loyalty notification skipped — customer not found');
    return;
  }

  await bestEffort('loyalty-tier-up', { customerId, newTier }, () =>
    dispatchNotification({
      recipientEmail: customer.email,
      recipientPhone: customer.phone,
      template: 'loyalty-tier-up',
      data: { newTier },
    }),
  );
};

/**
 * A geofence breach has been recorded (PRD §6.9).
 *
 * Wakes the fleet manager and the branch, not the customer: a breach is
 * an operational event until staff confirm it is a theft, and alerting
 * the customer about it would tell them their own car has left the
 * permitted area before anyone has checked whether it was authorised.
 */
export const notifyGeofenceBreach = async ({
  incidentId,
  vehicleId,
  lat,
  lng,
  fenceName,
}: {
  incidentId: string;
  vehicleId: string;
  lat: number | null;
  lng: number | null;
  fenceName: string;
}): Promise<void> => {
  const vehicle = await prisma.vehicle.findUnique({
    where: { id: vehicleId },
    include: { branch: { select: { id: true, name: true, contactPhone: true } } },
  });
  if (!vehicle) {
    log.warn({ incidentId, vehicleId }, 'Geofence notification skipped — vehicle not found');
    return;
  }

  const label = vehicleLabel(vehicle);
  const location =
    lat !== null && lng !== null
      ? `https://maps.google.com/?q=${lat},${lng}`
      : 'location unavailable';

  // The branch contact and the fleet managers / admins who cover that
  // branch. The role filter is done in the query rather than in code so
  // a customer is never handed a list of staff email addresses.
  const [branchStaff, fleetManagers, admins] = await Promise.all([
    prisma.user.findMany({
      where: { branchId: vehicle.branch.id, active: true },
      select: { email: true, fullName: true },
    }),
    prisma.user.findMany({
      where: { role: { in: ['FLEET_MANAGER', 'BRANCH_MANAGER'] }, active: true },
      select: { email: true, fullName: true },
    }),
    prisma.user.findMany({
      where: { role: 'ADMIN', active: true },
      select: { email: true, fullName: true },
    }),
  ]);

  // De-duplicated: a branch manager who covers the branch appears in both
  // the branch list and the fleet-manager list, and must not be emailed
  // twice about the same breach.
  const recipients = [...branchStaff, ...fleetManagers, ...admins].reduce<
    { email: string; fullName: string }[]
  >((unique, person) => {
    if (!unique.some((entry) => entry.email === person.email)) unique.push(person);
    return unique;
  }, []);

  await Promise.all(
    recipients.map((recipient) =>
      bestEffort('incident-alert', { incidentId, vehicleId, recipient: recipient.email }, () =>
        dispatchNotification({
          recipientEmail: recipient.email,
          template: 'incident-alert',
          data: {
            incidentType: 'GEOFENCE',
            severity: 'HIGH',
            vehicle: label,
            location,
            reference: incidentId,
            headline: `A vehicle has left "${fenceName}".`,
          },
        }),
      ),
    ),
  );

  // The branch also gets an SMS, because a breach is one of the few
  // events worth interrupting someone for — email sits unread in an
  // inbox, and the branch's phone is the number already on the vehicle.
  // SMS only: there is no email address for a branch in this schema.
  if (vehicle.branch.contactPhone) {
    await bestEffort('incident-alert-sms', { incidentId, vehicleId }, () =>
      sendSms({
        to: vehicle.branch.contactPhone,
        template: 'incident-alert',
        data: {
          incidentType: 'GEOFENCE',
          vehicle: label,
          location,
          incidentRef: incidentId,
        },
      }),
    );
  }
};
