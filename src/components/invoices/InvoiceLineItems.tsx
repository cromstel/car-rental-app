'use client';

import { ghs } from '@/lib/format';

/**
 * An invoice's itemised breakdown — TODO-CHECKLIST.md §4's "Invoice/receipt
 * line-item breakdown".
 *
 * Shown to the customer and to Finance/Billing Admin from the SAME
 * component, because a breakdown that renders differently in the two places
 * is a breakdown one of them cannot trust. The numbers arrive as they are
 * stored (Prisma Decimal strings) and this component does no arithmetic
 * beyond summing the chargeable lines for the displayed total — the lines
 * were built once, at issue time, to sum exactly to the invoice total.
 *
 * The refundable security deposit is shown but excluded from the total
 * (it is held, not owed) — a line the customer can see but that does not
 * move the number they owe.
 */

export type InvoiceLineItemView = {
  id: string;
  description: string;
  lineType: string;
  quantity: string;
  unitAmountGhs: string;
  amountGhs: string;
  countsTowardsTotal: boolean;
  position: number;
};

/** Lines that are shown but not charged towards the total. */
const NON_CHARGING_LINE_TYPES = new Set(['DEPOSIT']);

export const InvoiceLineItems = ({
  lineItems,
  amountGhs,
}: {
  lineItems: InvoiceLineItemView[] | undefined;
  amountGhs: string;
}) => {
  if (!lineItems || lineItems.length === 0) {
    // Every invoice the API serves has at least the aggregate line for
    // invoices issued before line-item storage existed, so this is a
    // loading/edge state rather than a normal one.
    return null;
  }

  const chargeable = lineItems.filter(
    (line) => line.countsTowardsTotal && !NON_CHARGING_LINE_TYPES.has(line.lineType),
  );
  const informational = lineItems.filter(
    (line) => !line.countsTowardsTotal || NON_CHARGING_LINE_TYPES.has(line.lineType),
  );

  return (
    <div className="rounded-lg border border-border bg-muted/30 p-3">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        Invoice breakdown
      </p>
      <ul className="mt-2 flex flex-col gap-1.5 text-sm">
        {chargeable.map((line) => (
          <li key={line.id} className="flex items-baseline justify-between gap-4">
            <span className="text-muted-foreground">{line.description}</span>
            <span
              className={`font-medium ${
                Number(line.amountGhs) < 0 ? 'text-success' : 'text-foreground'
              }`}
            >
              {Number(line.amountGhs) < 0
                ? `−${ghs(Math.abs(Number(line.amountGhs)))}`
                : ghs(line.amountGhs)}
            </span>
          </li>
        ))}
      </ul>

      {informational.length > 0 && (
        <>
          <p className="mt-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Held (not charged)
          </p>
          <ul className="mt-1.5 flex flex-col gap-1.5 text-sm">
            {informational.map((line) => (
              <li key={line.id} className="flex items-baseline justify-between gap-4">
                <span className="text-muted-foreground">{line.description}</span>
                <span className="font-medium">{ghs(line.amountGhs)}</span>
              </li>
            ))}
          </ul>
        </>
      )}

      <div className="mt-3 flex items-baseline justify-between border-t border-border pt-2">
        <span className="font-medium">Invoice total</span>
        <span className="font-display font-semibold">{ghs(amountGhs)}</span>
      </div>
    </div>
  );
};
