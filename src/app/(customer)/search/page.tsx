'use client';

import { useState } from 'react';
import { toast } from 'sonner';

import { SearchForm } from '@/components/booking/SearchForm';
import { VehicleResultCard } from '@/components/booking/VehicleResultCard';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  BookingRefusedError,
  useAvailability,
  useCreateBooking,
  type AvailabilitySearch,
} from '@/hooks/useAvailability';
import type { PaymentMethodName } from '@/types/payment';

/**
 * Search & Booking — PRD §6.5.
 *
 * Search is public: you can see what's available and what it costs before
 * signing in. The refusals that matter (not signed in, not verified,
 * licence expiring mid-rental, corporate credit exhausted) all come back
 * from the API with specific reasons, and are surfaced individually rather
 * than as one generic failure — being told only "booking failed" when
 * three separate things are wrong is how people give up.
 */
const SearchPage = () => {
  const [search, setSearch] = useState<AvailabilitySearch | null>(null);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodName>('CARD');
  const [refusals, setRefusals] = useState<string[]>([]);

  const { data, isFetching, error } = useAvailability(search);
  const createBooking = useCreateBooking();

  const book = (vehicleId: string) => {
    if (!search) return;
    setSelectedVehicleId(vehicleId);
    setRefusals([]);

    createBooking.mutate(
      {
        vehicleId,
        pickupBranchId: search.branchId,
        dropoffBranchId: search.dropoffBranchId ?? search.branchId,
        startDate: new Date(`${search.startDate}T00:00:00Z`),
        endDate: new Date(`${search.endDate}T00:00:00Z`),
        paymentMethod,
      },
      {
        onSuccess: () => {
          toast.success('Booking created — complete payment to confirm it.');
          setSelectedVehicleId(null);
        },
        onError: (mutationError) => {
          if (mutationError instanceof BookingRefusedError) {
            if (mutationError.status === 401) {
              toast.error('Please sign in to book.');
              return;
            }
            const messages = mutationError.issues.map((issue) => issue.message);
            setRefusals(messages.length > 0 ? messages : [mutationError.message]);
            toast.error(mutationError.message);
            return;
          }
          toast.error(
            mutationError instanceof Error
              ? mutationError.message
              : 'Could not complete the booking',
          );
        },
      },
    );
  };

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-10">
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-3xl font-semibold">Find a vehicle</h1>
        <p className="text-muted-foreground">
          Salon cars and SUVs across our branches, with the full price shown before you commit — no
          charges added at the counter.
        </p>
      </header>

      <SearchForm
        onSearch={(next) => {
          setSearch(next);
          setRefusals([]);
        }}
      />

      {refusals.length > 0 && (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 p-4">
          <p className="mb-2 font-medium">This booking can&rsquo;t go ahead yet:</p>
          <ul className="list-inside list-disc space-y-1 text-sm">
            {refusals.map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
        </div>
      )}

      {search && (
        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg font-semibold">
              {isFetching
                ? 'Checking availability…'
                : `${data?.totalAvailable ?? 0} of ${data?.totalInFleet ?? 0} vehicles available`}
            </h2>
            <div className="flex items-center gap-2 text-sm">
              <span id="pay-by-label" className="text-muted-foreground">
                Pay by
              </span>
              <Select
                value={paymentMethod}
                onValueChange={(value) => setPaymentMethod(value as PaymentMethodName)}
              >
                <SelectTrigger size="sm" className="w-[190px]" aria-labelledby="pay-by-label">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="CARD">Card</SelectItem>
                  <SelectItem value="MOMO">Mobile Money</SelectItem>
                  <SelectItem value="CASH">Cash on pickup</SelectItem>
                  <SelectItem value="INVOICE">Invoice (corporate)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {error && (
            <p className="text-sm text-destructive">
              {error instanceof Error ? error.message : 'Could not search availability'}
            </p>
          )}

          {!isFetching && data?.results.length === 0 && (
            <div className="rounded-xl border border-dashed border-border p-8 text-center">
              <p className="font-medium">Nothing available for those dates.</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Try a different date range, another branch, or remove the vehicle-type filter.
              </p>
              <Button variant="ghost" className="mt-3" onClick={() => setSearch(null)}>
                Start a new search
              </Button>
            </div>
          )}

          <div className="flex flex-col gap-4">
            {data?.results.map((result, index) => (
              <VehicleResultCard
                key={result.vehicle.id}
                result={result}
                index={index}
                isSelected={selectedVehicleId === result.vehicle.id}
                isBooking={createBooking.isPending}
                onSelect={() => book(result.vehicle.id)}
              />
            ))}
          </div>
        </section>
      )}
    </main>
  );
};

export default SearchPage;
