'use client';

import { useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { useCancelBooking, useCancellationQuote } from '@/hooks/useCancellation';

const ghs = (value: number) =>
  `GHS ${value.toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const whenFree = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
  });

/**
 * Cancellation confirmation — PRD §6.7: "policy terms must be shown to the
 * customer".
 *
 * The dialog fetches the real quote from the server rather than computing
 * a fee in the browser. Two reasons: the number the customer agrees to is
 * then the same number the server charges, and a client-side calculation
 * would be one more copy of the policy to keep in step with
 * lib/booking/cancellation.ts.
 */
export const CancelBookingDialog = ({
  bookingId,
  vehicleLabel,
}: {
  bookingId: string;
  vehicleLabel: string;
}) => {
  const [open, setOpen] = useState(false);
  const { data: quote, isLoading } = useCancellationQuote(bookingId, open);
  const cancelBooking = useCancelBooking();

  const confirm = () =>
    cancelBooking.mutate(
      { bookingId },
      {
        onError: (error) =>
          toast.error(error instanceof Error ? error.message : 'Could not cancel this booking'),
        onSuccess: (result) => {
          setOpen(false);
          toast.success(
            result.refundGhs > 0
              ? `Booking cancelled — ${ghs(result.refundGhs)} refunded. ${result.refundInstruction}`
              : 'Booking cancelled.',
          );
          if (result.refundError) {
            // Never claim money is on its way when the reversal failed.
            toast.warning(
              'The refund could not be sent automatically. CIT finance will process it manually — no action needed from you.',
              { duration: 10000 },
            );
          }
          if (result.outstandingFeeGhs > 0) {
            toast.warning(
              `A ${ghs(result.outstandingFeeGhs)} late-cancellation fee remains payable and will appear on your invoice.`,
              { duration: 10000 },
            );
          }
        },
      },
    );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm">
          Cancel booking
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Cancel your {vehicleLabel}?</DialogTitle>
          <DialogDescription>
            Here is exactly what happens to your money if you cancel now.
          </DialogDescription>
        </DialogHeader>

        {isLoading && <p className="text-sm text-muted-foreground">Checking the terms…</p>}

        {quote && (
          <div className="flex flex-col gap-3 text-sm">
            {quote.policyTier === 'FREE_24H' ? (
              <div className="rounded-md border border-success/40 bg-success/10 p-3">
                <p className="font-medium">Free cancellation.</p>
                <p className="text-muted-foreground">
                  You are more than 24 hours from pickup, so there is no fee. Free cancellation ends{' '}
                  {whenFree(quote.freeUntil)}.
                </p>
              </div>
            ) : (
              <div className="rounded-md border border-warning/40 bg-warning/10 p-3">
                <p className="font-medium">
                  A {ghs(quote.feeGhs)} cancellation fee applies (5% of the rental charge).
                </p>
                <p className="text-muted-foreground">
                  Pickup is less than 24 hours away. Your security deposit is not touched by the fee
                  and comes back in full.
                </p>
              </div>
            )}

            <dl className="grid grid-cols-2 gap-y-1">
              <dt className="text-muted-foreground">Cancellation fee</dt>
              <dd className="text-right">{ghs(quote.feeGhs)}</dd>
              <dt className="text-muted-foreground">Refund to you</dt>
              <dd className="text-right font-medium">{ghs(quote.refundGhs)}</dd>
              {quote.outstandingFeeGhs > 0 && (
                <>
                  <dt className="text-muted-foreground">Still payable</dt>
                  <dd className="text-right">{ghs(quote.outstandingFeeGhs)}</dd>
                </>
              )}
            </dl>

            <p className="text-xs text-muted-foreground">{quote.refundInstruction}</p>
          </div>
        )}

        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>
            Keep my booking
          </Button>
          <Button
            variant="destructive"
            onClick={confirm}
            disabled={cancelBooking.isPending || isLoading}
          >
            {cancelBooking.isPending ? 'Cancelling…' : 'Confirm cancellation'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
