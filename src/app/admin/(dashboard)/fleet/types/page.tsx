'use client';

import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';
import { MoreHorizontal } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { VehicleTypeForm } from '@/components/forms/VehicleTypeForm';
import { Button } from '@/components/ui/button';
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
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  useUpdateVehicleType,
  useDeleteVehicleType,
  useVehicleTypes,
} from '@/hooks/useVehicleTypes';
import {
  vehicleTypeSchema,
  type VehicleTypeFormInput,
  type VehicleTypeInput,
} from '@/types/vehicle';
import { numericFieldValue } from '@/lib/utils';

type VehicleTypeRecord = {
  id: string;
  name: string;
  baseDailyRateGhs: number;
  depositGhs: number;
  weekendMultiplier: number;
  holidayMultiplier: number;
  discountTiers: { id: string; minDays: number; discountPct: string }[];
};

const EditVehicleTypeDialog = ({
  vehicleType,
  open,
  onOpenChange,
}: {
  vehicleType: VehicleTypeRecord | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const updateVehicleType = useUpdateVehicleType();
  const form = useForm<VehicleTypeFormInput, unknown, VehicleTypeInput>({
    resolver: zodResolver(vehicleTypeSchema),
    values: vehicleType
      ? {
          name: vehicleType.name,
          baseDailyRateGhs: vehicleType.baseDailyRateGhs,
          depositGhs: vehicleType.depositGhs,
          weekendMultiplier: vehicleType.weekendMultiplier,
          holidayMultiplier: vehicleType.holidayMultiplier,
        }
      : {
          name: '',
          baseDailyRateGhs: 0,
          depositGhs: 0,
          weekendMultiplier: 1,
          holidayMultiplier: 1,
        },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    if (!vehicleType) return;
    try {
      await updateVehicleType.mutateAsync({
        id: vehicleType.id,
        ...values,
      });
      toast.success(`Vehicle type "${values.name}" updated successfully`);
      onOpenChange(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to update vehicle type');
    }
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit Vehicle Type</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={onSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem className="sm:col-span-2">
                  <FormLabel>Type name</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="baseDailyRateGhs"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Base daily rate (GHS)</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      className="[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                      {...field}
                      value={numericFieldValue(field.value)}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="depositGhs"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Security deposit (GHS)</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      className="[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                      {...field}
                      value={numericFieldValue(field.value)}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="weekendMultiplier"
              render={({ field }) => (
                <FormItem className="space-y-2">
                  <FormLabel>Weekend multiplier</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      min="0"
                      step="0.05"
                      className="[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                      {...field}
                      value={numericFieldValue(field.value)}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="holidayMultiplier"
              render={({ field }) => (
                <FormItem className="space-y-2">
                  <FormLabel>Holiday multiplier</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      min="0"
                      step="0.05"
                      className="[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                      {...field}
                      value={numericFieldValue(field.value)}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="flex justify-end gap-2 sm:col-span-2 pt-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={updateVehicleType.isPending}>
                {updateVehicleType.isPending ? 'Saving...' : 'Save changes'}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

/**
 * Vehicle Type configuration — PRD §6.3 ("VehicleType config: Salon, SUV,
 * extensible to future types") and §6.4 (base daily rate, deposit,
 * weekend/holiday multipliers live on the same record — see the API
 * route's comment for why there's no separate "pricing" table here).
 * Discount tiers (§4, 7+ day discounts) live on their own model and are
 * edited on the Pricing screen — the count below is a read-only pointer
 * to where they are managed.
 */
const VehicleTypesPage = () => {
  const { data, isLoading } = useVehicleTypes();
  const updateVehicleType = useUpdateVehicleType();
  const deleteVehicleType = useDeleteVehicleType();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editType, setEditType] = useState<VehicleTypeRecord | null>(null);

  const commitField = (id: string, field: string, rawValue: string) => {
    const value = Number(rawValue);
    if (Number.isNaN(value)) return;
    updateVehicleType.mutate(
      { id, [field]: value },
      { onError: (error) => toast.error(error instanceof Error ? error.message : 'Update failed') },
    );
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-xl font-semibold">Vehicle Types Management</h1>
          <p className="text-sm text-muted-foreground">
            Rates, deposits, and multipliers apply per type (PRD §6.3, §6.4).
          </p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button>Add vehicle type</Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Add vehicle type</DialogTitle>
            </DialogHeader>
            <VehicleTypeForm onSuccess={() => setDialogOpen(false)} />
          </DialogContent>
        </Dialog>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Base daily rate (GHS)</TableHead>
            <TableHead>Deposit (GHS)</TableHead>
            <TableHead>Weekend ×</TableHead>
            <TableHead>Holiday ×</TableHead>
            <TableHead>Discount tiers</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading && (
            <TableRow>
              <TableCell colSpan={7} className="text-center text-muted-foreground">
                Loading…
              </TableCell>
            </TableRow>
          )}
          {data?.vehicleTypes.map((vehicleType) => {
            const key = vehicleType.id;
            const field = (name: string, current: string | number) => (
              <Input
                type="number"
                min="0"
                step="0.01"
                className="w-28 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                defaultValue={String(current)}
                onBlur={(event) => commitField(key, name, event.target.value)}
              />
            );
            return (
              <TableRow key={key}>
                <TableCell className="font-medium">{vehicleType.name}</TableCell>
                <TableCell>{field('baseDailyRateGhs', vehicleType.baseDailyRateGhs)}</TableCell>
                <TableCell>{field('depositGhs', vehicleType.depositGhs)}</TableCell>
                <TableCell>{field('weekendMultiplier', vehicleType.weekendMultiplier)}</TableCell>
                <TableCell>{field('holidayMultiplier', vehicleType.holidayMultiplier)}</TableCell>
                <TableCell className="text-muted-foreground">
                  {vehicleType.discountTiers.length ? (
                    <Link href="/admin/pricing" className="underline underline-offset-4">
                      {vehicleType.discountTiers.length}
                    </Link>
                  ) : (
                    '—'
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
                      <DropdownMenuItem onClick={() => setEditType(vehicleType)}>
                        Edit vehicle type
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        className="text-red-600 focus:text-red-600"
                        onClick={() => {
                          if (
                            confirm(
                              `Are you sure you want to delete vehicle type "${vehicleType.name}"?`,
                            )
                          ) {
                            deleteVehicleType.mutate(vehicleType.id, {
                              onSuccess: () => toast.success('Vehicle type deleted successfully'),
                              onError: (err) =>
                                toast.error(
                                  err instanceof Error
                                    ? err.message
                                    : 'Failed to delete vehicle type',
                                ),
                            });
                          }
                        }}
                      >
                        Delete vehicle type
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>

      <EditVehicleTypeDialog
        vehicleType={editType}
        open={Boolean(editType)}
        onOpenChange={(open) => {
          if (!open) setEditType(null);
        }}
      />
    </div>
  );
};

export default VehicleTypesPage;
