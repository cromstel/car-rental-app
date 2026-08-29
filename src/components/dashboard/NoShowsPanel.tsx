'use client';

import { toast } from 'sonner';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  useLogCustomerContact,
  useMarkNoShows,
  useNoShowCandidates,
  type NoShowCandidate,
} from '@/hooks/useCancellation';

const ghs = (value: string) =>
  `GHS ${Number(value).toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const time = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
  });

/**
 * No-shows awaiting confirmation — PRD §6.7.
 *
 * Deliberately a *review* list rather than a silent background sweep. The
 * two-hour window has lapsed on every row here, but a customer who walked
 * in at 2h05 and is standing at the counter should not be charged 5% by a
 * cron job, so staff either log the contact (which removes the row) or
 * confirm the no-show. When a scheduler is wired up it will call the same
 * endpoint; this panel is what makes the decision reversible in the
 * meantime.
 */
export const NoShowsPanel = () => {
  const { data, isLoading } = useNoShowCandidates();
  const markNoShows = useMarkNoShows();
  const logContact = useLogCustomerContact();

  const confirmNoShow = (booking: NoShowCandidate) =>
    markNoShows.mutate([booking.id], {
      onError: (error) =>
        toast.error(error instanceof Error ? error.message : 'Could not mark the no-show'),
      onSuccess: (result) => {
        if (result.markedCount === 0) {
          toast.info(result.skipped[0]?.reason ?? 'Nothing to mark — this booking has changed.');
          return;
        }
        const marked = result.marked[0];
        toast.success(
          `Marked as a no-show. ${ghs(String(marked.feeGhs))} fee applied, ${ghs(String(marked.refundGhs))} refunded, and ${booking.vehicle.plateNumber} is back on the fleet as available.`,
        );
        result.flagged.forEach((review) =>
          // PRD §6.7: surfaced for review, never an automatic blacklist —
          // the wording here matters as much as the rule.
          toast.warning(review.message, { duration: 12000 }),
        );
      },
    });

  const recordContact = (booking: NoShowCandidate) =>
    logContact.mutate(booking.id, {
      onError: (error) =>
        toast.error(error instanceof Error ? error.message : 'Could not log the contact'),
      onSuccess: () =>
        toast.success(
          `Contact logged for ${booking.customer.fullName} — this booking will not be marked as a no-show.`,
        ),
    });

  const busy = markNoShows.isPending || logContact.isPending;

  return (
    <div className="flex flex-col gap-4">
      {(data?.bookings.length ?? 0) > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-warning/40 bg-warning/10 p-3 text-sm">
          <p>
            {data?.bookings.length} booking(s) are past the {data?.graceWindowHours}-hour grace
            window with no arrival and no contact logged.
          </p>
          <Button
            size="sm"
            disabled={busy}
            onClick={() =>
              markNoShows.mutate(undefined, {
                onSuccess: (result) => {
                  toast.success(`${result.markedCount} booking(s) marked as no-shows.`);
                  result.flagged.forEach((review) =>
                    toast.warning(review.message, { duration: 12000 }),
                  );
                },
                onError: (error) =>
                  toast.error(error instanceof Error ? error.message : 'Sweep failed'),
              })
            }
          >
            Mark all as no-shows
          </Button>
        </div>
      )}

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Customer</TableHead>
            <TableHead>Vehicle</TableHead>
            <TableHead>Pickup was</TableHead>
            <TableHead>Grace ended</TableHead>
            <TableHead>Value</TableHead>
            <TableHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading && (
            <TableRow>
              <TableCell colSpan={6} className="text-center text-muted-foreground">
                Loading…
              </TableCell>
            </TableRow>
          )}
          {!isLoading && data?.bookings.length === 0 && (
            <TableRow>
              <TableCell colSpan={6} className="text-center text-muted-foreground">
                No outstanding no-shows. Every booked pickup has either happened or been logged as
                contacted.
              </TableCell>
            </TableRow>
          )}
          {data?.bookings.map((booking) => (
            <TableRow key={booking.id}>
              <TableCell>
                <span className="font-medium">{booking.customer.fullName}</span>
                <span className="block text-xs text-muted-foreground">
                  {booking.customer.phone}
                </span>
              </TableCell>
              <TableCell>
                {booking.vehicle.make} {booking.vehicle.model}
                <Badge variant="outline" className="ml-2">
                  {booking.vehicle.plateNumber}
                </Badge>
              </TableCell>
              <TableCell className="text-sm">{time(booking.startDate)}</TableCell>
              <TableCell className="text-sm text-muted-foreground">
                {time(booking.graceExpiredAt)}
              </TableCell>
              <TableCell>{ghs(booking.totalGhs)}</TableCell>
              <TableCell className="flex gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={busy}
                  onClick={() => recordContact(booking)}
                >
                  They called
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={busy}
                  onClick={() => confirmNoShow(booking)}
                >
                  Confirm no-show
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
};
