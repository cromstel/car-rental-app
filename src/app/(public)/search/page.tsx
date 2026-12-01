'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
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
import { HeroSection } from '@/components/ui/HeroSection';

/**
 * Search & Booking — PRD §6.5.
 *
 * Search is public: you can see what's available and what it costs before
 * signing in.
 */
const SearchPageContent = () => {
  // `useSearchParams` requires a Suspense boundary during SSR — the page
  // component below is the boundary.
  const searchParams = useSearchParams();
  const initialVehicleTypeId = searchParams.get('vehicleTypeId') ?? undefined;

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
    <main className="flex flex-col min-h-screen">
      <HeroSection
        backgroundImage="/assets/images/hero-banner.webp"
        backgroundAlt="Premium car rental services in Ghana"
        badge="Find a Car"
        title="Find a Vehicle"
        description="Salon cars and SUVs across our branches, with the full price shown before you commit — no charges added at the counter."
        minHeight="py-16 md:py-24"
      />

      <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-8 px-4 sm:px-6 lg:px-8 py-12">
        <div className="bg-card border border-border/60 rounded-2xl p-6 sm:p-8 shadow-sm">
          <SearchForm
            initialVehicleTypeId={initialVehicleTypeId}
            onSearch={(next) => {
              setSearch(next);
              setRefusals([]);
            }}
          />
        </div>

        {refusals.length > 0 && (
          <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-6 text-destructive-foreground">
            <p className="mb-2 font-semibold text-destructive">
              This booking can&rsquo;t go ahead yet:
            </p>
            <ul className="list-inside list-disc space-y-1 text-sm">
              {refusals.map((message) => (
                <li key={message}>{message}</li>
              ))}
            </ul>
          </div>
        )}

        {search && (
          <section className="flex flex-col gap-6">
            <div className="flex flex-wrap items-center justify-between gap-4 bg-card border border-border/60 rounded-xl p-4 sm:p-6 shadow-sm">
              <h2 className="font-display text-xl font-semibold">
                {isFetching
                  ? 'Checking availability...'
                  : `${data?.totalAvailable ?? 0} of ${data?.totalInFleet ?? 0} vehicles available`}
              </h2>
              <div className="flex items-center gap-3 text-sm">
                <span id="pay-by-label" className="text-muted-foreground font-medium">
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
              <p className="text-sm text-destructive font-medium">
                {error instanceof Error ? error.message : 'Could not search availability'}
              </p>
            )}

            {!isFetching && data?.results.length === 0 && (
              <div className="rounded-2xl border border-dashed border-border p-12 text-center bg-card">
                <p className="font-display text-lg font-semibold">
                  Nothing available for those dates.
                </p>
                <p className="mt-1 text-sm text-muted-foreground max-w-md mx-auto">
                  Try a different date range, another branch, or remove the vehicle-type filter.
                </p>
                <Button variant="outline" className="mt-6" onClick={() => setSearch(null)}>
                  Start a new search
                </Button>
              </div>
            )}

            <div className="grid grid-cols-1 gap-6">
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
      </div>
    </main>
  );
};

const SearchPageSkeleton = () => (
  <main className="flex flex-col min-h-screen">
    <HeroSection
      backgroundImage="/assets/images/hero-banner.webp"
      backgroundAlt="Premium car rental services in Ghana"
      badge="Find a Car"
      title="Find a Vehicle"
      description="Salon cars and SUVs across our branches, with the full price shown before you commit — no charges added at the counter."
      minHeight="py-16 md:py-24"
    />
    <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-8 px-4 sm:px-6 lg:px-8 py-12">
      <div className="bg-card border border-border/60 rounded-2xl p-6 sm:p-8 shadow-sm animate-pulse">
        <div className="h-11 rounded-md bg-muted" />
      </div>
    </div>
  </main>
);

/**
 * `useSearchParams` (reading ?vehicleTypeId= from /fleet) forces a
 * client-side de-opt of the whole route unless it sits inside a Suspense
 * boundary — this wrapper is that boundary.
 */
const SearchPage = () => (
  <Suspense fallback={<SearchPageSkeleton />}>
    <SearchPageContent />
  </Suspense>
);

export default SearchPage;
