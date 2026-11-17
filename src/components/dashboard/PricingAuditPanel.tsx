'use client';

import { useState } from 'react';

import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { PriceHistoryPanel } from '@/components/dashboard/PriceHistoryPanel';
import { usePricingAudit } from '@/hooks/usePricingAudit';

const ENTITIES = [
  { value: 'all', label: 'All entities' },
  { value: 'TAX_RULE', label: 'Tax Rules' },
  { value: 'FEE_RULE', label: 'Fee Rules' },
  { value: 'VEHICLE_TYPE', label: 'Vehicle Types' },
  { value: 'VEHICLE', label: 'Vehicles' },
  { value: 'DISCOUNT_TIER', label: 'Discount Tiers' },
];

/**
 * Pricing audit panel — wraps the price history table with entity filtering
 * and pagination. Restricted to Finance/Billing Admin and Administrator
 * via the parent page's requireRole gate.
 */
export const PricingAuditPanel = () => {
  const [entity, setEntity] = useState<string>('all');
  const [page, setPage] = useState(1);
  const pageSize = 50;

  const { data, isLoading, error, refetch } = usePricingAudit(
    entity === 'all' ? undefined : entity,
  );

  const entries = data?.entries ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / pageSize);

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">Filter by:</span>
          <Select
            value={entity}
            onValueChange={(value) => {
              setEntity(value);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ENTITIES.map((e) => (
                <SelectItem key={e.value} value={e.value}>
                  {e.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="ml-auto flex items-center gap-2">
          <span className="text-sm text-muted-foreground">
            {total} {total === 1 ? 'entry' : 'entries'}
          </span>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            Refresh
          </Button>
        </div>
      </div>

      {/* Summary card */}
      {entries.length > 0 && (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="rounded-lg border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground">Total entries</p>
            <p className="font-display text-2xl font-semibold">{total}</p>
          </div>
          <div className="rounded-lg border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground">This page</p>
            <p className="font-display text-2xl font-semibold">{entries.length}</p>
          </div>
          <div className="rounded-lg border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground">Entities tracked</p>
            <p className="font-display text-2xl font-semibold">
              {new Set(entries.map((e) => e.entity)).size}
            </p>
          </div>
          <div className="rounded-lg border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground">Latest change</p>
            <p className="font-display text-2xl font-semibold">
              {entries.length > 0
                ? new Date(entries[0].changedAt).toLocaleDateString('en-GB')
                : '—'}
            </p>
          </div>
        </div>
      )}

      {/* Error state */}
      {error && (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 p-4 text-sm">
          <p className="text-destructive">
            {error instanceof Error ? error.message : 'Could not load audit trail'}
          </p>
          <Button variant="outline" size="sm" className="mt-2" onClick={() => refetch()}>
            Try again
          </Button>
        </div>
      )}

      {/* Table */}
      <PriceHistoryPanel entity={entity === 'all' ? undefined : entity} />

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
          >
            Previous
          </Button>
          <span className="text-sm text-muted-foreground">
            Page {page} of {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => setPage(page + 1)}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
};
