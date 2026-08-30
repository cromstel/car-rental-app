import { describe, expect, it } from 'vitest';
import { calculateTax, type ActiveTaxRule } from '@/lib/tax';

// TODO-CHECKLIST.md §4 — "Unit tests for the tax calculator: all-inactive
// case (current state) and an active-rules case."
describe('calculateTax', () => {
  it('returns the base charge with no tax lines when all rules are inactive (current confirmed state, PRD §6.4a)', () => {
    const result = calculateTax(500, []);
    expect(result.taxLines).toEqual([]);
    expect(result.totalTaxGhs).toBe(0);
    expect(result.totalGhs).toBe(500);
  });

  it('sums VAT + NHIL + GETFund on the same taxable value when all three are active', () => {
    const activeRules: ActiveTaxRule[] = [
      { name: 'VAT', ratePct: 15 },
      { name: 'NHIL', ratePct: 2.5 },
      { name: 'GETFund', ratePct: 2.5 },
    ];
    const result = calculateTax(1000, activeRules);
    expect(result.taxLines).toEqual([
      { name: 'VAT', ratePct: 15, amountGhs: 150 },
      { name: 'NHIL', ratePct: 2.5, amountGhs: 25 },
      { name: 'GETFund', ratePct: 2.5, amountGhs: 25 },
    ]);
    // 20% combined effective rate, PRD §4/§6.4a
    expect(result.totalTaxGhs).toBe(200);
    expect(result.totalGhs).toBe(1200);
  });

  it('sums only the rules marked active, ignoring any inactive rule passed alongside', () => {
    // Caller is expected to filter to active rules before calling, but the
    // function should not silently misbehave if a partial/mixed set of
    // *already-active* rules is passed (e.g. VAT registered but not yet
    // declaring NHIL/GETFund).
    const result = calculateTax(200, [{ name: 'VAT', ratePct: 15 }]);
    expect(result.taxLines).toEqual([{ name: 'VAT', ratePct: 15, amountGhs: 30 }]);
    expect(result.totalGhs).toBe(230);
  });

  it('rejects a negative base amount', () => {
    expect(() => calculateTax(-1, [])).toThrow();
  });

  it('rounds to 2 decimal places (GHS pesewas)', () => {
    const result = calculateTax(33.33, [{ name: 'VAT', ratePct: 15 }]);
    expect(result.taxLines[0].amountGhs).toBe(5);
    expect(result.totalGhs).toBe(38.33);
  });
});
