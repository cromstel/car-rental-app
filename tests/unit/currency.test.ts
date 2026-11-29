import { describe, it, expect } from 'vitest';
import { convertCurrency, formatCurrency } from '@/lib/pricing/currency';

describe('Multi-Currency & Regional Expansion Gateway', () => {
  it('should convert GHC to other currencies correctly', () => {
    expect(convertCurrency(130, 'GHC')).toBe(130);
    expect(convertCurrency(13, 'USD')).toBe(1.00);
    expect(convertCurrency(13.7, 'EUR')).toBe(1.00);
  });

  it('should format currency correctly with proper symbols', () => {
    expect(formatCurrency(100, 'GHC')).toBe('GHC 100.00');
    expect(formatCurrency(13, 'USD')).toBe('$1.00');
    expect(formatCurrency(13.7, 'EUR')).toBe('€1.00');
  });
});
