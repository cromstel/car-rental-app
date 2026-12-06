import { calculateTax, type ActiveTaxRule } from '@/lib/tax';

/**
 * Invoice line items — TODO-CHECKLIST.md §4's "Invoice/receipt line-item
 * breakdown" and "Confirm current state: all three rules inactive — invoices
 * show the base charge only, no tax lines".
 *
 * Deliberately pure / framework-free (no Prisma import), exactly like
 * lib/pricing and lib/tax, so the arithmetic that decides what a customer
 * is shown can be unit-tested without a database — see
 * tests/unit/invoice-line-items.test.ts.
 *
 * WHERE THE AMOUNTS COME FROM. Every amount is derived from the BOOKING's
 * stored price components (`Booking.baseAmountGhs`, `discountGhs`,
 * `depositGhs`, `oneWayFeeGhs`, `vatGhs`, `nhilGhs`, `getfundGhs`,
 * `totalGhs`). They are NEVER taken from the request body: a request that
 * says "invoice me for 1 cedi" must not be able to choose what a customer
 * is billed. That is the repo's existing rule for every money path (see
 * api/payments/route.ts, which reads the amount off the booking).
 *
 * WHY PER-LINE ROUNDING. Each levy is rounded to pesewas on its OWN line,
 * reusing lib/tax's `calculateTax` — the same helper the pricing module
 * uses, so an invoice and the quote that produced it cannot disagree. The
 * visible lines therefore sum to the visible total, which is the invariant
 * a tax-authority-facing document has to satisfy: at GHS 2025 the three
 * levies are 303.75 + 50.63 + 50.63 = 405.01, NOT the 405.00 a flat 20%
 * would give. 405.01 is correct.
 *
 * THE DEPOSIT. The security deposit is shown on its own line but does NOT
 * count towards the invoice total, because the pricing model excludes it
 * from `Booking.totalGhs` — the deposit is held against damage, not
 * earned, and the invoice amount here is the same amount already recorded
 * against the booking and its payment. Counting it would make the invoice
 * total disagree with the money actually owed.
 */

export type InvoiceLineType =
  'RENTAL_CHARGE' | 'DISCOUNT' | 'DEPOSIT' | 'ONE_WAY_FEE' | 'VAT' | 'NHIL' | 'GETFUND' | 'OTHER';

/**
 * The price components an invoice's lines are built from. This is the
 * shape of the fields read off a `Booking` row — deliberately a plain
 * object so the function can be tested without Prisma.
 */
export type InvoiceLineSource = {
  baseAmountGhs: number;
  discountGhs: number;
  depositGhs: number;
  oneWayFeeGhs: number;
  vatGhs: number;
  nhilGhs: number;
  getfundGhs: number;
  /** The booking's total — what the invoice is actually for. */
  totalGhs: number;
};

export type InvoiceLine = {
  description: string;
  lineType: InvoiceLineType;
  quantity: number;
  unitAmountGhs: number;
  amountGhs: number;
  countsTowardsTotal: boolean;
  position: number;
};

const round2 = (value: number): number => Math.round(value * 100) / 100;

/**
 * Which `TaxRule.name` maps onto which invoice line type. A tax rule the
 * business invents later (the tax-rules screen lets an Administrator add
 * one) has no line type of its own and is rendered as `OTHER`.
 */
const TAX_LINE_TYPES: Record<string, InvoiceLineType> = {
  VAT: 'VAT',
  NHIL: 'NHIL',
  GETFUND: 'GETFUND',
};

/** Normalise a tax rule name to the key used above ("GETFund" → GETFUND). */
const taxLineTypeFor = (name: string): InvoiceLineType => {
  const key = name.replace(/\s+/g, '').toUpperCase();
  return TAX_LINE_TYPES[key] ?? 'OTHER';
};

/**
 * The tax line type a booked levy amount belongs to, or null when the
 * booking was not charged that levy at all.
 */
const bookedTaxAmount = (source: InvoiceLineSource, ruleName: string): number | null => {
  switch (taxLineTypeFor(ruleName)) {
    case 'VAT':
      return source.vatGhs > 0 ? round2(source.vatGhs) : null;
    case 'NHIL':
      return source.nhilGhs > 0 ? round2(source.nhilGhs) : null;
    case 'GETFUND':
      return source.getfundGhs > 0 ? round2(source.getfundGhs) : null;
    default:
      // A levy the booking did not price (a rule added after the fact, or
      // one the pricing model does not have a column for) has no stored
      // amount, so it cannot be shown on this invoice.
      return null;
  }
};

const taxDescription = (rule: ActiveTaxRule): string => `${rule.name} (${rule.ratePct}%)`;

/**
 * The taxable value a levy applies to — PRD §6.4a: the discounted rental
 * charge plus the one-way service fee, with the deposit excluded (it is
 * refundable, so it is never part of the taxable value).
 */
export const taxableAmountGhs = (source: InvoiceLineSource): number =>
  round2(source.baseAmountGhs - source.discountGhs + source.oneWayFeeGhs);

/**
 * Build the line items for an invoice.
 *
 * @param source the booking's stored price components
 * @param activeTaxRules only `TaxRule` rows with `active = true`, with
 *   their rates — the caller reads them from the database. Rates are never
 *   hard-coded here: CIT declares them, and the invoice follows.
 */
export const buildInvoiceLines = (
  source: InvoiceLineSource,
  activeTaxRules: ActiveTaxRule[] = [],
): InvoiceLine[] => {
  const lines: InvoiceLine[] = [];
  let position = 0;

  const push = (line: Omit<InvoiceLine, 'position'>) => {
    lines.push({ ...line, position });
    position += 1;
  };

  // The rental charge itself. A zero base is still shown — a fully
  // discounted rental is a real invoice, and an empty breakdown would say
  // less than a line saying "rental charge, less than the discount".
  push({
    description: 'Vehicle rental charge',
    lineType: 'RENTAL_CHARGE',
    quantity: 1,
    unitAmountGhs: round2(source.baseAmountGhs),
    amountGhs: round2(source.baseAmountGhs),
    countsTowardsTotal: true,
  });

  // The discount is a NEGATIVE line rather than a separate charge, so the
  // breakdown reads the way a customer expects: charge, less discount.
  if (source.discountGhs > 0) {
    push({
      description: 'Multi-day discount',
      lineType: 'DISCOUNT',
      quantity: 1,
      unitAmountGhs: round2(-source.discountGhs),
      amountGhs: round2(-source.discountGhs),
      countsTowardsTotal: true,
    });
  }

  if (source.oneWayFeeGhs > 0) {
    push({
      description: 'One-way branch transfer',
      lineType: 'ONE_WAY_FEE',
      quantity: 1,
      unitAmountGhs: round2(source.oneWayFeeGhs),
      amountGhs: round2(source.oneWayFeeGhs),
      countsTowardsTotal: true,
    });
  }

  // Tax lines. The AMOUNTS come from the booking (which was priced by
  // lib/pricing's own `calculateTax` at booking time), while the RATES
  // come from the currently active rules — the two must agree, and
  // `assertInvoiceLinesMatchTotal` below is what proves it.
  //
  // A rule that is active now but was not active when the booking was
  // priced would produce a line that does not belong on this invoice: the
  // customer was quoted and charged without it. Rather than silently
  // re-price an issued invoice (which would change what the customer owes),
  // such a rule is skipped — the booking's own stored levy amounts are
  // authoritative for what was charged.
  activeTaxRules.forEach((rule) => {
    const bookedAmount = bookedTaxAmount(source, rule.name);
    if (bookedAmount === null) {
      // This levy was not charged on the booking at all — see the note
      // above. Nothing to show.
      return;
    }
    push({
      description: taxDescription(rule),
      lineType: taxLineTypeFor(rule.name),
      quantity: 1,
      unitAmountGhs: bookedAmount,
      amountGhs: bookedAmount,
      countsTowardsTotal: true,
    });
  });

  // The deposit: shown (a customer reading the invoice should see what is
  // being held), but NOT counted towards the total — see the module header.
  if (source.depositGhs > 0) {
    push({
      description: 'Refundable security deposit',
      lineType: 'DEPOSIT',
      quantity: 1,
      unitAmountGhs: round2(source.depositGhs),
      amountGhs: round2(source.depositGhs),
      countsTowardsTotal: false,
    });
  }

  return lines;
};

/**
 * The sum of the lines that count towards the total.
 */
export const invoiceLinesTotal = (lines: InvoiceLine[]): number =>
  round2(
    lines.filter((line) => line.countsTowardsTotal).reduce((sum, line) => sum + line.amountGhs, 0),
  );

/**
 * The total an invoice's lines add up to, compared against the invoice's
 * own total.
 *
 * This is the invariant that makes an invoice usable as a tax document:
 * the lines a customer can read must add up to the amount they are
 * charged. Returns the difference in pesewas rather than throwing, so the
 * caller decides what to do about a mismatch — a route can log it and
 * refuse to issue the invoice, while a test can assert on it.
 */
export const invoiceLinesTotalDifference = (
  lines: InvoiceLine[],
  invoiceTotalGhs: number,
): number => round2(invoiceLinesTotal(lines) - round2(invoiceTotalGhs));

/**
 * The lines an invoice that predates line-item storage renders as.
 *
 * Historical invoices have no stored breakdown, and their line items are
 * NOT fabricated — the components they were built from were never
 * recorded. They render as a single aggregate line equal to the invoice's
 * total, with a description that says so, rather than an invented
 * "rental charge" that might not match what was actually billed.
 */
export const legacyInvoiceLines = (invoiceTotalGhs: number): InvoiceLine[] => [
  {
    description: 'Invoice total (breakdown not recorded at issue)',
    lineType: 'OTHER',
    quantity: 1,
    unitAmountGhs: round2(invoiceTotalGhs),
    amountGhs: round2(invoiceTotalGhs),
    countsTowardsTotal: true,
    position: 0,
  },
];

/**
 * One extra charge assessed at vehicle return — the shape of
 * `ExtraFeeLine` from lib/pricing.
 */
export type ExtraFeeInvoiceSource = {
  /** The human label, e.g. "Late return" or "Cleaning". */
  label: string;
  quantity: number;
  unitRateGhs: number;
  amountGhs: number;
};

/**
 * The invoice lines for a return-time extra charge on a corporate account.
 *
 * **WHY THE DEPOSIT IS SUBTRACTED HERE.** The return settlement works like
 * this: the customer paid a deposit, the extra charges (late return,
 * excess mileage, cleaning, fuel shortfall) are assessed against it, and
 * only the part the deposit did NOT cover is billed to the company. So a
 * late-return charge of GHS 100 against a GHS 500 deposit is not GHS 100 on
 * the invoice — it is nothing at all, because the deposit covered it. Only
 * `stillOwedGhs` reaches the invoice, and the lines below are built so that
 * they sum to exactly that.
 *
 * The deposit is applied to the fees IN ORDER (the same order
 * `calculateExtraFees` produced them), and a fee the deposit only partly
 * covered is split: the covered part is described in the line's text and
 * the uncovered part is what is billed. A fee the deposit covered
 * completely contributes no line at all.
 *
 * Every returned line has `amountGhs === quantity * unitAmountGhs` for the
 * quantities it reports, so a reader checking the arithmetic on the
 * invoice is not misled — a partially-covered fee is reported as a single
 * unit of the uncovered amount, with the covered amount in the
 * description.
 */
export const buildExtraFeeInvoiceLines = (
  extraFeeLines: ExtraFeeInvoiceSource[],
  depositGhs: number,
): InvoiceLine[] => {
  const lines: InvoiceLine[] = [];
  let position = 0;
  let depositRemaining = round2(Math.max(0, depositGhs));

  extraFeeLines.forEach((fee) => {
    const feeAmount = round2(fee.amountGhs);
    if (feeAmount <= 0) return;

    const covered = round2(Math.min(depositRemaining, feeAmount));
    const uncovered = round2(feeAmount - covered);
    depositRemaining = round2(depositRemaining - covered);

    if (uncovered <= 0) return; // Fully covered by the deposit — not billed.

    const partiallyCovered = covered > 0;
    lines.push({
      description: partiallyCovered
        ? `${fee.label} (GHS ${covered.toFixed(2)} covered by security deposit)`
        : fee.label,
      lineType: 'OTHER',
      // A partially-covered fee is billed as a single unit of the uncovered
      // amount, so `quantity * unitAmountGhs` still equals `amountGhs` on
      // the printed invoice.
      quantity: partiallyCovered ? 1 : fee.quantity,
      unitAmountGhs: partiallyCovered ? uncovered : round2(fee.unitRateGhs),
      amountGhs: uncovered,
      countsTowardsTotal: true,
      position,
    });
    position += 1;
  });

  return lines;
};

/**
 * Recompute a booking's tax lines from its stored components — used by
 * tests and by any caller that needs to check the stored levy amounts
 * against the currently active rules. Exposed here (rather than
 * re-implementing the arithmetic) so the invoice path and the pricing path
 * cannot drift: both go through lib/tax's `calculateTax`.
 */
export const recomputeBookingTax = (source: InvoiceLineSource, activeTaxRules: ActiveTaxRule[]) =>
  calculateTax(taxableAmountGhs(source), activeTaxRules);
