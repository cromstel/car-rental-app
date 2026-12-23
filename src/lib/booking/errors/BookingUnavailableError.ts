/**
 * The vehicle is not free for the requested window (409).
 *
 * `reason` distinguishes a genuine overlap (`ALREADY_BOOKED`) from the
 * post-return turnaround window (`TURNAROUND`) and from a vehicle that is
 * no longer rentable at all (`VEHICLE_NOT_RENTABLE`) — the three deserve
 * different customer-facing wording.
 */
export class BookingUnavailableError extends Error {
  readonly reason: string;

  /** Present when a blocking booking (not vehicle status) caused this —
   * the earliest the vehicle could be re-let, buffer included. */
  readonly blockedUntil?: Date;

  constructor(reason: string, blockedUntil?: Date) {
    super(`Vehicle unavailable: ${reason}`);
    this.name = 'BookingUnavailableError';
    this.reason = reason;
    this.blockedUntil = blockedUntil;
  }
}
