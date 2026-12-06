/**
 * The refusal reasons a booking can have — PRD §6.5, §6.6, and
 * TODO-CHECKLIST.md §11.
 *
 * WHY THESE ARE THEIR OWN TYPES AND NOT ONE. Each refusal maps onto a
 * different HTTP status and a different message, and the caller decides
 * the wording — the direct customer route and the partner webhook say
 * different things about the same refusal. A single generic "booking
 * failed" error would force one wording on both, and would hide the
 * difference between "that vehicle is taken" (409, try another) and "that
 * customer is not verified" (403, do not retry) — which is exactly the
 * distinction a partner needs in order to decide whether to retry.
 *
 * They live in their own directory (rather than inside
 * `lib/booking/create-booking.ts`) so that the creation module can stay
 * free of the `max-classes-per-file` limit and so a route that only wants
 * to CATCH one of them does not have to import the whole creation flow.
 * One class per file, matching the convention in `lib/errors/`.
 */

export { BookingBranchMismatchError } from './BookingBranchMismatchError';
export { BookingCustomerNotFoundError } from './BookingCustomerNotFoundError';
export { BookingEligibilityError } from './BookingEligibilityError';
export { BookingUnavailableError } from './BookingUnavailableError';
export { BookingVehicleNotFoundError } from './BookingVehicleNotFoundError';
export { LoyaltyRedemptionError } from './LoyaltyRedemptionError';
