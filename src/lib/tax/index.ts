/**
 * Tax calculator — PRD §6.4a, IMPLEMENT.md §5/§14. Sums only `TaxRule`
 * rows where `active = true` onto the base rental charge. Never
 * hard-codes VAT/NHIL/GETFund — reads whatever Finance/Billing Admin has
 * declared active, so this function has no opinion about *which* taxes
 * exist beyond "whatever is passed in as active."
 *
 * Deliberately pure / framework-free (no Prisma import) so it's trivially
 * unit-testable per IMPLEMENT.md §8 and TODO-CHECKLIST.md §4's two
 * required cases (all-inactive current state; an active-rules case) —
 * see tests/unit/tax-calculator.test.ts.
 */

export type ActiveTaxRule = {
  name: string;
  ratePct: number;
};

export type TaxBreakdownLine = {
  name: string;
  ratePct: number;
  amountGhs: number;
};

export type TaxCalculationResult = {
  baseAmountGhs: number;
  taxLines: TaxBreakdownLine[];
  totalTaxGhs: number;
  totalGhs: number;
};

const round2 = (value: number): number => Math.round(value * 100) / 100;

/**
 * ROUNDING, deliberately: each levy is rounded to pesewas on its OWN line
 * and the total is the sum of those rounded lines — not the taxable value
 * times a combined rate. On a GRA-format invoice the per-levy lines are
 * what's displayed and what's remitted for each levy, so the total a
 * customer is charged has to equal the sum of the lines they can read.
 *
 * This is visible at rates that land on a half-pesewa: GHS 2025 at
 * 15 + 2.5 + 2.5 gives 303.75 + 50.63 + 50.63 = 405.01, where a flat 20%
 * would give 405.00. 405.01 is correct; an invoice whose lines don't add
 * up to its own total is the bug. Pinned by an invariant test in
 * tests/unit/pricing-calculator.test.ts.
 */

/**
 * @param baseAmountGhs the taxable value — the rental charge before tax
 *   (PRD §6.4a: all rules apply to the same taxable value, not compounded)
 * @param activeRules only rules with `active = true`; pass an empty array
 *   for the current confirmed state (all three rules inactive, PRD §6.4a)
 */
export const calculateTax = (
  baseAmountGhs: number,
  activeRules: ActiveTaxRule[],
): TaxCalculationResult => {
  if (baseAmountGhs < 0) {
    throw new Error('baseAmountGhs must not be negative');
  }

  const taxLines: TaxBreakdownLine[] = activeRules.map((rule) => ({
    name: rule.name,
    ratePct: rule.ratePct,
    amountGhs: round2(baseAmountGhs * (rule.ratePct / 100)),
  }));

  const totalTaxGhs = round2(taxLines.reduce((sum, line) => sum + line.amountGhs, 0));

  return {
    baseAmountGhs: round2(baseAmountGhs),
    taxLines,
    totalTaxGhs,
    totalGhs: round2(baseAmountGhs + totalTaxGhs),
  };
};

/** Convenience seed matching PRD §6.4a's three named taxes, for callers
 * that already have `TaxRule` rows and just want the shape mapped. */
export const GHANA_TAX_RULE_NAMES = ['VAT', 'NHIL', 'GETFund'] as const;
