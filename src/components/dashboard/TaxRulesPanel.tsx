'use client';

import { useState } from 'react';
import { toast } from 'sonner';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useTaxRules, useUpdateTaxRule, type TaxRule } from '@/hooks/useTaxRules';

/**
 * Tax rule configuration — PRD §6.4a, IMPLEMENT.md §14, GUIDE.md §5.
 *
 * Activation is deliberately a two-step, confirmed action rather than a
 * one-click toggle. GUIDE.md §5 is explicit that a rule must only be
 * switched on once CIT has actually registered for VAT with the GRA —
 * turning it on in anticipation would mean charging a tax CIT isn't
 * legally set up to collect. A toggle that fires on a single stray click
 * doesn't match how consequential that is; deactivating is one click,
 * because stopping an incorrect charge should never be slowed down.
 */
export const TaxRulesPanel = () => {
  const { data, isLoading } = useTaxRules();
  const updateTaxRule = useUpdateTaxRule();
  const [pendingActivation, setPendingActivation] = useState<TaxRule | null>(null);

  const mutate = (input: { id: string; active?: boolean; ratePct?: number }) =>
    updateTaxRule.mutate(input, {
      onError: (error) =>
        toast.error(error instanceof Error ? error.message : 'Could not update the tax rule'),
      onSuccess: () => toast.success('Tax setting updated and recorded against your account'),
    });

  const commitRate = (rule: TaxRule, raw: string) => {
    const ratePct = Number(raw);
    if (Number.isNaN(ratePct) || ratePct < 0 || ratePct > 100) {
      toast.error('Enter a rate between 0 and 100');
      return;
    }
    if (ratePct === Number(rule.ratePct)) return;
    mutate({ id: rule.id, ratePct });
  };

  const activeCount = data?.taxRules.filter((rule) => rule.active).length ?? 0;

  return (
    <div className="flex flex-col gap-4">
      {!isLoading && activeCount === 0 && (
        <div className="rounded-md border border-border bg-muted/40 p-3 text-sm">
          <p className="font-medium">No tax is currently charged.</p>
          <p className="text-muted-foreground">
            All rules are inactive, which is correct while CIT&rsquo;s turnover is below the GHS
            750,000 VAT registration threshold — invoices show the base rental charge only, with no
            tax lines (PRD §6.4a).
          </p>
        </div>
      )}

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Tax / levy</TableHead>
            <TableHead>Rate (%)</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Last declared by</TableHead>
            <TableHead />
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
          {data?.taxRules.map((rule) => (
            <TableRow key={rule.id}>
              <TableCell className="font-medium">{rule.name}</TableCell>
              <TableCell>
                <Input
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  className="w-24"
                  defaultValue={rule.ratePct}
                  onBlur={(event) => commitRate(rule, event.target.value)}
                />
              </TableCell>
              <TableCell>
                <Badge variant={rule.active ? 'success' : 'outline'}>
                  {rule.active ? 'Active' : 'Inactive'}
                </Badge>
              </TableCell>
              <TableCell className="text-sm text-muted-foreground">
                {rule.declaredBy
                  ? `${rule.declaredBy.fullName}${
                      rule.declaredAt ? ` · ${new Date(rule.declaredAt).toLocaleDateString()}` : ''
                    }`
                  : '—'}
              </TableCell>
              <TableCell>
                {rule.active ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => mutate({ id: rule.id, active: false })}
                  >
                    Deactivate
                  </Button>
                ) : (
                  <Button variant="ghost" size="sm" onClick={() => setPendingActivation(rule)}>
                    Activate…
                  </Button>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      <Dialog
        open={pendingActivation !== null}
        onOpenChange={(open) => !open && setPendingActivation(null)}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Activate {pendingActivation?.name}?</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-4 text-sm">
            <p>
              Once active, <span className="font-medium">{pendingActivation?.name}</span> at{' '}
              <span className="font-medium">{pendingActivation?.ratePct}%</span> will be added to
              every new invoice as a separate line.
            </p>
            <p className="rounded-md border border-warning/40 bg-warning/10 p-3">
              Only activate this if CIT has <span className="font-medium">already registered</span>{' '}
              for VAT with the Ghana Revenue Authority. Activating in anticipation of registering
              would mean charging a tax CIT isn&rsquo;t yet set up to collect.
            </p>
            <p className="text-muted-foreground">
              This declaration is recorded against your account with a timestamp and is auditable.
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setPendingActivation(null)}>
                Cancel
              </Button>
              <Button
                disabled={updateTaxRule.isPending}
                onClick={() => {
                  if (!pendingActivation) return;
                  mutate({ id: pendingActivation.id, active: true });
                  setPendingActivation(null);
                }}
              >
                Yes, CIT is registered — activate
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};
