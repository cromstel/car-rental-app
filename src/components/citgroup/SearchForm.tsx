'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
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

const searchFormSchema = z
  .object({
    branchId: z.string().min(1, 'Choose a pickup branch'),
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

export type AvailabilitySearch = {
  branchId: string;
  dropoffBranchId?: string;
  vehicleTypeId?: string;
  startDate: string;
  endDate: string;
};

/**
 * Compact booking search panel used inside the hero widget.
 * Wiring matches components/booking/SearchForm.tsx: dates stay as plain
 * YYYY-MM-DD strings so a browser in another timezone cannot shift the
 * rental by a day on the way to the availability API.
 */
export const CITGroupSearchForm = ({
  onSearch,
}: {
  onSearch: (search: AvailabilitySearch) => void;
}) => {
  const { data: branchData } = useBranches();
  const { data: vehicleTypeData } = useVehicleTypes();

  const form = useForm<SearchFormValues>({
    resolver: zodResolver(searchFormSchema),
    defaultValues: { branchId: '', vehicleTypeId: ANY_TYPE, startDate: '', endDate: '' },
  });

  const activeBranches = branchData?.branches.filter((branch) => branch.active) ?? [];
  const vehicleTypes = vehicleTypeData?.vehicleTypes;

  const onSubmit = form.handleSubmit((values) => {
    onSearch({
      branchId: values.branchId,
      vehicleTypeId:
        values.vehicleTypeId && values.vehicleTypeId !== ANY_TYPE
          ? values.vehicleTypeId
          : undefined,
      startDate: values.startDate,
      endDate: values.endDate,
    });
  });

  return (
    <Form {...form}>
      <form onSubmit={onSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <FormField
          control={form.control}
          name="branchId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Pick-up Location</FormLabel>
              <Select onValueChange={field.onChange} value={field.value}>
                <FormControl>
                  <SelectTrigger className="w-full h-12" aria-label="Pick-up location">
                    <SelectValue placeholder="Select location" />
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
              <FormLabel>Pick-up Date</FormLabel>
              <FormControl>
                <Input
                  type="date"
                  min={todayIso()}
                  className="h-12 bg-background text-foreground [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:right-3 [&::-webkit-calendar-picker-indicator]:cursor-pointer dark:[&::-webkit-calendar-picker-indicator]:invert relative"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="endDate"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Drop-off Date</FormLabel>
              <FormControl>
                <Input
                  type="date"
                  min={field.value || todayIso()}
                  className="h-12 bg-background text-foreground [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:right-3 [&::-webkit-calendar-picker-indicator]:cursor-pointer dark:[&::-webkit-calendar-picker-indicator]:invert relative"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="vehicleTypeId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Car Type</FormLabel>
              <Select onValueChange={field.onChange} value={field.value}>
                <FormControl>
                  <SelectTrigger className="w-full h-12" aria-label="Car type selection">
                    <SelectValue placeholder="Any type" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value={ANY_TYPE}>Any type</SelectItem>
                  {vehicleTypes?.map((vehicleType) => (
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

        <div className="flex items-end">
          <Button
            type="submit"
            className="h-12 w-full rounded-full bg-[#0866F5] text-base font-semibold text-white hover:bg-[#0866F5]/90"
          >
            Search Cars
          </Button>
        </div>
      </form>
    </Form>
  );
};
