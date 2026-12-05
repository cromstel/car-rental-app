import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

// Mock Prisma and the staff-session gate BEFORE importing the route, so
// the route's writes hit the mock instead of a real database — the same
// pattern as tests/integration/availability.test.ts. The mock fns live on
// `vi.hoisted` because vi.mock factories are hoisted above the imports.
const {
  bookingFindUnique,
  taxRuleFindMany,
  invoiceCreate,
  bookingUpdate,
  paymentCreate,
  $transaction,
} = vi.hoisted(() => ({
  bookingFindUnique: vi.fn(),
  taxRuleFindMany: vi.fn(),
  invoiceCreate: vi.fn(),
  bookingUpdate: vi.fn(),
  paymentCreate: vi.fn(),
  $transaction: vi.fn(),
}));

vi.mock('@/lib/db/prisma', () => ({
  prisma: {
    booking: { findUnique: bookingFindUnique },
    taxRule: { findMany: taxRuleFindMany },
    invoice: { create: invoiceCreate },
    $transaction,
  },
}));

vi.mock('@/lib/auth/require-staff-session', () => ({
  requireRole: vi.fn(async () => ({
    id: 'staff_1',
    fullName: 'Finance Admin',
    email: 'finance@cit.test',
    role: 'FINANCE_ADMIN',
    department: 'FINANCE_BILLING',
    branchId: null,
    twoFactorEnabled: true,
  })),
}));

vi.mock('@/lib/notifications/events', () => ({
  notifyBookingConfirmed: vi.fn(async () => undefined),
  notifyInvoiceIssued: vi.fn(async () => undefined),
}));

import { POST } from '@/app/api/invoices/route';
import {
  buildInvoiceLines,
  invoiceLinesTotal,
  invoiceLinesTotalDifference,
  legacyInvoiceLines,
  taxableAmountGhs,
  type InvoiceLineSource,
} from '@/lib/payments/invoice-lines';
import type { ActiveTaxRule } from '@/lib/tax';

/**
 * Invoice line items — TODO-CHECKLIST.md §4.
 *
 * Two checklist items are pinned here:
 *
 *  - "Confirm current state: all three rules inactive — invoices show the
 *    base charge only, no tax lines."
 *  - "Invoice/receipt line-item breakdown matching GRA's required format,
 *    when rules are active" — plus the note in the same section: at GHS
 *    2025 the three levies round to 303.75 + 50.63 + 50.63 = 405.01, NOT
 *    the 45.00 a flat 20% gives, and an invoice's visible lines must sum to
 *    its visible total.
 *
 * Pure functions, no Prisma — the same split as lib/pricing and lib/tax.
 */

const ALL_ACTIVE: ActiveTaxRule[] = [
  { name: 'VAT', ratePct: 15 },
  { name: 'NHIL', ratePct: 2.5 },
  { name: 'GETFund', ratePct: 2.5 },
];

/** A booking priced with all three levies active — the source the pricing
 * module itself would have produced (see tests/unit/pricing-calculator.test.ts). */
const bookingWithTaxes: InvoiceLineSource = {
  baseAmountGhs: 2250,
  discountGhs: 225,
  depositGhs: 500,
  oneWayFeeGhs: 0,
  vatGhs: 303.75,
  nhilGhs: 50.63,
  getfundGhs: 50.63,
  totalGhs: 2430.01,
};

/** A booking priced with every tax rule inactive — CIT's current state. */
const bookingNoTaxes: InvoiceLineSource = {
  baseAmountGhs: 2025,
  discountGhs: 0,
  depositGhs: 500,
  oneWayFeeGhs: 0,
  vatGhs: 0,
  nhilGhs: 0,
  getfundGhs: 0,
  totalGhs: 2025,
};

describe('buildInvoiceLines — all tax rules inactive (the current confirmed state)', () => {
  it('produces the base charge only, with no tax lines', () => {
    const lines = buildInvoiceLines(bookingNoTaxes, []);

    const taxLines = lines.filter((line) => ['VAT', 'NHIL', 'GETFUND'].includes(line.lineType));
    expect(taxLines).toEqual([]);
    expect(lines).toHaveLength(2); // rental charge + refundable deposit
    expect(lines[0]).toMatchObject({
      lineType: 'RENTAL_CHARGE',
      amountGhs: 2025,
      countsTowardsTotal: true,
    });
  });

  it('sums the chargeable lines exactly to the booking total', () => {
    const lines = buildInvoiceLines(bookingNoTaxes, []);
    expect(invoiceLinesTotal(lines)).toBe(2025);
    expect(invoiceLinesTotalDifference(lines, bookingNoTaxes.totalGhs)).toBe(0);
  });

  it('shows the refundable deposit on its own line without counting it towards the total', () => {
    const lines = buildInvoiceLines(bookingNoTaxes, []);
    const deposit = lines.find((line) => line.lineType === 'DEPOSIT');
    expect(deposit).toMatchObject({ amountGhs: 500, countsTowardsTotal: false });
    // The deposit is held against damage, not owed — including it in the
    // total would disagree with Booking.totalGhs and the payment recorded
    // against the booking.
    expect(invoiceLinesTotal(lines)).toBe(2025);
  });
});

describe('buildInvoiceLines — tax rules active', () => {
  it('adds one line per active rule', () => {
    const lines = buildInvoiceLines(bookingWithTaxes, ALL_ACTIVE);

    const taxLines = lines.filter((line) => ['VAT', 'NHIL', 'GETFUND'].includes(line.lineType));
    expect(taxLines.map((line) => line.lineType)).toEqual(['VAT', 'NHIL', 'GETFUND']);
    expect(taxLines.map((line) => line.amountGhs)).toEqual([303.75, 50.63, 50.63]);
    expect(taxLines.map((line) => line.description)).toEqual([
      'VAT (15%)',
      'NHIL (2.5%)',
      'GETFund (2.5%)',
    ]);
  });

  it('sums the lines exactly to the total — 405.01, not the 405.00 a flat 20% gives', () => {
    const lines = buildInvoiceLines(bookingWithTaxes, ALL_ACTIVE);
    expect(invoiceLinesTotal(lines)).toBe(2430.01);
    expect(invoiceLinesTotalDifference(lines, bookingWithTaxes.totalGhs)).toBe(0);

    // The per-line rounding is the point: each levy rounds on its own, and
    // the total is the sum of the rounded lines.
    const taxLines = lines.filter((line) => ['VAT', 'NHIL', 'GETFUND'].includes(line.lineType));
    expect(taxLines.reduce((sum, line) => sum + line.amountGhs, 0)).toBeCloseTo(405.01, 10);
  });

  it('shows only the rules that are active', () => {
    const lines = buildInvoiceLines(bookingWithTaxes, [{ name: 'VAT', ratePct: 15 }]);
    const taxLines = lines.filter((line) => ['VAT', 'NHIL', 'GETFUND'].includes(line.lineType));
    expect(taxLines).toHaveLength(1);
    expect(taxLines[0].lineType).toBe('VAT');
  });

  it('never shows a levy the booking was not charged, even if the rule is active now', () => {
    // The rule was switched on AFTER the booking was priced. The customer
    // was quoted and charged without it, so re-pricing the issued invoice
    // would change what they owe. The booking's stored amount is
    // authoritative.
    const lines = buildInvoiceLines(bookingNoTaxes, ALL_ACTIVE);
    const taxLines = lines.filter((line) => ['VAT', 'NHIL', 'GETFUND'].includes(line.lineType));
    expect(taxLines).toEqual([]);
    expect(invoiceLinesTotal(lines)).toBe(bookingNoTaxes.totalGhs);
  });
});

describe('buildInvoiceLines — discount, deposit and one-way fee', () => {
  it('represents the discount as a negative line', () => {
    const lines = buildInvoiceLines(bookingWithTaxes, ALL_ACTIVE);
    const discount = lines.find((line) => line.lineType === 'DISCOUNT');

    expect(discount).toBeDefined();
    expect(discount!.amountGhs).toBe(-225);
    expect(discount!.unitAmountGhs).toBe(-225);
    expect(discount!.countsTowardsTotal).toBe(true);
  });

  it('omits the discount line entirely when there is no discount', () => {
    const lines = buildInvoiceLines(bookingNoTaxes, []);
    expect(lines.find((line) => line.lineType === 'DISCOUNT')).toBeUndefined();
  });

  it('shows the deposit and the one-way fee as their own lines', () => {
    const source: InvoiceLineSource = {
      baseAmountGhs: 1000,
      discountGhs: 0,
      depositGhs: 750,
      oneWayFeeGhs: 120,
      vatGhs: 0,
      nhilGhs: 0,
      getfundGhs: 0,
      totalGhs: 1120,
    };
    const lines = buildInvoiceLines(source, []);

    const deposit = lines.find((line) => line.lineType === 'DEPOSIT');
    expect(deposit).toMatchObject({ amountGhs: 750, countsTowardsTotal: false });

    const oneWay = lines.find((line) => line.lineType === 'ONE_WAY_FEE');
    expect(oneWay).toMatchObject({ amountGhs: 120, countsTowardsTotal: true });

    expect(invoiceLinesTotal(lines)).toBe(1120);
  });

  it('omits the one-way fee line when there was no one-way fee', () => {
    const lines = buildInvoiceLines(bookingNoTaxes, []);
    expect(lines.find((line) => line.lineType === 'ONE_WAY_FEE')).toBeUndefined();
  });
});

describe('taxableAmountGhs', () => {
  it('is the discounted rental charge plus the one-way fee, excluding the deposit', () => {
    expect(
      taxableAmountGhs({
        baseAmountGhs: 2250,
        discountGhs: 225,
        depositGhs: 500,
        oneWayFeeGhs: 50,
        vatGhs: 0,
        nhilGhs: 0,
        getfundGhs: 0,
        totalGhs: 0,
      }),
    ).toBe(2075);
  });
});

describe('invoiceLinesTotalDifference', () => {
  it('reports zero when the lines add up to the invoice total', () => {
    const lines = buildInvoiceLines(bookingWithTaxes, ALL_ACTIVE);
    expect(invoiceLinesTotalDifference(lines, 2430.01)).toBe(0);
  });

  it('reports the difference when they do not', () => {
    const lines = buildInvoiceLines(bookingNoTaxes, []);
    expect(invoiceLinesTotalDifference(lines, 2000)).toBe(25);
  });
});

describe('legacyInvoiceLines', () => {
  it('renders a pre-line-item invoice as a single aggregate line equal to its total', () => {
    // Existing invoices have no stored breakdown. Their historical line
    // items are NOT fabricated — the components they were built from were
    // never recorded — so they render as one aggregate line.
    const lines = legacyInvoiceLines(1500.5);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({
      lineType: 'OTHER',
      amountGhs: 1500.5,
      countsTowardsTotal: true,
    });
    expect(invoiceLinesTotal(lines)).toBe(1500.5);
  });
});

// --- POST /api/invoices — the route writes lines derived from the BOOKING,
// never from the request body. --------------------------------------------

const CORPORATE_BOOKING = {
  id: 'booking_1',
  customerId: 'cust_1',
  vehicleId: 'veh_1',
  status: 'PENDING',
  baseAmountGhs: '2250.00',
  discountGhs: '225.00',
  depositGhs: '500.00',
  oneWayFeeGhs: '0.00',
  vatGhs: '303.75',
  nhilGhs: '50.63',
  getfundGhs: '50.63',
  totalGhs: '2430.01',
  customer: {
    id: 'cust_1',
    accountType: 'CORPORATE',
    corporateProfile: {
      id: 'profile_1',
      approvalStatus: 'APPROVED',
      invoiceSuspended: false,
      paymentTermsDays: 5,
    },
  },
};

const postInvoice = (body: unknown) =>
  POST(
    new NextRequest('http://localhost:3030/api/invoices', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  );

describe('POST /api/invoices — line items written from the booking', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    $transaction.mockImplementation(async (fn: (tx: unknown) => unknown) =>
      fn({
        invoice: { create: invoiceCreate },
        booking: { update: bookingUpdate },
        payment: { create: paymentCreate },
      }),
    );
    bookingFindUnique.mockResolvedValue(CORPORATE_BOOKING);
    invoiceCreate.mockImplementation(
      async ({ data }: { data: { lineItems?: { create: unknown[] } } }) => ({
        id: 'inv_1',
        ...data,
        lineItems: data.lineItems?.create ?? [],
      }),
    );
  });

  it('writes no tax lines and sums to the total when all tax rules are inactive (current seeded state)', async () => {
    // The seed (scripts/seed.ts) creates VAT/NHIL/GETFund with active: false,
    // verified against a seeded database — this is CIT's current state.
    taxRuleFindMany.mockResolvedValue([]);
    const bookingNoTax = {
      ...CORPORATE_BOOKING,
      baseAmountGhs: '2025.00',
      discountGhs: '0.00',
      vatGhs: '0.00',
      nhilGhs: '0.00',
      getfundGhs: '0.00',
      totalGhs: '2025.00',
    };
    bookingFindUnique.mockResolvedValue(bookingNoTax);

    const response = await postInvoice({ bookingId: 'booking_1' });
    expect(response.status).toBe(201);

    const written = invoiceCreate.mock.calls[0][0].data.lineItems.create as {
      lineType: string;
      amountGhs: number;
    }[];
    const taxLines = written.filter((line) => ['VAT', 'NHIL', 'GETFUND'].includes(line.lineType));
    expect(taxLines).toEqual([]);
    expect(written.some((line) => line.lineType === 'RENTAL_CHARGE')).toBe(true);
    // The base charge only: the chargeable lines sum exactly to the total.
    const sum = written
      .filter((line) => line.lineType !== 'DEPOSIT')
      .reduce((total, line) => total + line.amountGhs, 0);
    expect(Math.round(sum * 100) / 100).toBe(2025);
  });

  it('writes one rounded line per active rule and the lines sum exactly to the invoice total', async () => {
    taxRuleFindMany.mockResolvedValue(
      ALL_ACTIVE.map((rule) => ({ ...rule, ratePct: String(rule.ratePct) })),
    );

    const response = await postInvoice({ bookingId: 'booking_1' });
    expect(response.status).toBe(201);

    const written = invoiceCreate.mock.calls[0][0].data.lineItems.create as {
      lineType: string;
      amountGhs: number;
      description: string;
    }[];
    const taxLines = written.filter((line) => ['VAT', 'NHIL', 'GETFUND'].includes(line.lineType));
    expect(taxLines.map((line) => [line.lineType, line.amountGhs])).toEqual([
      ['VAT', 303.75],
      ['NHIL', 50.63],
      ['GETFUND', 50.63],
    ]);
    expect(taxLines.map((line) => line.description)).toEqual([
      'VAT (15%)',
      'NHIL (2.5%)',
      'GETFund (2.5%)',
    ]);

    const sum = written
      .filter((line) => line.lineType !== 'DEPOSIT')
      .reduce((total, line) => total + line.amountGhs, 0);
    expect(Math.round(sum * 100) / 100).toBe(2430.01);
  });

  it('writes the discount as a negative line and the deposit as a non-charging line', async () => {
    taxRuleFindMany.mockResolvedValue([]);
    bookingFindUnique.mockResolvedValue({
      ...CORPORATE_BOOKING,
      discountGhs: '225.00',
      baseAmountGhs: '2250.00',
      vatGhs: '0.00',
      nhilGhs: '0.00',
      getfundGhs: '0.00',
      totalGhs: '2025.00',
    });

    const response = await postInvoice({ bookingId: 'booking_1' });
    expect(response.status).toBe(201);

    const written = invoiceCreate.mock.calls[0][0].data.lineItems.create as {
      lineType: string;
      amountGhs: number;
      countsTowardsTotal: boolean;
    }[];
    const discount = written.find((line) => line.lineType === 'DISCOUNT');
    expect(discount).toMatchObject({ amountGhs: -225, countsTowardsTotal: true });
    const deposit = written.find((line) => line.lineType === 'DEPOSIT');
    expect(deposit).toMatchObject({ amountGhs: 500, countsTowardsTotal: false });
  });

  it('takes amounts from the booking, never from the request body', async () => {
    taxRuleFindMany.mockResolvedValue([]);
    bookingFindUnique.mockResolvedValue({
      ...CORPORATE_BOOKING,
      baseAmountGhs: '2025.00',
      discountGhs: '0.00',
      vatGhs: '0.00',
      nhilGhs: '0.00',
      getfundGhs: '0.00',
      totalGhs: '2025.00',
    });

    // A request trying to invoice for a different amount — the body only
    // names the booking; the schema has no amount field at all.
    const response = await postInvoice({ bookingId: 'booking_1', amountGhs: 1 });
    expect(response.status).toBe(201);
    expect(invoiceCreate.mock.calls[0][0].data.amountGhs).toBe('2025.00');
  });
});
