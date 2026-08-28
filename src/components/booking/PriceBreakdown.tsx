'use client';

import type { RentalQuote } from '@/lib/pricing';

const ghs = (value: number) =>
  `GHS ${value.toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const REASON_LABEL: Record<string, string> = {
  standard: '',
  weekend: 'weekend rate',
  holiday: 'public holiday',
};

/**
 * "Price breakdown preview before confirmation" — PRD §6.5.
 *
 * Shows every line the customer is actually charged, including WHY a given
 * day costs more than the base rate. A total with no explanation is how
 * rental pricing earns its reputation; the per-day list is the point of
 * this component, not decoration.
 *
 * The numbers come straight from `quoteRental` (lib/pricing) — this
 * component does no arithmetic of its own, so what is displayed cannot
 * drift from what is charged.
 */
export const PriceBreakdown = ({ quote }: { quote: RentalQuote }) => {
  const upliftDays = quote.dayLines.filter((line) => line.reason !== 'standard');

  return (
    <div className="flex flex-col gap-3 text-sm">
      <div className="flex items-baseline justify-between">
        <span className="text-muted-foreground">
          {quote.days} {quote.days === 1 ? 'day' : 'days'}
        </span>
        <span className="font-medium">{ghs(quote.subtotalGhs)}</span>
      </div>

      {upliftDays.length > 0 && (
        <ul className="flex flex-col gap-1 rounded-md bg-muted/40 p-2 text-xs text-muted-foreground">
          {upliftDays.map((line) => (
            <li key={line.date} className="flex justify-between gap-4">
              <span>
                {new Date(`${line.date}T00:00:00Z`).toLocaleDateString('en-GB', {
                  weekday: 'short',
                  day: 'numeric',
                  month: 'short',
                  timeZone: 'UTC',
                })}{' '}
                · {REASON_LABEL[line.reason]} (×{line.multiplier})
              </span>
              <span>{ghs(line.rateGhs)}</span>
            </li>
          ))}
        </ul>
      )}

      {quote.appliedDiscountPct > 0 && (
        <div className="flex items-baseline justify-between text-success">
          <span>Multi-day discount ({quote.appliedDiscountPct}%)</span>
          <span className="font-medium">−{ghs(quote.discountGhs)}</span>
        </div>
      )}

      {quote.oneWayFeeGhs > 0 && (
        <div className="flex items-baseline justify-between">
          <span className="text-muted-foreground">One-way branch transfer</span>
          <span>{ghs(quote.oneWayFeeGhs)}</span>
        </div>
      )}

      {quote.taxLines.length > 0 ? (
        quote.taxLines.map((line) => (
          <div key={line.name} className="flex items-baseline justify-between">
            <span className="text-muted-foreground">
              {line.name} ({line.ratePct}%)
            </span>
            <span>{ghs(line.amountGhs)}</span>
          </div>
        ))
      ) : (
        // PRD §6.4a — CIT is below the GHS 750,000 VAT threshold, so no tax
        // lines appear. Saying so beats a silently absent line item.
        <p className="text-xs text-muted-foreground">No VAT or levies apply to this rental.</p>
      )}

      <div className="flex items-baseline justify-between border-t border-border pt-2 text-base">
        <span className="font-medium">Rental total</span>
        <span className="font-display font-semibold">{ghs(quote.totalGhs)}</span>
      </div>

      <div className="flex items-baseline justify-between">
        <span className="text-muted-foreground">Refundable security deposit</span>
        <span>{ghs(quote.depositGhs)}</span>
      </div>

      <div className="flex items-baseline justify-between rounded-md bg-muted/40 p-2">
        <span className="font-medium">Due at booking</span>
        <span className="font-display text-lg font-semibold">
          {ghs(quote.totalDueAtBookingGhs)}
        </span>
      </div>
      <p className="text-xs text-muted-foreground">
        The deposit is held against damage and returned after the vehicle is inspected on return.
      </p>
    </div>
  );
};
