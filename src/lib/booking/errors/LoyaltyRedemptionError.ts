/**
 * A redemption the server refused — insufficient balance, or more points
 * than the 50%-of-base cap allows. Raised from INSIDE the booking
 * transaction (the balance is re-read there), so it must roll the whole
 * booking back rather than create one without the discount.
 */
export class LoyaltyRedemptionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LoyaltyRedemptionError';
  }
}
