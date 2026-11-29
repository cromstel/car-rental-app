/**
 * Module 2: Multi-Currency & Regional Expansion Gateway
 * Supports currency conversion (GHS/GHC, USD, EUR, NGN, XOF) and multi-currency formatting.
 */

export type SupportedCurrency = 'GHS' | 'GHC' | 'USD' | 'EUR' | 'NGN' | 'XOF';

// Exchange rates relative to GHS/GHC (Ghanaian Cedi as base)
const EXCHANGE_RATES: Record<SupportedCurrency, number> = {
  GHS: 1.0,
  GHC: 1.0,
  USD: 0.077, // ~13 GHS per USD
  EUR: 0.073, // ~13.7 GHS per EUR
  NGN: 115.5, // ~15 NGN per 1 GHS (example cross rate)
  XOF: 47.8,  // West African CFA Franc
};

const CURRENCY_SYMBOLS: Record<SupportedCurrency, string> = {
  GHS: 'GHC ',
  GHC: 'GHC ',
  USD: '$',
  EUR: '€',
  NGN: '₦',
  XOF: 'CFA ',
};

export const convertCurrency = (amountGhs: number, targetCurrency: SupportedCurrency): number => {
  const rate = EXCHANGE_RATES[targetCurrency] ?? 1.0;
  return Number((amountGhs * rate).toFixed(2));
};

export const formatCurrency = (amountGhs: number, currency: SupportedCurrency = 'GHC'): string => {
  const converted = convertCurrency(amountGhs, currency);
  const symbol = CURRENCY_SYMBOLS[currency] ?? `${currency} `;
  return `${symbol}${converted.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};
