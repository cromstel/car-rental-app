'use client';

import { motion } from 'motion/react';
import { useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PriceBreakdown } from '@/components/booking/PriceBreakdown';
import type { AvailabilityResult } from '@/hooks/useAvailability';

const ghs = (value: number) =>
  `GHS ${value.toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/**
 * One search result — PRD §6.5. The price breakdown is collapsed by
 * default so a results list stays scannable, and expands in place rather
 * than navigating away, because comparing two vehicles' totals is the
 * whole job of this screen.
 *
 * Motion is deliberately restrained: a staggered entrance and a small lift
 * on hover. BRANDING.md §7 asks for "a page-load reveal or scroll-
 * triggered moment" and explicitly warns against scattering hover/tilt
 * effects on every element, which "reads as templated rather than
 * intentional" — so no tilt, no glitch, on a screen where people are
 * committing money.
 */
export const VehicleResultCard = ({
  result,
  index,
  onSelect,
  isSelected,
  isBooking,
}: {
  result: AvailabilityResult;
  index: number;
  onSelect: () => void;
  isSelected: boolean;
  isBooking: boolean;
}) => {
  const [showBreakdown, setShowBreakdown] = useState(false);
  const { vehicle, quote } = result;
  const perDay = quote.days > 0 ? quote.subtotalGhs / quote.days : 0;

  return (
    <motion.article
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: Math.min(index * 0.05, 0.3), ease: [0.16, 1, 0.3, 1] }}
      whileHover={{ y: -2 }}
      className={`flex flex-col gap-4 rounded-xl border bg-card p-5 shadow-sm transition-colors ${
        isSelected ? 'border-primary' : 'border-border hover:border-muted-foreground/40'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-lg font-semibold">
            {vehicle.year} {vehicle.make} {vehicle.model}
          </h3>
          <p className="text-sm text-muted-foreground">
            {vehicle.branch.name}
            {vehicle.seatingCapacity ? ` · ${vehicle.seatingCapacity} seats` : ''}
            {vehicle.transmission ? ` · ${vehicle.transmission.toLowerCase()}` : ''}
            {vehicle.fuelType ? ` · ${vehicle.fuelType.toLowerCase()}` : ''}
          </p>
        </div>
        <Badge variant="secondary">{vehicle.vehicleType.name}</Badge>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-display text-2xl font-semibold">{ghs(quote.totalDueAtBookingGhs)}</p>
          <p className="text-xs text-muted-foreground">
            due at booking · {ghs(perDay)}/day average over {quote.days}{' '}
            {quote.days === 1 ? 'day' : 'days'}
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setShowBreakdown((open) => !open)}
            aria-expanded={showBreakdown}
          >
            {showBreakdown ? 'Hide breakdown' : 'See breakdown'}
          </Button>
          <Button type="button" onClick={onSelect} disabled={isBooking}>
            {isBooking && isSelected ? 'Booking…' : 'Book this vehicle'}
          </Button>
        </div>
      </div>

      {showBreakdown && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="overflow-hidden border-t border-border pt-4"
        >
          <PriceBreakdown quote={quote} />
        </motion.div>
      )}
    </motion.article>
  );
};
