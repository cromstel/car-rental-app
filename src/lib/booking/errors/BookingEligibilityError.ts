/**
 * A booking the server refused for a business-rule reason (403).
 *
 * The `issues` carry the individual rule failures (verification status,
 * licence expiry, blacklist, corporate credit) so the caller can word the
 * refusal for its own audience — a customer sees which rule failed, a
 * partner sees the same rules without any customer detail.
 */
export class BookingEligibilityError extends Error {
  readonly issues: { code: string; message: string }[];

  constructor(message: string, issues: { code: string; message: string }[]) {
    super(message);
    this.name = 'BookingEligibilityError';
    this.issues = issues;
  }
}
