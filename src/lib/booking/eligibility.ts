/**
 * Who is allowed to complete a booking — PRD §6.5, §6.1, §6.6.
 *
 * Pure / framework-free (no Prisma import) so the rules that decide whether
 * a rental may proceed are unit-tested rather than hand-reviewed, per
 * `AGENT.md` §5's "anything touching money, identity verification, or
 * authorization has a real test". The API route reads the rows; this
 * decides, and returns EVERY failed rule rather than the first, so a
 * customer isn't sent round a loop fixing one blocker at a time.
 */

export type BookingEligibilityIssueCode =
  | 'NOT_VERIFIED'
  | 'VERIFICATION_REJECTED'
  | 'EMAIL_NOT_VERIFIED'
  | 'PHONE_NOT_VERIFIED'
  | 'BLACKLISTED'
  | 'LICENSE_EXPIRED'
  | 'LICENSE_EXPIRES_BEFORE_RETURN'
  | 'PROFILE_INCOMPLETE';

export type BookingEligibilityIssue = {
  code: BookingEligibilityIssueCode;
  message: string;
};

export type BookingCustomer = {
  verificationStatus: string;
  emailVerified: boolean;
  phoneVerified: boolean;
  blacklisted: boolean;
  licenseExpiry: Date | null;
  /**
   * The profile fields registration no longer asks for, collected at
   * checkout instead (PRD §6.1). Optional in the type because a customer
   * row created before this change has them NULL — "not provided yet" is
   * the normal state for a freshly registered customer.
   */
  residentialAddress?: string | null;
  ghanaPostGpsCode?: string | null;
  idType?: string | null;
  idNumber?: string | null;
  licenseNumber?: string | null;
};

/**
 * PRD §6.5: "Block booking unless customer verification status =
 * Verified", plus §6.1's licence rule — "block booking if expired **or
 * expiring before return date**", which is the part that is easy to miss:
 * a licence valid today but expiring mid-rental must still be refused.
 */
export const checkBookingEligibility = (
  customer: BookingCustomer,
  returnDate: Date,
  now: Date = new Date(),
): BookingEligibilityIssue[] => {
  const issues: BookingEligibilityIssue[] = [];

  if (customer.blacklisted) {
    issues.push({
      code: 'BLACKLISTED',
      message: 'This account cannot make bookings. Please contact CIT Car Rentals.',
    });
  }

  if (customer.verificationStatus === 'REJECTED') {
    issues.push({
      code: 'VERIFICATION_REJECTED',
      message:
        'Your identity verification was not successful. Please contact us to resolve it before booking.',
    });
  } else if (customer.verificationStatus !== 'VERIFIED') {
    issues.push({
      code: 'NOT_VERIFIED',
      message: 'Your identity verification is still pending — you can book once it is approved.',
    });
  }

  if (!customer.emailVerified) {
    issues.push({ code: 'EMAIL_NOT_VERIFIED', message: 'Please verify your email address first.' });
  }
  if (!customer.phoneVerified) {
    issues.push({ code: 'PHONE_NOT_VERIFIED', message: 'Please verify your phone number first.' });
  }

  // --- Deferred profile fields (collected at checkout) ----------------------
  // Registration only requires first name, last name, date of birth, phone
  // and email; the address, ID and licence details are collected later, at
  // checkout (PRD §6.1). A customer who has not supplied them yet cannot
  // be handed a vehicle — the licence has to be on file and valid for the
  // whole rental — so the booking is refused here, with a message that
  // says exactly what to complete.
  const missing: string[] = [];
  if (!customer.residentialAddress) missing.push('your residential address');
  if (!customer.ghanaPostGpsCode) missing.push('your Ghana Post GPS code');
  if (!customer.idType) missing.push('your ID type');
  if (!customer.idNumber) missing.push('your ID number');
  if (!customer.licenseNumber) missing.push("your driver's licence number");
  if (missing.length > 0) {
    issues.push({
      code: 'PROFILE_INCOMPLETE',
      message: `Please complete ${missing.join(', ')} before booking.`,
    });
  }

  if (!customer.licenseExpiry) {
    // No licence expiry on file at all — the PROFILE_INCOMPLETE issue
    // above already names the missing licence details, so this does not
    // add a second, redundant message about the same thing.
  } else if (customer.licenseExpiry <= now) {
    issues.push({
      code: 'LICENSE_EXPIRED',
      message: "Your driver's license has expired. Please upload a current one before booking.",
    });
  } else if (customer.licenseExpiry < returnDate) {
    // Valid now, but not for the whole rental — PRD §6.1.
    issues.push({
      code: 'LICENSE_EXPIRES_BEFORE_RETURN',
      message:
        "Your driver's license expires before this rental's return date. Please renew it or choose an earlier return date.",
    });
  }

  return issues;
};

export type CorporateCreditIssueCode =
  'NOT_APPROVED' | 'INVOICE_SUSPENDED' | 'CREDIT_LIMIT_EXCEEDED';

export type CorporateCreditIssue = {
  code: CorporateCreditIssueCode;
  message: string;
  /** Present on CREDIT_LIMIT_EXCEEDED so the UI can show the shortfall. */
  availableCreditGhs?: number;
};

export type CorporateAccount = {
  approvalStatus: string;
  invoiceSuspended: boolean;
  creditLimitGhs: number;
};

/**
 * Corporate invoice-billed bookings — PRD §6.6. Three gates:
 *
 *  1. The account must be APPROVED (a Finance/Billing Admin sets the limit
 *     and terms; PENDING accounts cannot bill to invoice).
 *  2. `invoiceSuspended` blocks further invoice-billed bookings until an
 *     admin clears it (two consecutive overdue invoices set it).
 *  3. The booking must fit inside the remaining credit.
 *
 * `outstandingGhs` is what the caller has already committed: unpaid
 * invoices (ISSUED + OVERDUE) plus the value of confirmed-but-not-yet-
 * invoiced bookings. Counting only invoices would let a company stack up
 * bookings that haven't been billed yet and blow straight through the
 * limit, so the API route sums both — see app/api/bookings/route.ts.
 */
export const checkCorporateCredit = (
  account: CorporateAccount,
  outstandingGhs: number,
  bookingTotalGhs: number,
): CorporateCreditIssue[] => {
  if (outstandingGhs < 0 || bookingTotalGhs < 0) {
    throw new Error('outstandingGhs and bookingTotalGhs must not be negative');
  }

  const issues: CorporateCreditIssue[] = [];

  if (account.approvalStatus !== 'APPROVED') {
    issues.push({
      code: 'NOT_APPROVED',
      message:
        'This corporate account has not been approved for invoice billing yet. Choose another payment method or contact CIT.',
    });
  }

  if (account.invoiceSuspended) {
    issues.push({
      code: 'INVOICE_SUSPENDED',
      message:
        'Invoice billing is on hold for this account because of overdue invoices. Please settle them or contact CIT.',
    });
  }

  const availableCreditGhs = Math.round((account.creditLimitGhs - outstandingGhs) * 100) / 100;
  if (bookingTotalGhs > availableCreditGhs) {
    issues.push({
      code: 'CREDIT_LIMIT_EXCEEDED',
      message: `This booking would exceed the approved credit limit. Available credit: GHS ${Math.max(0, availableCreditGhs).toFixed(2)}.`,
      availableCreditGhs: Math.max(0, availableCreditGhs),
    });
  }

  return issues;
};
