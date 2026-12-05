import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

/**
 * TODO-CHECKLIST.md §15.8 — the customer payment-methods page must never
 * handle a raw card number (PAN), expiry, or card security code, and must not
 * claim tokenization that does not happen.
 *
 * The repo's Paystack integration is server-side only: POST /api/payments
 * initializes a transaction and returns Paystack's hosted `authorizationUrl`,
 * and the webhook confirms the charge. There is no Paystack Inline/Pop
 * frontend SDK anywhere in the codebase and PAYSTACK_PUBLIC_KEY is documented
 * as unread, so the page cannot collect card fields at all — cards are entered
 * on Paystack's hosted checkout. These are source-level assertions (the page is
 * a React component tree, not an importable function), which is the only way
 * to pin this property down.
 */
const PAGE_PATH = fileURLToPath(
  new URL('../../src/app/(customer)/payment-methods/page.tsx', import.meta.url),
);
const rawSource = readFileSync(PAGE_PATH, 'utf8');

// Strip comments so assertions pin the shipped UI text and state, not the
// explanatory doc comments above the component (which legitimately name the
// things the page must NOT do).
const pageSource = rawSource.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1');

// JSX text is wrapped across lines by Prettier, so prose assertions run
// against a whitespace-collapsed copy.
const pageText = pageSource.replace(/\s+/g, ' ');

describe('payment-methods page — no raw card data (TODO-CHECKLIST.md §15.8)', () => {
  it('contains no raw card-number state or input', () => {
    expect(pageSource).not.toMatch(/cardNumber/i);
    expect(pageSource).not.toMatch(/card-number/);
    expect(pageSource).not.toMatch(/setCardNumber/);
  });

  it('contains no CVC/CVV state or input', () => {
    expect(pageSource).not.toMatch(/cardCvc/i);
    expect(pageSource).not.toMatch(/card-cvc/);
    expect(pageSource).not.toMatch(/setCardCvc/);
    expect(pageSource).not.toMatch(/\bcvv\b/i);
    expect(pageSource).not.toMatch(/\bcvc\b/i);
  });

  it('contains no card-expiry state or input', () => {
    expect(pageSource).not.toMatch(/cardExpiry/i);
    expect(pageSource).not.toMatch(/card-expiry/);
    expect(pageSource).not.toMatch(/setCardExpiry/);
  });

  it('contains no "add card" affordance that collects card fields', () => {
    expect(pageSource).not.toMatch(/showAddCard/i);
    expect(pageSource).not.toMatch(/Add New Card/i);
    expect(pageSource).not.toMatch(/Save Card/i);
    expect(pageSource).not.toMatch(/Add (Your First )?Card/i);
  });

  it('makes no false tokenization / last-4-digits claim', () => {
    expect(pageSource).not.toMatch(/tokeniz/i);
    expect(pageSource).not.toMatch(/we only store the last 4/i);
  });

  it('states plainly that card details are entered on Paystack and never stored by CIT', () => {
    expect(pageText).toMatch(/Paystack/i);
    expect(pageText).toMatch(/CIT never stores card details/i);
    expect(pageText).toMatch(/never see or keep your full card number/i);
  });
});
