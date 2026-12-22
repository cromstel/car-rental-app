'use client';

import { Suspense, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { customerAuthClient } from '@/lib/auth/client';

import {
  CITGroupSearchForm,
  type AvailabilitySearch as CITAvailabilitySearch,
} from '@/components/citgroup/SearchForm';
import { VehicleResultCard } from '@/components/booking/VehicleResultCard';
import { CompleteProfileForm } from '@/components/forms/CompleteProfileForm';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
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
  type BookingIssue,
} from '@/hooks/useAvailability';
import { useMyLoyalty } from '@/hooks/useMyLoyalty';
import { validatePointsRedemption } from '@/lib/loyalty';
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
  const router = useRouter();
  const session = customerAuthClient.useSession() as {
    data: { user?: { id: string; email: string } } | null;
    isPending: boolean;
  };
  const initialVehicleTypeId = searchParams.get('vehicleTypeId') ?? undefined;
  if (initialVehicleTypeId) {
    // Used for initial search hydration if needed
  }

  const [search, setSearch] = useState<CITAvailabilitySearch | null>(null);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodName>('CARD');
  const [gpsConsent, setGpsConsent] = useState<boolean>(false);
  const [pointsInput, setPointsInput] = useState<string>('0');
  const [refusals, setRefusals] = useState<string[]>([]);
  const [bookingIssues, setBookingIssues] = useState<BookingIssue[]>([]);

  const parsedPoints = parseInt(pointsInput, 10) || 0;
  const searchWithPoints: AvailabilitySearch | null = search
    ? {
        branchId: search.branchId,
        dropoffBranchId: search.dropoffBranchId,
        vehicleTypeId: search.vehicleTypeId,
        startDate: search.startDate,
        endDate: search.endDate,
        pointsToRedeem: parsedPoints > 0 ? parsedPoints : undefined,
      }
    : null;

  const { data, isFetching, error } = useAvailability(searchWithPoints);
  const createBooking = useCreateBooking();
  const loyaltyQuery = useMyLoyalty();
  const pointsBalance = loyaltyQuery.data?.loyalty.pointsBalance ?? 0;

  const book = (vehicleId: string, sampleSubtotal?: number) => {
    if (!session.data?.user) {
      toast.error('Please sign in or register to checkout and reserve your vehicle.');
      router.push('/login');
      return;
    }
    if (!searchWithPoints) return;
    setSelectedVehicleId(vehicleId);
    setRefusals([]);
    setBookingIssues([]);

    const validation = validatePointsRedemption(parsedPoints, pointsBalance, sampleSubtotal ?? 0);

    createBooking.mutate(
      {
        vehicleId,
        pickupBranchId: searchWithPoints.branchId,
        dropoffBranchId: searchWithPoints.dropoffBranchId ?? searchWithPoints.branchId,
        startDate: new Date(`${searchWithPoints.startDate}T00:00:00Z`),
        endDate: new Date(`${searchWithPoints.endDate}T00:00:00Z`),
        paymentMethod,
        pointsToRedeem: validation.valid ? parsedPoints : 0,
        gpsTrackingConsent: gpsConsent,
      },
      {
        onSuccess: () => {
          toast.success('Booking created — complete payment to confirm it.');
          setSelectedVehicleId(null);
        },
        onError: (mutationError) => {
          if (mutationError instanceof BookingRefusedError) {
            if (mutationError.status === 401) {
              toast.error('Please sign in or register to book.');
              router.push('/login');
              return;
            }
            const messages = mutationError.issues.map((issue) => issue.message);
            setRefusals(messages.length > 0 ? messages : [mutationError.message]);
            setBookingIssues(mutationError.issues);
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

  const hasProfileIncomplete = bookingIssues.some((i) => i.code === 'PROFILE_INCOMPLETE');

  return (
    <main className="flex flex-col min-h-screen">
      <HeroSection
        backgroundImage="/assets/images/hero-banner.webp"
        backgroundAlt="Premium car rental services in Ghana"
        title={
          <span className="inline-flex flex-wrap items-center gap-3">
            <span>Reserve Your</span>
            <span className="bg-gradient-to-r from-gold via-amber-400 to-yellow-300 bg-clip-text text-transparent">
              Vehicle Today
            </span>
          </span>
        }
        description="Salon cars and SUVs across our branches, with the full price shown before you commit — no charges added at the counter."
        minHeight="py-16 md:py-24"
      />

      <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-8 px-4 sm:px-6 lg:px-8 -mt-12 sm:-mt-16 pb-12 relative z-20">
        <div className="bg-card/95 backdrop-blur-xl border border-border/80 rounded-2xl p-6 sm:p-10 shadow-2xl shadow-black/25 ring-1 ring-white/10 dark:ring-white/5">
          <CITGroupSearchForm
            onSearch={(next) => {
              setSearch(next);
              setRefusals([]);
              setBookingIssues([]);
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

        {hasProfileIncomplete && (
          <div className="rounded-2xl border border-gold/40 bg-card p-6 sm:p-8 shadow-xl space-y-6">
            <div>
              <h3 className="font-display text-lg font-semibold text-foreground">
                Complete Your Profile to Continue Booking
              </h3>
              <p className="text-sm text-muted-foreground mt-1">
                To rent a vehicle in Ghana, we need your residential address, ID details,
                driver&apos;s licence, and an emergency contact. This information is required once
                and saved securely for future rentals.
              </p>
            </div>
            <CompleteProfileForm
              onComplete={() => {
                setRefusals([]);
                setBookingIssues([]);
                toast.success('Profile completed! You can now proceed with your booking.');
              }}
            />
          </div>
        )}

        {search && (
          <section className="flex flex-col gap-6">
            <div className="flex flex-col gap-4 bg-card border border-border/60 rounded-xl p-4 sm:p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-4">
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

              <div className="flex items-start space-x-3 pt-3 border-t border-border/60">
                <Checkbox
                  id="gps-consent"
                  checked={gpsConsent}
                  onCheckedChange={(checked) => setGpsConsent(checked === true)}
                />
                <div className="grid gap-1.5 leading-none">
                  <label
                    htmlFor="gps-consent"
                    className="text-sm font-medium leading-none cursor-pointer peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                  >
                    I consent to real-time GPS tracking of the rental vehicle for safety and fleet
                    management (Data Protection Act, 2012 / Act 843)
                  </label>
                  <p className="text-xs text-muted-foreground">
                    Required to view live vehicle location during your rental. You may decline, but
                    live tracking will be unavailable.
                  </p>
                </div>
              </div>

              {pointsBalance > 0 && (
                <div className="pt-3 border-t border-border/60 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium">Use loyalty points</p>
                    <p className="text-xs text-muted-foreground">
                      You have {pointsBalance.toLocaleString()} points available (1 pt = GHS 0.05).
                      Max 50% of subtotal.
                    </p>
                  </div>
                  <div className="w-full sm:w-44">
                    <Input
                      type="number"
                      min="0"
                      max={pointsBalance}
                      value={pointsInput}
                      onChange={(e) => setPointsInput(e.target.value)}
                      placeholder="0 points"
                    />
                  </div>
                </div>
              )}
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
                  onSelect={() => book(result.vehicle.id, result.quote.subtotalGhs)}
                />
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
};

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <p className="text-muted-foreground">Loading search...</p>
        </div>
      }
    >
      <div className="min-h-screen bg-background text-foreground">
        <SearchPageContent />
      </div>
    </Suspense>
  );
}
