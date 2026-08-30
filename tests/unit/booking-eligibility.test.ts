import { describe, expect, it } from 'vitest';
import {
  checkBookingEligibility,
  checkCorporateCredit,
  type BookingCustomer,
  type CorporateAccount,
} from '@/lib/booking/eligibility';

const utc = (iso: string) => new Date(`${iso}T00:00:00Z`);
const NOW = utc('2026-09-01');

const VERIFIED_CUSTOMER: BookingCustomer = {
  verificationStatus: 'VERIFIED',
  emailVerified: true,
  phoneVerified: true,
  blacklisted: false,
  licenseExpiry: utc('2028-01-01'),
};

const codes = (issues: { code: string }[]) => issues.map((i) => i.code);

describe('checkBookingEligibility — PRD §6.5 / §6.1', () => {
  it('allows a fully verified customer with a valid licence', () => {
    expect(checkBookingEligibility(VERIFIED_CUSTOMER, utc('2026-09-10'), NOW)).toEqual([]);
  });

  it('blocks a customer whose verification is still pending', () => {
    const pending = { ...VERIFIED_CUSTOMER, verificationStatus: 'PENDING' };
    expect(codes(checkBookingEligibility(pending, utc('2026-09-10'), NOW))).toEqual([
      'NOT_VERIFIED',
    ]);
  });

  it('distinguishes a rejected verification from a pending one', () => {
    // These need different messages: one is "wait", the other is "contact us".
    const rejected = { ...VERIFIED_CUSTOMER, verificationStatus: 'REJECTED' };
    expect(codes(checkBookingEligibility(rejected, utc('2026-09-10'), NOW))).toEqual([
      'VERIFICATION_REJECTED',
    ]);
  });

  it('blocks an unverified email or phone', () => {
    expect(
      codes(
        checkBookingEligibility(
          { ...VERIFIED_CUSTOMER, emailVerified: false },
          utc('2026-09-10'),
          NOW,
        ),
      ),
    ).toEqual(['EMAIL_NOT_VERIFIED']);
    expect(
      codes(
        checkBookingEligibility(
          { ...VERIFIED_CUSTOMER, phoneVerified: false },
          utc('2026-09-10'),
          NOW,
        ),
      ),
    ).toEqual(['PHONE_NOT_VERIFIED']);
  });

  it('blocks a blacklisted account', () => {
    const blacklisted = { ...VERIFIED_CUSTOMER, blacklisted: true };
    expect(codes(checkBookingEligibility(blacklisted, utc('2026-09-10'), NOW))).toContain(
      'BLACKLISTED',
    );
  });

  it('blocks an already-expired licence', () => {
    const expired = { ...VERIFIED_CUSTOMER, licenseExpiry: utc('2026-08-01') };
    expect(codes(checkBookingEligibility(expired, utc('2026-09-10'), NOW))).toEqual([
      'LICENSE_EXPIRED',
    ]);
  });

  it('blocks a licence that is valid today but expires DURING the rental', () => {
    // PRD §6.1's "expiring before return date" clause — the easy one to
    // miss, because the licence passes a naive "is it valid now" check.
    const expiringMidRental = { ...VERIFIED_CUSTOMER, licenseExpiry: utc('2026-09-05') };
    expect(codes(checkBookingEligibility(expiringMidRental, utc('2026-09-10'), NOW))).toEqual([
      'LICENSE_EXPIRES_BEFORE_RETURN',
    ]);
  });

  it('allows a licence expiring after the return date', () => {
    const expiringLater = { ...VERIFIED_CUSTOMER, licenseExpiry: utc('2026-09-11') };
    expect(checkBookingEligibility(expiringLater, utc('2026-09-10'), NOW)).toEqual([]);
  });

  it('reports every failing rule at once rather than only the first', () => {
    // So a customer isn't sent round a loop fixing one blocker at a time.
    const messy: BookingCustomer = {
      verificationStatus: 'PENDING',
      emailVerified: false,
      phoneVerified: false,
      blacklisted: true,
      licenseExpiry: utc('2026-08-01'),
    };
    expect(codes(checkBookingEligibility(messy, utc('2026-09-10'), NOW)).sort()).toEqual(
      [
        'BLACKLISTED',
        'EMAIL_NOT_VERIFIED',
        'LICENSE_EXPIRED',
        'NOT_VERIFIED',
        'PHONE_NOT_VERIFIED',
      ].sort(),
    );
  });
});

const APPROVED_ACCOUNT: CorporateAccount = {
  approvalStatus: 'APPROVED',
  invoiceSuspended: false,
  creditLimitGhs: 20000,
};

describe('checkCorporateCredit — PRD §6.6', () => {
  it('allows a booking inside the remaining credit', () => {
    expect(checkCorporateCredit(APPROVED_ACCOUNT, 5000, 3000)).toEqual([]);
  });

  it('allows a booking that exactly consumes the remaining credit', () => {
    expect(checkCorporateCredit(APPROVED_ACCOUNT, 5000, 15000)).toEqual([]);
  });

  it('blocks a booking one pesewa over the limit and reports the available credit', () => {
    const issues = checkCorporateCredit(APPROVED_ACCOUNT, 5000, 15000.01);
    expect(codes(issues)).toEqual(['CREDIT_LIMIT_EXCEEDED']);
    expect(issues[0].availableCreditGhs).toBe(15000);
  });

  it('never reports negative available credit to the customer', () => {
    // An account already over its limit should read "GHS 0.00", not a
    // negative number that looks like a bug.
    const issues = checkCorporateCredit(APPROVED_ACCOUNT, 25000, 100);
    expect(issues[0].availableCreditGhs).toBe(0);
  });

  it('blocks an account that has not been approved for invoice billing', () => {
    const pending = { ...APPROVED_ACCOUNT, approvalStatus: 'PENDING' };
    expect(codes(checkCorporateCredit(pending, 0, 1000))).toEqual(['NOT_APPROVED']);
  });

  it('blocks an account suspended for overdue invoices', () => {
    const suspended = { ...APPROVED_ACCOUNT, invoiceSuspended: true };
    expect(codes(checkCorporateCredit(suspended, 0, 1000))).toEqual(['INVOICE_SUSPENDED']);
  });

  it('reports suspension and limit breach together', () => {
    const suspended = { ...APPROVED_ACCOUNT, invoiceSuspended: true };
    expect(codes(checkCorporateCredit(suspended, 19000, 5000)).sort()).toEqual(
      ['CREDIT_LIMIT_EXCEEDED', 'INVOICE_SUSPENDED'].sort(),
    );
  });

  it('rejects negative inputs', () => {
    expect(() => checkCorporateCredit(APPROVED_ACCOUNT, -1, 100)).toThrow();
    expect(() => checkCorporateCredit(APPROVED_ACCOUNT, 100, -1)).toThrow();
  });
});
