'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';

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
import { useCreateMaintenanceLog } from '@/hooks/useMaintenanceLogs';
import { numericFieldValue } from '@/lib/utils';
import { maintenanceLogSchema, type MaintenanceLogInput } from '@/types/vehicle';

type FormValues = Omit<MaintenanceLogInput, 'vehicleId'>;
// `maintenanceLogSchema` has no `.default()`s, but `odometerAtService`/`cost`
// use `z.coerce.number()` — same input/output split as elsewhere; the input
// type is derived inline here since the schema itself still needs
// `vehicleId` (route-supplied, not part of this form).
const formSchema = maintenanceLogSchema.omit({ vehicleId: true });

/** Log a service entry for a vehicle — PRD §6.3 maintenance/service history. */
export const MaintenanceLogForm = ({
  vehicleId,
  onSuccess,
}: {
  vehicleId: string;
  onSuccess?: () => void;
}) => {
  const createLog = useCreateMaintenanceLog(vehicleId);
  const form = useForm<z.input<typeof formSchema>, unknown, FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { description: '' },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await createLog.mutateAsync(values);
      toast.success('Maintenance entry logged');
      form.reset();
      onSuccess?.();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to log maintenance');
    }
  });

  return (
    <Form {...form}>
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>What was serviced</FormLabel>
              <FormControl>
                <Input placeholder="e.g. Oil change, brake pads" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="odometerAtService"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Odometer (km)</FormLabel>
              <FormControl>
                <Input type="number" min="0" {...field} value={numericFieldValue(field.value)} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="cost"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Cost (GHS)</FormLabel>
              <FormControl>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  {...field}
                  value={numericFieldValue(field.value)}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit" disabled={createLog.isPending}>
          {createLog.isPending ? 'Logging…' : 'Log entry'}
        </Button>
      </form>
    </Form>
  );
};
