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
 *
 * **"Best-effort" covers the whole function, not just the send.** The
 * database reads that load a notification's context are inside the
 * protected region too. That distinction is load-bearing: a DB blip
 * during a context read would otherwise reject out of `notifyX()` and
 * into the calling route, turning an already-committed state change
 * into a 500. The concrete damage is not hypothetical — the Paystack
 * webhook would 500, Paystack would retry, the retry would hit the
 * "already processed" branch and return 200, and the customer's
 * confirmation email would be lost permanently. The no-show sweep would
 * abort half-way, and the return-inspection route would skip the
 * deposit refund that runs after the loyalty notice. So every exported
 * function wraps its ENTIRE body — context load and send alike — in the
 * guard below, and never lets anything escape.
 */

import { prisma } from '@/lib/db/prisma';
import { getLogger } from '@/lib/logger';
import { dispatchNotification } from '@/lib/notifications/dispatcher';
import { sendPushToCustomer } from '@/lib/notifications/push';
import { gradeBreachSeverity } from '@/lib/notifications/severity';
import { sendSms } from '@/lib/notifications/sms';
import { isTestEnvironment } from '@/lib/test-env';

const log = getLogger();

/**
 * Record a notification failure.
 *
 * **The failure is ALWAYS swallowed** — that is the whole point of this
 * module, and it does not change in a test. Only the *logging* is
 * environment-sensitive.
 *
 * **Why the log is silent under test.** A test that asserts "a push
 * failure never escapes the event" has to make the push fail, and the
 * natural way to do that is to reject with something like `push service
 * unreachable`. Every one of those rejections then printed a
 * six-line block of structured ERROR output in the middle of the test
 * run. Six errors, one per event that pushes, is not a signal — it is
 * the test suite talking to itself, and a reader cannot tell it apart
 * from a real provider outage. Worse, it teaches the eye to skip red
 * lines in the test output, which is exactly the reflex that hides a
 * genuine failure later.
 *
 * The failure is still *observable* under test — just not on stdout.
 * `tests/unit/push-event-wiring.test.ts` asserts the swallow
 * behaviour directly (the promise resolves, the email still goes out),
 * and the logger itself is mockable (`vi.mock('@/lib/logger')`, the
 * pattern `tests/unit/web-vitals-endpoint.test.ts` already uses) for
 * anyone who wants to assert on what would have been logged.
 *
 * **Production still logs, loudly.** The suppression is keyed on the
 * test environment, never on the error itself: a real provider outage
 * on a real server produces the same ERROR line it always did. See
 * `lib/test-env.ts` for why `NODE_ENV === 'production'` overrides
 * every other signal.
 */
const logNotificationFailure = (
  label: string,
  context: Record<string, unknown>,
  error: unknown,
): void => {
  if (isTestEnvironment()) return;
  log.error(
    {
      notification: label,
      ...context,
      errorName: error instanceof Error ? error.name : 'Error',
      errorMessage: error instanceof Error ? error.message : String(error),
    },
    `Notification failed: ${label}`,
  );
};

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
    logNotificationFailure(label, context, error);
  }
};

/**
 * The outer guard every exported notification function runs inside.
 *
 * This is deliberately separate from `bestEffort` above. `bestEffort`
 * protects ONE send; this protects the WHOLE function — the database
 * reads that assemble the payload as much as the HTTP call that
 * delivers it. A transient database error during a context read must
 * not reject out of `notifyX()` and into the calling route, because
 * the calling route has already committed its state change and will
 * answer 500 for work that actually succeeded — and, worse, a retry
 * will then short-circuit on an idempotency check and skip the
 * notification for good.
 *
 * The inner `bestEffort` calls remain, because within a single
 * notification there may be several independent sends (an email per
 * staff recipient, an email plus an SMS) and one failing recipient
 * must not stop the others.
 */
const guarded = async (
  label: string,
  context: Record<string, unknown>,
  task: () => Promise<void>,
): Promise<void> => {
  try {
    await task();
  } catch (error) {
    logNotificationFailure(label, context, error);
  }
};

const formatDate = (date: Date): string => date.toISOString().slice(0, 10);

const vehicleLabel = (vehicle: { make: string; model: string; plateNumber: string }): string =>
  `${vehicle.make} ${vehicle.model} (${vehicle.plateNumber})`;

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
  await guarded('booking-confirmation', { bookingId }, async () => {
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

    // Push alongside the email. A confirmation is worth interrupting for:
    // the customer has just paid for a car, and knowing it is confirmed
    // while they are still on the booking screen is worth more than
    // finding an email later. Its own `bestEffort` so a push failure
    // cannot affect the email above.
    await bestEffort('booking-confirmation-push', { bookingId }, () =>
      sendPushToCustomer({
        customerId: customer.id,
        template: 'booking-confirmed',
        data: {
          bookingId: booking.id,
          vehicleName: vehicleLabel(vehicle),
          startDate: formatDate(booking.startDate),
        },
      }),
    );
  });
};

/**
 * A vehicle is due to be picked up soon (PRD §6.15 "pickup reminder").
 *
 * Goes to the customer on both channels: email for the details (vehicle,
 * dates, branch) and SMS for the reminder itself, because a reminder that
 * only exists in an inbox is a reminder that gets missed.
 */
export const notifyPickupReminder = async (bookingId: string): Promise<void> => {
  await guarded('pickup-reminder', { bookingId }, async () => {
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
        // The `pickup-reminder` SMS, NOT `overdue-return`. The return
        // template reads "was due for return ... Please return it now",
        // which told a customer who had not yet collected the car that
        // the car was overdue — telling them the opposite of what they
        // needed to know, and risking their not turning up for pickup.
        smsTemplate: 'pickup-reminder',
        smsData: {
          vehicle: vehicleLabel(vehicle),
          pickupDate: formatDate(booking.startDate),
          branchName: branch?.name ?? 'our Accra branch',
        },
      }),
    );

    // Push: a pickup reminder is exactly the kind of time-boxed fact a
    // push is for — the customer is about to travel to the branch, and
    // the date and place are on their lock screen when they leave.
    await bestEffort('pickup-reminder-push', { bookingId }, () =>
      sendPushToCustomer({
        customerId: customer.id,
        template: 'pickup-reminder',
        data: {
          bookingId: booking.id,
          vehicleName: vehicleLabel(vehicle),
          pickupDate: formatDate(booking.startDate),
          branchName: branch?.name ?? 'our Accra branch',
        },
      }),
    );
  });
};

/**
 * A vehicle is due back soon (PRD §6.15 "return reminder").
 */
export const notifyReturnReminder = async (bookingId: string): Promise<void> => {
  await guarded('return-reminder', { bookingId }, async () => {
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
        // `return-reminder`, NOT `overdue-return`: the overdue template
        // reads "was due for return ... Please return it now", which is
        // the wrong tone for a car that is not yet late. It is also the
        // wrong direction — a pre-due reminder is telling the customer
        // when to bring the car BACK, not that they must return it now.
        smsTemplate: 'return-reminder',
        smsData: {
          vehicle: vehicleLabel(vehicle),
          returnDate: formatDate(booking.endDate),
          branchName: branch?.name ?? 'our Accra branch',
        },
      }),
    );

    // Push: same reasoning as the pickup reminder — the due date is
    // time-boxed, and the customer is holding the phone.
    await bestEffort('return-reminder-push', { bookingId }, () =>
      sendPushToCustomer({
        customerId: customer.id,
        template: 'return-reminder',
        data: {
          bookingId: booking.id,
          vehicleName: vehicleLabel(vehicle),
          returnDate: formatDate(booking.endDate),
        },
      }),
    );
  });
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
  refundStatus,
  refundInstruction,
}: {
  bookingId: string;
  policyTier: string;
  refundAmountGhs: number;
  /**
   * `PENDING` while the money is in flight, `COMPLETED` once it has
   * landed, `NOT_APPLICABLE` when there was nothing to refund. The
   * customer is told the refund is being processed, not that it has
   * landed — `execute-cancellation.ts` makes the same promise.
   */
  refundStatus?: string;
  /** How the refund reaches the customer (Paystack reversal, cash at
   * branch, invoice credit), or an empty string when there is no refund. */
  refundInstruction?: string;
}): Promise<void> => {
  await guarded('cancellation-confirmation', { bookingId }, async () => {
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
          refundStatus,
          refundInstruction,
        },
      }),
    );

    // Push: a cancellation with a refund is a money event, and the
    // customer has just acted on it — confirming on the lock screen is
    // reassurance, not noise.
    await bestEffort('cancellation-confirmation-push', { bookingId }, () =>
      sendPushToCustomer({
        customerId: customer.id,
        template: 'booking-cancelled',
        data: {
          bookingId: booking.id,
          refundAmountGhs,
        },
      }),
    );
  });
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
  await guarded('no-show-notice', { bookingId }, async () => {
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

    // Push: a no-show fee is a charge the customer did not expect, and
    // it is contestable — the notice carries the branch's number, and a
    // push puts it in front of them immediately rather than in an inbox
    // they may not open for days.
    await bestEffort('no-show-notice-push', { bookingId }, () =>
      sendPushToCustomer({
        customerId: customer.id,
        template: 'no-show',
        data: {
          bookingId: booking.id,
          vehicleName: vehicleLabel(vehicle),
          feeGhs,
        },
      }),
    );
  });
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
  await guarded('verification-status', { customerId, status }, async () => {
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
  });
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
  await guarded('invoice-due', { invoiceId }, async () => {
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
        // The due date goes IN the email, not just into the log line.
        // `calculateInvoiceDueDate` (lib/payments/invoice.ts) makes the
        // date business-day-aware — an invoice issued the Wednesday before
        // Christmas is due on the 31st, not the 28th — so the date is
        // the substantive part of "your invoice is due", and telling the
        // billing contact the amount without the date left them with
        // nothing to pay against.
        data: { invoiceId: invoice.id, amountGhs, dueDate: formatDate(dueDate) },
      }),
    );

    log.info(
      { invoiceId, dueDate: dueDate.toISOString(), companyName: corporateProfile.companyName },
      'Corporate invoice issued',
    );
  });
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
  await guarded('invoice-overdue', { invoiceId }, async () => {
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
        // The due date is carried here too: an overdue notice that does
        // not say WHEN the invoice was due gives the billing contact no
        // way to tell a genuine query from a late payment.
        data: { invoiceId: invoice.id, amountGhs, dueDate: formatDate(invoice.dueDate) },
      }),
    );
  });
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
  await guarded('loyalty-tier-up', { customerId, newTier }, async () => {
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

    // Push: a tier-up is good news the customer has been working towards,
    // and it happens rarely — exactly the shape of a notification worth
    // interrupting for. It also has no booking to deep-link to, so the
    // app opens the loyalty screen instead.
    await bestEffort('loyalty-tier-up-push', { customerId, newTier }, () =>
      sendPushToCustomer({
        customerId: customer.id,
        template: 'loyalty-tier-up',
        data: { newTier },
      }),
    );
  });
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
  breachDistanceKm,
}: {
  incidentId: string;
  vehicleId: string;
  lat: number | null;
  lng: number | null;
  fenceName: string;
  /**
   * How far outside the fence the vehicle was when the breach was
   * detected, in kilometres. Null when the provider could not compute
   * it. Used to grade the alert so that a car parked a short way over
   * the line does not read the same as one that has been driven to
   * Kumasi.
   */
  breachDistanceKm?: number | null;
}): Promise<void> => {
  await guarded('incident-alert', { incidentId, vehicleId }, async () => {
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

    // The branch contact and the managers who cover that branch. The
    // role filter is done in the query rather than in code so a customer
    // is never handed a list of staff email addresses.
    //
    // The fleet/branch-manager query IS branch-scoped: a manager
    // attached to another branch has no vehicle in the estate to chase
    // and would only learn the alert as noise. A manager with no branch
    // assigned (`branchId: null`) is estate-wide and is included for
    // every breach.
    const [branchStaff, coveringManagers, admins] = await Promise.all([
      prisma.user.findMany({
        where: { branchId: vehicle.branch.id, active: true },
        select: { email: true, fullName: true },
      }),
      prisma.user.findMany({
        where: {
          role: { in: ['FLEET_MANAGER', 'BRANCH_MANAGER'] },
          active: true,
          OR: [{ branchId: vehicle.branch.id }, { branchId: null }],
        },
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
    const recipients = [...branchStaff, ...coveringManagers, ...admins].reduce<
      { email: string; fullName: string }[]
    >((unique, person) => {
      if (!unique.some((entry) => entry.email === person.email)) unique.push(person);
      return unique;
    }, []);

    // Graded rather than hard-coded. `Incident` has no severity column
    // (prisma/schema.prisma), so severity is free-form template data —
    // and it is the first thing staff read, so it has to discriminate.
    // The bands below are ENGINEERING DEFAULTS to confirm with
    // operations, not PRD-defined thresholds: the PRD requires real-time
    // alerts on breach, but says nothing about how far out counts as
    // critical. A car two kilometres outside the fence and one a hundred
    // kilometres outside it are different situations and should not read
    // identically.
    const severity = gradeBreachSeverity(breachDistanceKm);

    await Promise.all(
      recipients.map((recipient) =>
        bestEffort('incident-alert', { incidentId, vehicleId, recipient: recipient.email }, () =>
          dispatchNotification({
            recipientEmail: recipient.email,
            template: 'incident-alert',
            data: {
              incidentType: 'GEOFENCE',
              severity,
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
  });
};

/**
 * Corporate accounts are due their quarterly review (PRD §6.6,
 * TODO-CHECKLIST.md §6: "Quarterly review job/reminder for
 * Finance/Billing Admin to review all corporate accounts").
 *
 * **Who is told.** The Finance/Billing Admin — the role that owns
 * corporate billing and the credit limit (FINANCE_ADMIN, plus ADMIN).
 * The recipients are enumerated by querying `User` for those roles, the
 * same mechanism `notifyGeofenceBreach` uses to find admins: the role
 * filter is done in the query rather than in code, so a customer's email
 * address is never handed to another party.
 *
 * **The customer is NOT told.** A due review is CIT's own housekeeping,
 * not a complaint about the account — the account is not delinquent, and
 * an email to a company saying "your account is overdue for review" would
 * read as an accusation.
 *
 * **Best-effort, like every other notification here.** The whole body —
 * the recipient lookup and the sends — is inside `guarded`, so a provider
 * outage or a database blip cannot reject out of `notifyX()` and into the
 * calling route.
 */
export const notifyCorporateReviewDue = async ({
  dueCount,
  companyNames,
  oldestLastReviewedAt,
  reviewIntervalDays,
}: {
  dueCount: number;
  companyNames: string[];
  oldestLastReviewedAt?: Date | null;
  reviewIntervalDays: number;
}): Promise<void> => {
  await guarded('corporate-review-due', { dueCount }, async () => {
    if (dueCount <= 0) return;

    // The same role filter as `notifyGeofenceBreach`: done in the query,
    // not in code, so no customer address is ever exposed here.
    const recipients = await prisma.user.findMany({
      where: { role: { in: ['FINANCE_ADMIN', 'ADMIN'] }, active: true },
      select: { email: true, fullName: true },
    });

    if (recipients.length === 0) {
      log.warn({ dueCount }, 'Corporate review notification skipped — no active finance admin');
      return;
    }

    const data = {
      dueCount,
      companyNames,
      oldestLastReviewedAt: oldestLastReviewedAt ? formatDate(oldestLastReviewedAt) : undefined,
      reviewIntervalDays,
    };

    await Promise.all(
      recipients.map((recipient) =>
        bestEffort('corporate-review-due', { dueCount, recipient: recipient.email }, () =>
          dispatchNotification({
            recipientEmail: recipient.email,
            template: 'corporate-review-due',
            data,
          }),
        ),
      ),
    );
  });
};
