'use client';

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { usePricingAudit } from '@/hooks/usePricingAudit';

const ENTITY_LABELS: Record<string, string> = {
  TAX_RULE: 'Tax',
  FEE_RULE: 'Fee',
  VEHICLE_TYPE: 'Vehicle type',
  VEHICLE: 'Vehicle',
  DISCOUNT_TIER: 'Discount tier',
};

const FIELD_LABELS: Record<string, string> = {
  active: 'Status',
  ratePct: 'Rate (%)',
  amountGhs: 'Amount (GHS)',
  baseDailyRateGhs: 'Base daily rate',
  depositGhs: 'Deposit',
  weekendMultiplier: 'Weekend multiplier',
  holidayMultiplier: 'Holiday multiplier',
  minDays: 'Minimum days',
  discountPct: 'Discount (%)',
  vehicleTypeId: 'Vehicle type',
};

const displayValue = (field: string, value: string) => {
  if (field !== 'active') return value || '—';
  return value === 'true' ? 'Active' : 'Inactive';
};

/** Price history — PRD §6.4's "Full price history/audit trail". Read-only
 * by construction: there is no write path to this data from the UI or the
 * API, only from lib/pricing/audit.ts inside a change's own transaction. */
export const PriceHistoryPanel = ({ entity }: { entity?: string }) => {
  const { data, isLoading } = usePricingAudit(entity);

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>When</TableHead>
          <TableHead>What</TableHead>
          <TableHead>Field</TableHead>
          <TableHead>Change</TableHead>
          <TableHead>By</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {isLoading && (
          <TableRow>
            <TableCell colSpan={5} className="text-center text-muted-foreground">
              Loading…
            </TableCell>
          </TableRow>
        )}
        {!isLoading && data?.entries.length === 0 && (
          <TableRow>
            <TableCell colSpan={5} className="text-center text-muted-foreground">
              No pricing changes recorded yet.
            </TableCell>
          </TableRow>
        )}
        {data?.entries.map((entry) => (
          <TableRow key={entry.id}>
            <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
              {new Date(entry.changedAt).toLocaleString()}
            </TableCell>
            <TableCell>
              <span className="text-muted-foreground">
                {ENTITY_LABELS[entry.entity] ?? entry.entity}
              </span>{' '}
              <span className="font-medium">{entry.entityLabel}</span>
            </TableCell>
            <TableCell>{FIELD_LABELS[entry.field] ?? entry.field}</TableCell>
            <TableCell className="text-sm">
              <span className="text-muted-foreground line-through">
                {displayValue(entry.field, entry.oldValue)}
              </span>{' '}
              → <span className="font-medium">{displayValue(entry.field, entry.newValue)}</span>
            </TableCell>
            <TableCell className="text-sm">{entry.changedBy.fullName}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
};
