'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Plus, MoreHorizontal } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  useTaxRules,
  useCreateTaxRule,
  useUpdateTaxRule,
  useDeleteTaxRule,
  type TaxRule,
} from '@/hooks/useTaxRules';
import { taxRuleCreateSchema, type TaxRuleFormInput } from '@/types/tax';

const AddTaxRuleDialog = ({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const createTaxRule = useCreateTaxRule();

  const form = useForm<TaxRuleFormInput>({
    resolver: zodResolver(taxRuleCreateSchema),
    defaultValues: {
      name: '',
      ratePct: 12.5,
      active: false,
    },
  });

  const onSubmit = form.handleSubmit(async (values: TaxRuleFormInput) => {
    try {
      await createTaxRule.mutateAsync(values);
      toast.success(`Tax rule "${values.name}" created successfully`);
      form.reset();
      onOpenChange(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to create tax rule');
    }
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Add New Tax / Levy</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={onSubmit} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Tax Name</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="e.g. Tourism Levy, COVID-19 Health Recovery Levy"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="ratePct"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Rate Percentage (%)</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      step="0.1"
                      min="0"
                      max="100"
                      value={field.value ?? ''}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                      name={field.name}
                      ref={field.ref}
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
              <Button type="submit" disabled={createTaxRule.isPending}>
                {createTaxRule.isPending ? 'Creating...' : 'Create Tax Rule'}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

const EditTaxRuleDialog = ({
  rule,
  open,
  onOpenChange,
}: {
  rule: TaxRule | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const updateTaxRule = useUpdateTaxRule();
  const form = useForm<TaxRuleFormInput>({
    resolver: zodResolver(taxRuleCreateSchema),
    defaultValues: rule
      ? {
          name: rule.name,
          ratePct: Number(rule.ratePct),
          active: rule.active,
        }
      : {
          name: '',
          ratePct: 12.5,
          active: false,
        },
  });

  const onSubmit = async (values: TaxRuleFormInput) => {
    if (!rule) return;
    try {
      await updateTaxRule.mutateAsync({
        id: rule.id,
        ratePct: values.ratePct,
        active: values.active,
      });
      toast.success('Tax rule updated successfully');
      onOpenChange(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to update tax rule');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Edit Tax / Levy</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Tax Name</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="ratePct"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Rate Percentage (%)</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      step="0.1"
                      min="0"
                      max="100"
                      value={field.value ?? ''}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                      name={field.name}
                      ref={field.ref}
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

export const TaxRulesPanel = () => {
  const { data, isLoading } = useTaxRules();
  const updateTaxRule = useUpdateTaxRule();
  const deleteTaxRule = useDeleteTaxRule();
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editRule, setEditRule] = useState<TaxRule | null>(null);

  const mutate = (input: { id: string; ratePct?: number; active?: boolean }) =>
    updateTaxRule.mutate(input, {
      onError: (error) =>
        toast.error(error instanceof Error ? error.message : 'Could not update tax rule'),
      onSuccess: () => toast.success('Tax rule updated and recorded against your account'),
    });

  const commitRate = (rule: TaxRule, raw: string) => {
    const ratePct = Number(raw);
    if (Number.isNaN(ratePct) || ratePct < 0 || ratePct > 100) {
      toast.error('Enter a valid rate between 0 and 100');
      return;
    }
    if (ratePct === Number(rule.ratePct)) return;
    mutate({ id: rule.id, ratePct });
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-end">
        <Button onClick={() => setIsAddOpen(true)}>
          <Plus className="mr-2 h-4 w-4" /> Add tax / levy
        </Button>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Tax / Levy name</TableHead>
            <TableHead>Rate (%)</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Last declared by</TableHead>
            <TableHead className="text-right">Actions</TableHead>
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
                  className="w-28 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  defaultValue={rule.ratePct}
                  onBlur={(event) => commitRate(rule, event.target.value)}
                />
              </TableCell>
              <TableCell>
                <Badge variant={rule.active ? 'success' : 'secondary'}>
                  {rule.active ? 'Active' : 'Inactive'}
                </Badge>
              </TableCell>
              <TableCell className="text-sm text-muted-foreground">
                {rule.declaredBy ? (
                  <>
                    <span className="font-medium text-foreground">{rule.declaredBy.fullName}</span>
                    {rule.declaredAt ? ` on ${new Date(rule.declaredAt).toLocaleDateString()}` : ''}
                  </>
                ) : (
                  'System default'
                )}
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
                      Edit tax rule
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => mutate({ id: rule.id, active: !rule.active })}>
                      {rule.active ? 'Deactivate tax rule' : 'Activate tax rule'}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      className="text-red-600 focus:text-red-600"
                      onClick={() => {
                        if (confirm(`Are you sure you want to delete tax rule "${rule.name}"?`)) {
                          deleteTaxRule.mutate(rule.id, {
                            onSuccess: () => toast.success('Tax rule deleted successfully'),
                            onError: (err) =>
                              toast.error(
                                err instanceof Error ? err.message : 'Failed to delete tax rule',
                              ),
                          });
                        }
                      }}
                    >
                      Delete tax rule
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      <AddTaxRuleDialog open={isAddOpen} onOpenChange={setIsAddOpen} />
      <EditTaxRuleDialog
        rule={editRule}
        open={Boolean(editRule)}
        onOpenChange={(open) => {
          if (!open) setEditRule(null);
        }}
      />
    </div>
  );
};
