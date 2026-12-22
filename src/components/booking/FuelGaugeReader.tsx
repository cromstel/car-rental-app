'use client';

import React from 'react';
import { FuelLevelTier, FUEL_TIER_FRACTIONS, FUEL_TIER_LABELS } from '@/lib/booking/fuel';

interface FuelGaugeReaderProps {
  value: FuelLevelTier;
  onChange: (tier: FuelLevelTier) => void;
  tankCapacity?: number | null;
  currentLitres?: string;
  onLitresChange?: (litres: string) => void;
}

export const FuelGaugeReader: React.FC<FuelGaugeReaderProps> = ({
  value,
  onChange,
  tankCapacity,
  currentLitres,
  onLitresChange,
}) => {
  const fraction = FUEL_TIER_FRACTIONS[value] ?? 1;
  const percentage = Math.round(fraction * 100);

  // Compute calculated litres based on percentage and capacity
  const calculatedLitres = tankCapacity ? (tankCapacity * fraction).toFixed(1) : null;

  return (
    <div className="space-y-3 rounded-xl border border-border/60 bg-muted/20 p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="h-7 w-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center font-bold text-xs">
            ⛽
          </div>
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-foreground">
              Visual Fuel Gauge Reader
            </h4>
            <p className="text-[11px] text-muted-foreground">
              {tankCapacity ? `Tank Capacity: ${tankCapacity} Litres` : 'Select tank level'}
            </p>
          </div>
        </div>
        <div className="text-right">
          <span className="text-sm font-bold text-foreground">{percentage}% Full</span>
          {calculatedLitres && (
            <p className="text-[11px] text-muted-foreground">~{calculatedLitres} Litres</p>
          )}
        </div>
      </div>

      {/* Visual Car Fuel Gauge Meter */}
      <div className="relative pt-2 pb-1">
        <div className="flex justify-between text-[10px] font-semibold text-muted-foreground mb-1 px-1">
          <span>E</span>
          <span>1/4</span>
          <span>1/2</span>
          <span>3/4</span>
          <span>F</span>
        </div>
        <div className="h-5 w-full bg-muted rounded-full overflow-hidden p-0.5 border border-border/80 shadow-inner flex">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              percentage > 50
                ? 'bg-emerald-500'
                : percentage > 25
                  ? 'bg-amber-500'
                  : percentage > 0
                    ? 'bg-orange-500'
                    : 'bg-rose-500'
            }`}
            style={{ width: `${percentage}%` }}
          />
        </div>
      </div>

      {/* Quick Select Buttons */}
      <div className="grid grid-cols-5 gap-1.5 pt-1">
        {(['EMPTY', '1/4', '1/2', '3/4', 'FULL'] as FuelLevelTier[]).map((tier) => {
          const isSelected = value === tier;
          return (
            <button
              key={tier}
              type="button"
              onClick={() => {
                onChange(tier);
                if (onLitresChange && tankCapacity) {
                  onLitresChange((tankCapacity * FUEL_TIER_FRACTIONS[tier]).toFixed(1));
                }
              }}
              className={`py-1.5 px-1 rounded-lg text-xs font-semibold transition-all border ${
                isSelected
                  ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                  : 'bg-card text-muted-foreground hover:bg-muted hover:text-foreground border-border/60'
              }`}
            >
              {tier === 'EMPTY' ? 'Empty' : tier}
            </button>
          );
        })}
      </div>
    </div>
  );
};
