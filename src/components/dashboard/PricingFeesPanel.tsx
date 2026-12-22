'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { MoreHorizontal } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useFeeRules, useUpdateFeeRule, type FeeRule } from '@/hooks/useFeeRules';
import { FEE_UNIT_LABELS, feeRuleUpdateSchema, type FeeRuleUpdateInput } from '@/types/fee';
import { numericFieldValue } from '@/lib/utils';

const EditFeeRuleDialog = ({
  rule,
  open,
  onOpenChange,
}: {
  rule: FeeRule | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const updateFeeRule = useUpdateFeeRule();
  const form = useForm<FeeRuleUpdateInput>({
    resolver: zodResolver(feeRuleUpdateSchema),
    defaultValues: rule
      ? {
          amountGhs: Number(rule.amountGhs),
          active: rule.active,
        }
      : {
          amountGhs: 0,
          active: true,
        },
  });

  const onSubmit = form.handleSubmit(async (values: FeeRuleUpdateInput) => {
    if (!rule) return;
    try {
      await updateFeeRule.mutateAsync({
        id: rule.id,
        amountGhs: values.amountGhs,
        active: values.active,
      });
      toast.success('Fee updated successfully');
      onOpenChange(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to update fee');
    }
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Edit Fee / Threshold</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <span className="text-muted-foreground text-xs">Fee Name</span>
              <p className="font-medium text-base">{rule?.label}</p>
            </div>
            <FormField
              control={form.control}
              name="amountGhs"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Amount ({rule ? (FEE_UNIT_LABELS[rule.unit] ?? rule.unit) : ''})
                  </FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      className="[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                      {...field}
                      value={numericFieldValue(field.value)}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit">Save changes</Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

/**
 * Extra-fee configuration — PRD §6.4. Two of these rows aren't fees at all
 * but the thresholds that gate them (the included mileage allowance and
 * the late-return grace window); they live here rather than in code so the
 * business can tune "how late is late" without a deploy, and they're
 * labelled by unit so nobody reads "1" as one cedi.
 *
 * Deactivating a return-time fee is not the same as setting it to zero:
 * lib/pricing/config.ts treats a missing or inactive rule as a
 * misconfiguration and refuses to assess charges, rather than silently
 * charging nothing. The warning below says so, because from this screen
 * the two look identical.
 */
export const PricingFeesPanel = () => {
  const { data, isLoading } = useFeeRules();
  const updateFeeRule = useUpdateFeeRule();
  const [editRule, setEditRule] = useState<FeeRule | null>(null);

  const mutate = (input: { id: string; amountGhs?: number; active?: boolean }) =>
    updateFeeRule.mutate(input, {
      onError: (error) =>
        toast.error(error instanceof Error ? error.message : 'Could not update the fee'),
      onSuccess: () => toast.success('Fee updated and recorded against your account'),
    });

  const commitAmount = (rule: FeeRule, raw: string) => {
    const amountGhs = Number(raw);
    if (Number.isNaN(amountGhs) || amountGhs < 0) {
      toast.error('Enter a non-negative amount');
      return;
    }
    if (amountGhs === Number(rule.amountGhs)) return;
    mutate({ id: rule.id, amountGhs });
  };

  const inactiveCount = data?.feeRules.filter((rule) => !rule.active).length ?? 0;

  return (
    <div className="flex flex-col gap-4">
      {inactiveCount > 0 && (
        <div className="rounded-md border border-warning/40 bg-warning/10 p-3 text-sm">
          <p className="font-medium">{inactiveCount} setting(s) are inactive.</p>
          <p className="text-muted-foreground">
            Return charges can&rsquo;t be assessed while a required fee is inactive — the system
            refuses rather than quietly charging GHS 0. To charge nothing for something, set its
            amount to 0 and leave it active.
          </p>
        </div>
      )}

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Fee / threshold</TableHead>
            <TableHead>Amount</TableHead>
            <TableHead>Unit</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Last changed by</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading && (
            <TableRow>
              <TableCell colSpan={6} className="text-center text-muted-foreground">
                Loading…
              </TableCell>
            </TableRow>
          )}
          {data?.feeRules.map((rule) => (
            <TableRow key={rule.id}>
              <TableCell className="font-medium">{rule.label}</TableCell>
              <TableCell>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  className="w-28 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  defaultValue={rule.amountGhs}
                  onBlur={(event) => commitAmount(rule, event.target.value)}
                />
              </TableCell>
              <TableCell className="text-sm text-muted-foreground">
                {FEE_UNIT_LABELS[rule.unit] ?? rule.unit}
              </TableCell>
              <TableCell>
                <Badge variant={rule.active ? 'success' : 'outline'}>
                  {rule.active ? 'Active' : 'Inactive'}
                </Badge>
              </TableCell>
              <TableCell className="text-sm text-muted-foreground">
                {rule.updatedBy?.fullName ?? '—'}
              </TableCell>
              <TableCell className="text-right">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-8 w-8 p-0">
                      <span className="sr-only">Open menu</span>
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => setEditRule(rule)}>
                      Edit amount
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => mutate({ id: rule.id, active: !rule.active })}>
                      {rule.active ? 'Deactivate fee' : 'Activate fee'}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      <EditFeeRuleDialog
        rule={editRule}
        open={Boolean(editRule)}
        onOpenChange={(open) => {
          if (!open) setEditRule(null);
        }}
      />
    </div>
  );
};
