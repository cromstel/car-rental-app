'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { useCreateVehicleType } from '@/hooks/useVehicleTypes';
import { numericFieldValue } from '@/lib/utils';
import {
  vehicleTypeSchema,
  type VehicleTypeFormInput,
  type VehicleTypeInput,
} from '@/types/vehicle';

/**
 * Add Vehicle Type — PRD §6.3 ("VehicleType config: Salon, SUV, extensible
 * to future types") and §6.4 (per-type daily rate, deposit, weekend/holiday
 * multipliers live on the same record — see the API route's comment).
 * Fleet Manager/Admin only, enforced again server-side.
 */
export const VehicleTypeForm = ({ onSuccess }: { onSuccess?: () => void }) => {
  const createVehicleType = useCreateVehicleType();
  // Three generics — see BranchForm.tsx's identical comment: numeric fields
  // use z.coerce, and the multipliers have `.default(1)`, so the input
  // shape (raw form values) differs from the output shape (parsed numbers).
  const form = useForm<VehicleTypeFormInput, unknown, VehicleTypeInput>({
    resolver: zodResolver(vehicleTypeSchema),
    defaultValues: {
      name: '',
      baseDailyRateGhs: 0,
      depositGhs: 0,
      weekendMultiplier: 1,
      holidayMultiplier: 1,
    },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await createVehicleType.mutateAsync(values);
      toast.success(`${values.name} added`);
      form.reset();
      onSuccess?.();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to add vehicle type');
    }
  });

  return (
    <Form {...form}>
      <form onSubmit={onSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem className="sm:col-span-2">
              <FormLabel>Type name</FormLabel>
              <FormControl>
                <Input placeholder="Salon, SUV, Van…" {...field} />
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
        <Button
          type="submit"
          size="lg"
          disabled={createVehicleType.isPending}
          className="sm:col-span-2"
        >
          {createVehicleType.isPending ? 'Adding…' : 'Add vehicle type'}
        </Button>
      </form>
    </Form>
  );
};
