'use client';

import Link from 'next/link';
import { motion } from 'motion/react';
import { useState } from 'react';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';

import { Badge } from '@/components/ui/badge';
import { CancelBookingDialog } from '@/components/booking/CancelBookingDialog';
import { SosPanel } from '@/components/safety/SosPanel';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useInitiatePayment, useMyBookings, type MyBooking } from '@/hooks/useMyBookings';
import { useMyVerification } from '@/hooks/useVerification';
import type { MomoProviderName, PaymentMethodName } from '@/types/payment';
import { ghs, shortDate } from '@/lib/format';

const STATUS_VARIANT: Record<
  string,
  'success' | 'secondary' | 'warning' | 'destructive' | 'outline'
> = {
  PENDING: 'warning',
  CONFIRMED: 'success',
  ACTIVE: 'secondary',
  COMPLETED: 'outline',
  CANCELLED: 'destructive',
  NO_SHOW: 'destructive',
};

/** Mirrors CANCELLABLE_BOOKING_STATUSES in lib/booking/cancellation.ts.
 * The server is the authority — this only decides whether to show the
 * button, and the API re-checks before cancelling anything. */
const CANCELLABLE_STATUSES = ['PENDING', 'CONFIRMED'];

const dateRange = (start: string, end: string) => `${shortDate(start)} → ${shortDate(end)}`;

/**
 * A customer's bookings, and where a PENDING one gets paid — PRD §6.6.
 *
 * A booking created by the §5 flow sits at PENDING until money arrives; it
 * only becomes CONFIRMED when Paystack's webhook says the charge succeeded
 * (or staff record cash at pickup). That distinction is shown plainly here
 * rather than hidden, because a customer who thinks "booked" means
 * "confirmed" turns up to a counter with no vehicle held for them.
 */
const BookingRow = ({ booking }: { booking: MyBooking }) => {
  const [method, setMethod] = useState<PaymentMethodName>('CARD');
  const [momoProvider, setMomoProvider] = useState<MomoProviderName>('MTN');
  const initiatePayment = useInitiatePayment();
  const router = useRouter();

  const dueGhs = Number(booking.totalGhs) + Number(booking.depositGhs);

  const pay = () => {
    initiatePayment.mutate(
      {
        bookingId: booking.id,
        method,
        ...(method === 'MOMO' ? { momoProvider, momoNumber: 'collected-by-paystack' } : {}),
      },
      {
        onSuccess: (data) => {
          // Paystack hosts the actual card/MoMo entry — card details never
          // touch this application (PRD §7: PCI alignment via Paystack).
          window.location.href = data.authorizationUrl;
        },
        onError: (error) =>
          toast.error(error instanceof Error ? error.message : 'Could not start the payment'),
      },
    );
  };

  return (
    <motion.article
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
      className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 shadow-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold">
            {booking.vehicle.year} {booking.vehicle.make} {booking.vehicle.model}
          </h2>
          <p className="text-sm text-muted-foreground">
            {dateRange(booking.startDate, booking.endDate)} · {booking.vehicle.vehicleType.name}
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            {booking.gpsConsentAcceptedAt ? (
              <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                GPS tracking consent active (recorded on{' '}
                {new Date(booking.gpsConsentAcceptedAt).toLocaleDateString()})
              </span>
            ) : (
              <span className="text-amber-600 dark:text-amber-400">
                GPS tracking consent not given (live location tracking is disabled for this booking)
              </span>
            )}
          </p>
        </div>
        <Badge variant={STATUS_VARIANT[booking.status] ?? 'outline'}>
          {booking.status.replace('_', ' ').toLowerCase()}
        </Badge>
      </div>

      {booking.status === 'PENDING' ? (
        <div className="flex flex-col gap-3 rounded-md border border-warning/40 bg-warning/10 p-3">
          <p className="text-sm">
            <span className="font-medium">Not confirmed yet.</span> Pay {ghs(dueGhs)} to hold this
            vehicle — that&rsquo;s {ghs(booking.totalGhs)} rental plus a refundable{' '}
            {ghs(booking.depositGhs)} deposit.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Select value={method} onValueChange={(value) => setMethod(value as PaymentMethodName)}>
              <SelectTrigger size="sm" className="w-[170px]" aria-label="Payment method">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="CARD">Card</SelectItem>
                <SelectItem value="MOMO">Mobile Money</SelectItem>
              </SelectContent>
            </Select>

            {method === 'MOMO' && (
              <Select
                value={momoProvider}
                onValueChange={(value) => setMomoProvider(value as MomoProviderName)}
              >
                <SelectTrigger size="sm" className="w-[170px]" aria-label="Mobile Money provider">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="MTN">MTN MoMo</SelectItem>
                  <SelectItem value="AIRTELTIGO">AirtelTigo Money</SelectItem>
                  <SelectItem value="TELECEL">Telecel Cash</SelectItem>
                </SelectContent>
              </Select>
            )}

            <Button onClick={pay} disabled={initiatePayment.isPending}>
              {initiatePayment.isPending ? 'Starting...' : `Pay ${ghs(dueGhs)}`}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Paying with cash at pickup instead? Staff will record it at the counter — no online
            payment needed. Corporate accounts are invoiced by CIT.
          </p>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          Total {ghs(booking.totalGhs)} · deposit {ghs(booking.depositGhs)} held and refunded after
          the return inspection.
        </p>
      )}

      {/* PRD §6.9 — the SOS control belongs on the ACTIVE rental itself, not
          buried on a separate page: someone who needs it is holding their
          phone in a car, not browsing a menu. /safety carries the same
          panel for anyone who reaches for it another way. */}
      {booking.status === 'ACTIVE' && <SosPanel bookingId={booking.id} />}

      {/* PRD §6.7 — cancellation is only offered while the booking is still
          awaiting pickup. Once it is ACTIVE the vehicle has been handed
          over and ending it early is a return, not a cancellation. */}
      {(booking.status === 'COMPLETED' || booking.status === 'CANCELLED') && (
        <div className="flex items-center justify-between border-t border-border pt-3">
          <p className="text-xs text-muted-foreground">
            Want this vehicle again? Pre-fill search details with this vehicle type and branch.
          </p>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              const params = new URLSearchParams({
                branchId: booking.pickupBranchId ?? '',
                vehicleTypeId: booking.vehicle.vehicleType.id,
              });
              router.push(`/search?${params.toString()}`);
            }}
          >
            Rebook Fleet →
          </Button>
        </div>
      )}
    </motion.article>
  );
};

const BookingsClient = () => {
  const { data, isLoading, error } = useMyBookings();
  const { data: verification } = useMyVerification();

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-10">
      <header>
        <h1 className="font-display text-3xl font-semibold">My Bookings</h1>
        <p className="text-muted-foreground">
          Everything you&rsquo;ve reserved, and anything still waiting on payment.
        </p>
      </header>

      {verification?.customer.verificationStatus !== 'VERIFIED' && (
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-xl border border-warning/40 bg-warning/10 p-5 text-sm shadow-sm">
          <div className="space-y-1">
            <p className="font-semibold text-warning-foreground">Verification incomplete</p>
            <p className="text-muted-foreground">
              Confirm your phone number and upload your documents to book and rent vehicles.
            </p>
          </div>
          <Button asChild size="sm" variant="outline" className="bg-background shrink-0">
            <Link href="/verify">Finish verification →</Link>
          </Button>
        </div>
      )}

      {isLoading && (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <p className="mt-4 text-sm text-muted-foreground">Loading your reservations...</p>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-5 text-sm text-destructive shadow-sm">
          {error instanceof Error ? error.message : 'Could not load your bookings'}
        </div>
      )}

      {!isLoading && !error && data?.bookings.length === 0 && (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/80 bg-card p-12 text-center shadow-xs">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary mb-4">
            🚗
          </div>
          <h2 className="font-display text-lg font-semibold">No bookings yet</h2>
          <p className="mt-1 text-sm text-muted-foreground max-w-sm">
            Explore our premium fleet and make your first reservation today.
          </p>
          <Button asChild className="mt-6 bg-gold text-ink hover:bg-gold/90 font-semibold">
            <Link href="/fleet">Explore Fleet →</Link>
          </Button>
        </div>
      )}

      {data?.bookings.map((booking) => (
        <BookingRow key={booking.id} booking={booking} />
      ))}
    </main>
  );
};

export default BookingsClient;
