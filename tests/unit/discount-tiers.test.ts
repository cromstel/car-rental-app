import { describe, expect, it } from 'vitest';

import { findDuplicateMinDays, sortTiersByMinDays, validateTierFields } from '@/lib/pricing/tiers';
import { resolveDiscountPct } from '@/lib/pricing';
import {
  discountTierCreateSchema,
  discountTierSchema,
  discountTierUpdateSchema,
} from '@/types/vehicle';

// TODO-CHECKLIST.md §4 — "Multi-day discount tiers". The seeded values in
// scripts/seed.ts (Salon/SUV: 7+ days = 10%, VAN: 5+ days = 12%) are the
// business's existing policy; these tests pin the rules the admin CRUD
// enforces so an edit can't produce an ambiguous or nonsensical tier.

describe('discountTierSchema', () => {
  it('accepts the seeded tier values', () => {
    expect(discountTierSchema.safeParse({ minDays: 7, discountPct: 10 }).success).toBe(true);
    expect(discountTierSchema.safeParse({ minDays: 5, discountPct: 12 }).success).toBe(true);
  });

  it('coerces string form values (what a number input actually sends)', () => {
    const parsed = discountTierSchema.safeParse({ minDays: '7', discountPct: '10' });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).toEqual({ minDays: 7, discountPct: 10 });
    }
  });

  it('rejects a non-positive or fractional minimum length', () => {
    expect(discountTierSchema.safeParse({ minDays: 0, discountPct: 10 }).success).toBe(false);
    expect(discountTierSchema.safeParse({ minDays: -7, discountPct: 10 }).success).toBe(false);
    expect(discountTierSchema.safeParse({ minDays: 7.5, discountPct: 10 }).success).toBe(false);
  });

  it('rejects a 0% discount — indistinguishable from having no tier at all', () => {
    expect(discountTierSchema.safeParse({ minDays: 7, discountPct: 0 }).success).toBe(false);
  });

  it('rejects a discount above 100% — it would make the charge negative', () => {
    expect(discountTierSchema.safeParse({ minDays: 7, discountPct: 100.01 }).success).toBe(false);
    expect(discountTierSchema.safeParse({ minDays: 7, discountPct: 150 }).success).toBe(false);
  });

  it('accepts a 100% discount (a free rental is a legitimate business choice)', () => {
    expect(discountTierSchema.safeParse({ minDays: 7, discountPct: 100 }).success).toBe(true);
  });
});

describe('discountTierCreateSchema', () => {
  it('requires a vehicle type', () => {
    expect(discountTierCreateSchema.safeParse({ minDays: 7, discountPct: 10 }).success).toBe(false);
    expect(
      discountTierCreateSchema.safeParse({ vehicleTypeId: 'vt-1', minDays: 7, discountPct: 10 })
        .success,
    ).toBe(true);
  });
});

describe('discountTierUpdateSchema', () => {
  it('allows a partial edit — either field on its own', () => {
    expect(discountTierUpdateSchema.safeParse({ minDays: 14 }).success).toBe(true);
    expect(discountTierUpdateSchema.safeParse({ discountPct: 15 }).success).toBe(true);
    expect(discountTierUpdateSchema.safeParse({}).success).toBe(true);
  });

  it('still rejects an out-of-range discount on a partial edit', () => {
    expect(discountTierUpdateSchema.safeParse({ discountPct: 120 }).success).toBe(false);
    expect(discountTierUpdateSchema.safeParse({ minDays: 0 }).success).toBe(false);
  });
});

describe('validateTierFields', () => {
  it('accepts the seeded values', () => {
    expect(validateTierFields(7, 10)).toBeNull();
    expect(validateTierFields(5, 12)).toBeNull();
    expect(validateTierFields(14, 20)).toBeNull();
  });

  it('rejects a non-positive or fractional minimum length', () => {
    expect(validateTierFields(0, 10)).toMatch(/positive whole number/i);
    expect(validateTierFields(-1, 10)).toMatch(/positive whole number/i);
    expect(validateTierFields(7.5, 10)).toMatch(/positive whole number/i);
  });

  it('rejects a 0% or negative discount', () => {
    expect(validateTierFields(7, 0)).toMatch(/greater than 0/i);
    expect(validateTierFields(7, -5)).toMatch(/greater than 0/i);
  });

  it('rejects a discount above 100% and says why', () => {
    expect(validateTierFields(7, 100.5)).toMatch(/negative/i);
    expect(validateTierFields(7, 100)).toBeNull();
  });

  it('rejects a non-finite discount', () => {
    expect(validateTierFields(7, Number.NaN)).toMatch(/greater than 0/i);
    expect(validateTierFields(7, Number.POSITIVE_INFINITY)).toMatch(/100%/i);
  });
});

describe('findDuplicateMinDays', () => {
  const tiers = [
    { id: 't1', minDays: 5 },
    { id: 't2', minDays: 7 },
  ];

  it('reports no duplicate when the threshold is unused', () => {
    expect(findDuplicateMinDays(tiers, 10)).toBeNull();
  });

  it('reports the clashing threshold when one already exists', () => {
    expect(findDuplicateMinDays(tiers, 7)).toBe(7);
  });

  it('ignores the tier being edited when checking itself', () => {
    // Editing t2 from 7 days to 14 must not collide with its own current row.
    expect(findDuplicateMinDays(tiers, 7, 't2')).toBeNull();
    expect(findDuplicateMinDays(tiers, 7, 't1')).toBe(7);
  });
});

describe('sortTiersByMinDays', () => {
  it('orders tiers by ascending minimum length', () => {
    const sorted = sortTiersByMinDays([
      { id: 'b', minDays: 14 },
      { id: 'a', minDays: 5 },
      { id: 'c', minDays: 7 },
    ]);
    expect(sorted.map((tier) => tier.minDays)).toEqual([5, 7, 14]);
  });

  it('does not mutate the input', () => {
    const tiers = [
      { id: 'b', minDays: 14 },
      { id: 'a', minDays: 5 },
    ];
    sortTiersByMinDays(tiers);
    expect(tiers.map((tier) => tier.minDays)).toEqual([14, 5]);
  });
});

describe('resolveDiscountPct with admin-managed tiers', () => {
  it('applies the highest qualifying tier, and tiers do not stack', () => {
    const tiers = [
      { minDays: 7, discountPct: 10 },
      { minDays: 14, discountPct: 20 },
    ];
    expect(resolveDiscountPct(6, tiers)).toBe(0);
    expect(resolveDiscountPct(7, tiers)).toBe(10);
    expect(resolveDiscountPct(14, tiers)).toBe(20);
    expect(resolveDiscountPct(30, tiers)).toBe(20);
  });

  it('is unaffected by the order the admin saved the tiers in', () => {
    const ascending = [
      { minDays: 7, discountPct: 10 },
      { minDays: 14, discountPct: 20 },
    ];
    const descending = [...ascending].reverse();
    expect(resolveDiscountPct(30, descending)).toBe(resolveDiscountPct(30, ascending));
  });
});
