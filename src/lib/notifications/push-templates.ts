/**
 * Push notification bodies — PRD §6.13 (Android app), §6.15.
 *
 * A push notification is NOT an email in a smaller box. It has a title
 * line, a body that is read at a glance on a lock screen, and a tap
 * that goes somewhere. So the templates here are deliberately terse:
 *
 *  - the body carries the ONE fact the customer needs to act on, not the
 *    full booking detail (that lives in the email, which they can open
 *    at leisure);
 *  - every template carries a `data` payload with the booking id, so the
 *    app can deep-link to the right screen on tap;
 *  - nothing is rendered into HTML — a push body is plain text.
 *
 * The data each template expects is typed and tied to the template name,
 * the same way `templates.ts` and `sms-templates.ts` do it, so calling a
 * renderer without its payload is a compile error rather than a push
 * that reads "undefined".
 */

/**
 * Which events carry a push. Deliberately a SHORT list.
 *
 * A push interrupts the person holding the phone. Sending one for
 * everything the email already says trains the customer to swipe it away
 * without reading it, and the one that matters — the reminder — gets
 * swiped away too. So only the events where the customer's next action
 * is time-sensitive, or where the news is genuinely surprising, are
 * here. The reasoning for each is on the constant below.
 */
export type PushTemplateName =
  /** The booking is confirmed — a car is theirs. */
  | 'booking-confirmed'
  /** The car is ready for collection (or nearly). */
  | 'pickup-reminder'
  /** The car is due back. */
  | 'return-reminder'
  /** The booking is cancelled, and any refund is on its way. */
  | 'booking-cancelled'
  /** The customer was recorded as a no-show and a fee applied. */
  | 'no-show'
  /** The customer crossed a loyalty tier threshold. */
  | 'loyalty-tier-up';

export type PushTemplateDataMap = {
  'booking-confirmed': {
    bookingId: string;
    vehicleName: string;
    startDate: string;
  };
  'pickup-reminder': {
    bookingId: string;
    vehicleName: string;
    pickupDate: string;
    branchName: string;
  };
  'return-reminder': {
    bookingId: string;
    vehicleName: string;
    returnDate: string;
  };
  'booking-cancelled': {
    bookingId: string;
    refundAmountGhs?: number;
  };
  'no-show': {
    bookingId: string;
    vehicleName: string;
    feeGhs: number;
  };
  'loyalty-tier-up': {
    newTier: string;
  };
};

/**
 * The payload the mobile app reads on tap.
 *
 * `screen: 'booking'` is the app's routing contract — the app's
 * notification handler pushes `/(app)/bookings/[id]` when it sees it.
 * `bookingId` is absent for the loyalty tier-up, which has no booking to
 * open.
 */
export type PushDeepLink = {
  screen: 'booking' | 'loyalty';
  bookingId?: string;
};

export type PushRendered = {
  title: string;
  body: string;
  data: Record<string, string>;
};

const PUSH_BRAND = 'CIT Car Rentals';

const money = (amount: number): string => `GH${amount.toFixed(2)}`;

/**
 * One renderer per template.
 *
 * A map rather than a switch, so that adding a template without adding
 * its renderer is a compile error (the mapped type demands every key).
 */
const PUSH_RENDERERS: {
  [K in PushTemplateName]: (data: PushTemplateDataMap[K]) => PushRendered;
} = {
  'booking-confirmed': ({ bookingId, vehicleName, startDate }) => ({
    title: 'Booking confirmed',
    body: `Your ${vehicleName} is booked from ${startDate}.`,
    data: { screen: 'booking', bookingId },
  }),

  'pickup-reminder': ({ bookingId, vehicleName, pickupDate, branchName }) => ({
    title: 'Pickup reminder',
    body: `Collect your ${vehicleName} on ${pickupDate} at ${branchName}.`,
    data: { screen: 'booking', bookingId },
  }),

  'return-reminder': ({ bookingId, vehicleName, returnDate }) => ({
    title: 'Return reminder',
    body: `Your ${vehicleName} is due back on ${returnDate}.`,
    data: { screen: 'booking', bookingId },
  }),

  'booking-cancelled': ({ bookingId, refundAmountGhs }) => ({
    title: 'Booking cancelled',
    body:
      refundAmountGhs !== undefined && refundAmountGhs > 0
        ? `Your booking is cancelled. ${money(refundAmountGhs)} will be refunded.`
        : 'Your booking is cancelled.',
    data: { screen: 'booking', bookingId },
  }),

  'no-show': ({ bookingId, vehicleName, feeGhs }) => ({
    title: 'Recorded as a no-show',
    body: `Your ${vehicleName} was recorded as a no-show. A fee of ${money(feeGhs)} applies.`,
    data: { screen: 'booking', bookingId },
  }),

  'loyalty-tier-up': ({ newTier }) => ({
    title: `${PUSH_BRAND} loyalty`,
    body: `You have reached ${newTier} tier.`,
    data: { screen: 'loyalty' },
  }),
};

/**
 * Render a push template to its title, body and deep-link payload.
 */
export const renderPush = <T extends PushTemplateName>(request: {
  template: T;
  data: PushTemplateDataMap[T];
}): PushRendered => {
  const render = PUSH_RENDERERS[request.template] as (data: PushTemplateDataMap[T]) => PushRendered;
  return render(request.data);
};
