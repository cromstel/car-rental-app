'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useBranches } from '@/hooks/useBranches';
import { useVehicleTypes } from '@/hooks/useVehicleTypes';
import type { AvailabilitySearch } from '@/hooks/useAvailability';

/**
 * Search by branch, vehicle type and date range — PRD §6.5.
 *
 * Dates are handled as plain `YYYY-MM-DD` strings rather than `Date`
 * objects all the way to the API. Ghana is GMT+0 year-round, and the
 * pricing/availability layers work in UTC calendar days (see
 * lib/holidays/ghana.ts), so keeping the wire format as a date string
 * avoids a browser in another timezone silently shifting the rental by a
 * day on the way in.
 */
const searchFormSchema = z
  .object({
    branchId: z.string().min(1, 'Choose a pickup branch'),
    dropoffBranchId: z.string().optional(),
    vehicleTypeId: z.string().optional(),
    startDate: z.string().min(1, 'Choose a pickup date'),
    endDate: z.string().min(1, 'Choose a return date'),
  })
  .refine((data) => data.endDate > data.startDate, {
    message: 'Return date must be after the pickup date',
    path: ['endDate'],
  });

type SearchFormValues = z.infer<typeof searchFormSchema>;

const ANY_TYPE = 'ANY';

const todayIso = () => new Date().toISOString().slice(0, 10);

export const SearchForm = ({
  onSearch,
  initialVehicleTypeId,
}: {
  onSearch: (search: AvailabilitySearch) => void;
  /** Pre-selects a vehicle type — used when arriving from /fleet. */
  initialVehicleTypeId?: string;
}) => {
  const { data: branchData } = useBranches();
  const { data: vehicleTypeData } = useVehicleTypes();

  const form = useForm<SearchFormValues>({
    resolver: zodResolver(searchFormSchema),
    defaultValues: {
      branchId: '',
      dropoffBranchId: '',
      vehicleTypeId: initialVehicleTypeId || ANY_TYPE,
      startDate: '',
      endDate: '',
    },
  });

  // `useWatch` rather than `form.watch()`: watch() returns a fresh function
  // the React Compiler can't memoize, so it bails out of optimizing this
  // whole component. useWatch subscribes to just this field and is the
  // memoization-safe equivalent.
  const startDate = useWatch({ control: form.control, name: 'startDate' });

  const onSubmit = form.handleSubmit((values) => {
    onSearch({
      branchId: values.branchId,
      // An empty drop-off means "same branch" — the one-way fee only
      // applies when they genuinely differ (lib/pricing/config.ts).
      dropoffBranchId: values.dropoffBranchId || undefined,
      vehicleTypeId:
        values.vehicleTypeId && values.vehicleTypeId !== ANY_TYPE
          ? values.vehicleTypeId
          : undefined,
      startDate: values.startDate,
      endDate: values.endDate,
    });
  });

  const activeBranches = branchData?.branches.filter((branch) => branch.active) ?? [];

  return (
    <Form {...form}>
      <form
        onSubmit={onSubmit}
        className="grid grid-cols-1 gap-4 rounded-xl border border-border bg-card p-5 shadow-sm sm:grid-cols-2 lg:grid-cols-5"
      >
        <FormField
          control={form.control}
          name="branchId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Pick up from</FormLabel>
              <Select onValueChange={field.onChange} value={field.value}>
                <FormControl>
                  <SelectTrigger id="booking-branch-id" name="branchId" className="w-full">
                    <SelectValue placeholder="Select a branch" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {activeBranches.map((branch) => (
                    <SelectItem key={branch.id} value={branch.id}>
                      {branch.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="dropoffBranchId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Return to</FormLabel>
              <Select onValueChange={field.onChange} value={field.value || undefined}>
                <FormControl>
                  <SelectTrigger
                    id="booking-dropoff-branch-id"
                    name="dropoffBranchId"
                    className="w-full"
                  >
                    <SelectValue placeholder="Same branch" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {activeBranches.map((branch) => (
                    <SelectItem key={branch.id} value={branch.id}>
                      {branch.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="startDate"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Pickup date</FormLabel>
              <div className="relative">
                <FormControl>
                  <Input
                    id="booking-start-date"
                    type="date"
                    min={todayIso()}
                    className="pr-10 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:right-3 [&::-webkit-calendar-picker-indicator]:top-1/2 [&::-webkit-calendar-picker-indicator]:-translate-y-1/2 [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-75 hover:[&::-webkit-calendar-picker-indicator]:opacity-100"
                    {...field}
                  />
                </FormControl>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="endDate"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Return date</FormLabel>
              <div className="relative">
                <FormControl>
                  <Input
                    id="booking-end-date"
                    type="date"
                    min={startDate || todayIso()}
                    className="pr-10 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:right-3 [&::-webkit-calendar-picker-indicator]:top-1/2 [&::-webkit-calendar-picker-indicator]:-translate-y-1/2 [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-75 hover:[&::-webkit-calendar-picker-indicator]:opacity-100"
                    {...field}
                  />
                </FormControl>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="vehicleTypeId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Vehicle type</FormLabel>
              <Select onValueChange={field.onChange} value={field.value}>
                <FormControl>
                  <SelectTrigger
                    id="booking-vehicle-type-id"
                    name="vehicleTypeId"
                    className="w-full"
                  >
                    <SelectValue placeholder="Any" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value={ANY_TYPE}>Any type</SelectItem>
                  {vehicleTypeData?.vehicleTypes.map((vehicleType) => (
                    <SelectItem key={vehicleType.id} value={vehicleType.id}>
                      {vehicleType.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button type="submit" size="lg" className="sm:col-span-2 lg:col-span-5">
          Search available vehicles
        </Button>
      </form>
    </Form>
  );
};
