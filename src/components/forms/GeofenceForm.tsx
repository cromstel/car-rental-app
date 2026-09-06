'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useBranches } from '@/hooks/useBranches';
import { useCreateGeofence } from '@/hooks/useGeofences';
import { geofenceObjectSchema, type GeofenceFormInput, type GeofenceInput } from '@/types/geofence';
import { numericFieldValue } from '@/lib/utils';

const FLEET_WIDE = '__fleet_wide__';

/**
 * Add Geofence — PRD §6.8. Fleet Manager/Admin only, enforced again
 * server-side in app/api/geofences/route.ts.
 *
 * POLYGON vertices are collected as a plain textarea (one `lat,lng` pair
 * per line) rather than an interactive drawn shape — building a
 * click-to-draw map editor is a much larger UI investment than this
 * checklist item calls for, and a pasted coordinate list covers the same
 * ground for the handful of fences a fleet this size will define. The
 * schema/API/detection logic all already support proper polygons, so a
 * drawing tool can be swapped in later without touching anything below
 * this form.
 */
export const GeofenceForm = ({ onSuccess }: { onSuccess?: () => void }) => {
  const { data: branchData } = useBranches();
  const createGeofence = useCreateGeofence();
  const [verticesText, setVerticesText] = useState('');

  const form = useForm<GeofenceFormInput, unknown, GeofenceInput>({
    resolver: zodResolver(geofenceObjectSchema),
    defaultValues: {
      name: '',
      branchId: null,
      kind: 'CIRCLE',
      centreLat: undefined,
      centreLng: undefined,
      radiusKm: undefined,
      active: true,
    },
  });

  // `useWatch` rather than `form.watch()`: watch() returns a fresh function
  // the React Compiler can't memoize, so it bails out of optimizing this
  // whole component. useWatch subscribes to just this field and is the
  // memoization-safe equivalent.
  const kind = useWatch({ control: form.control, name: 'kind' });

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const vertices =
        values.kind === 'POLYGON'
          ? verticesText
              .split('\n')
              .map((line) => line.trim())
              .filter(Boolean)
              .map((line) => {
                const [lat, lng] = line.split(',').map((part) => Number(part.trim()));
                return { lat, lng };
              })
          : undefined;

      if (
        values.kind === 'POLYGON' &&
        (!vertices ||
          vertices.length < 3 ||
          vertices.some((v) => Number.isNaN(v.lat) || Number.isNaN(v.lng)))
      ) {
        toast.error('Enter at least three valid "lat,lng" lines for a polygon fence');
        return;
      }

      await createGeofence.mutateAsync({ ...values, vertices });
      toast.success(`${values.name} added`);
      form.reset();
      setVerticesText('');
      onSuccess?.();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to create geofence');
    }
  });

  const handleVerticesChange = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
    setVerticesText(event.target.value);
  };

  return (
    <Form {...form}>
      <form onSubmit={onSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem className="sm:col-span-2">
              <FormLabel>Fence name</FormLabel>
              <FormControl>
                <Input placeholder="e.g. Greater Accra operating area" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="branchId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Applies to</FormLabel>
              <Select
                onValueChange={(value) => field.onChange(value === FLEET_WIDE ? null : value)}
                value={field.value ?? FLEET_WIDE}
              >
                <FormControl>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value={FLEET_WIDE}>Fleet-wide (all branches)</SelectItem>
                  {branchData?.branches.map((branch) => (
                    <SelectItem key={branch.id} value={branch.id}>
                      {branch.name} only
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
          name="kind"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Shape</FormLabel>
              <Select onValueChange={field.onChange} value={field.value}>
                <FormControl>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="CIRCLE">Circle (centre + radius)</SelectItem>
                  <SelectItem value="POLYGON">Polygon (coordinate list)</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        {kind === 'CIRCLE' && (
          <>
            <FormField
              control={form.control}
              name="centreLat"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Centre latitude</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      step="any"
                      placeholder="5.6037"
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
              name="centreLng"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Centre longitude</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      step="any"
                      placeholder="-0.1870"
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
              name="radiusKm"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Radius (km)</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      step="any"
                      min={0}
                      placeholder="40"
                      {...field}
                      value={numericFieldValue(field.value)}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </>
        )}

        {kind === 'POLYGON' && (
          <div className="sm:col-span-2">
            {/* eslint-disable-next-line jsx-a11y/label-has-associated-control */}
            <label htmlFor="geofence-vertices" className="text-sm font-medium">
              Vertices — one &quot;lat,lng&quot; pair per line
            </label>
            <Textarea
              id="geofence-vertices"
              rows={5}
              placeholder={'5.6037,-0.1870\n5.6100,-0.1600\n5.5800,-0.1500'}
              value={verticesText}
              onChange={handleVerticesChange}
              className="mt-1"
            />
            <p className="mt-1 text-xs text-muted-foreground">
              At least three points, closing the ring is implicit.
            </p>
          </div>
        )}

        <Button
          type="submit"
          size="lg"
          disabled={createGeofence.isPending}
          className="sm:col-span-2"
        >
          {createGeofence.isPending ? 'Adding…' : 'Add geofence'}
        </Button>
      </form>
    </Form>
  );
};
