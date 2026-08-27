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
import { useCreateBranch } from '@/hooks/useBranches';
import { branchSchema, type BranchFormInput, type BranchInput } from '@/types/branch';

/** Add Branch — PRD §6.2, GUIDE.md §3. Administrator only; enforced again
 * server-side in app/api/branches/route.ts regardless of who can reach
 * this form client-side. */
export const BranchForm = ({ onSuccess }: { onSuccess?: () => void }) => {
  const createBranch = useCreateBranch();
  // Three generics: form field values are the schema's *input* shape
  // (`active` optional), submit handler output is its *output* shape
  // (`active` defaulted to a real boolean) — see BranchFormInput's comment.
  const form = useForm<BranchFormInput, unknown, BranchInput>({
    resolver: zodResolver(branchSchema),
    defaultValues: {
      name: '',
      city: '',
      address: '',
      ghanaPostGpsCode: '',
      contactPhone: '',
      operatingHours: '',
      active: true,
    },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await createBranch.mutateAsync(values);
      toast.success(`${values.name} added`);
      form.reset();
      onSuccess?.();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to create branch');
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
              <FormLabel>Branch name</FormLabel>
              <FormControl>
                <Input placeholder="e.g. Accra – Kotoka International Airport" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="city"
          render={({ field }) => (
            <FormItem>
              <FormLabel>City</FormLabel>
              <FormControl>
                <Input {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="ghanaPostGpsCode"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Ghana Post GPS code</FormLabel>
              <FormControl>
                <Input placeholder="GA-183-9092" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="address"
          render={({ field }) => (
            <FormItem className="sm:col-span-2">
              <FormLabel>Full address</FormLabel>
              <FormControl>
                <Input {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="contactPhone"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Contact phone</FormLabel>
              <FormControl>
                <Input placeholder="024XXXXXXX" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="operatingHours"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Operating hours</FormLabel>
              <FormControl>
                <Input placeholder="06:00–22:00 daily" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit" size="lg" disabled={createBranch.isPending} className="sm:col-span-2">
          {createBranch.isPending ? 'Adding…' : 'Add branch'}
        </Button>
      </form>
    </Form>
  );
};
