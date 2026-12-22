'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import Link from 'next/link';
import { MoreHorizontal } from 'lucide-react';

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Textarea } from '@/components/ui/textarea';
import { useBookingsCalendar } from '@/hooks/useBookingsCalendar';
import { useBranches } from '@/hooks/useBranches';

const ALL_BRANCHES = '__all__';
const ALL_STATUSES = '__all__';

const STATUS_BADGE_CLASS: Record<string, string> = {
  PENDING: 'bg-yellow-50 text-yellow-700',
  CONFIRMED: 'bg-blue-50 text-blue-700',
  ACTIVE: 'bg-green-50 text-green-700',
  COMPLETED: 'bg-slate-100 text-slate-700',
  CANCELLED: 'bg-red-50 text-red-700',
  NO_SHOW: 'bg-orange-50 text-orange-700',
};

/**
 * Bookings management — view bookings, filter by branch/status,
 * preview booking details, and cancel bookings with a reason and policy support.
 */
const BookingsCalendarPage = () => {
  const [branchId, setBranchId] = useState<string>(ALL_BRANCHES);
  const [status, setStatus] = useState<string>(ALL_STATUSES);
  const [cancellingBookingId, setCancellingBookingId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [isSubmittingCancel, setIsSubmittingCancel] = useState(false);

  const { data: branchData } = useBranches();
  const { data, isLoading, error, refetch } = useBookingsCalendar({
    branchId: branchId === ALL_BRANCHES ? undefined : branchId,
    status: status === ALL_STATUSES ? undefined : status,
  });

  const handleCancelBooking = async () => {
    if (!cancellingBookingId) return;
    if (!cancelReason.trim()) {
      toast.error('Please enter a cancellation reason');
      return;
    }

    setIsSubmittingCancel(true);
    try {
      const res = await fetch(`/api/bookings/${cancellingBookingId}/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ citInitiated: true, reason: cancelReason.trim() }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error ?? 'Failed to cancel booking');
      toast.success('Booking cancelled successfully');
      setCancellingBookingId(null);
      setCancelReason('');
      refetch();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not cancel booking');
    } finally {
      setIsSubmittingCancel(false);
    }
  };

  if (error) {
    return (
      <div className="p-4">
        <p className="text-red-600">Error loading bookings: {error.message}</p>
      </div>
    );
  }

  const bookings = data?.bookings ?? [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Bookings Management</h1>
          <p className="mt-2 text-muted-foreground">
            Bookings from 30 days ago through 60 days ahead
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Select value={branchId} onValueChange={setBranchId}>
            <SelectTrigger className="w-56">
              <SelectValue placeholder="All branches" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_BRANCHES}>All branches</SelectItem>
              {branchData?.branches.map((branch) => (
                <SelectItem key={branch.id} value={branch.id}>
                  {branch.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="w-44">
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_STATUSES}>All statuses</SelectItem>
              <SelectItem value="PENDING">Pending</SelectItem>
              <SelectItem value="CONFIRMED">Confirmed</SelectItem>
              <SelectItem value="ACTIVE">Active</SelectItem>
              <SelectItem value="COMPLETED">Completed</SelectItem>
              <SelectItem value="CANCELLED">Cancelled</SelectItem>
              <SelectItem value="NO_SHOW">No-show</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {isLoading && <p className="text-muted-foreground">Loading...</p>}

      {!isLoading && bookings.length === 0 && (
        <p className="py-8 text-center text-muted-foreground">No bookings in this window</p>
      )}

      {!isLoading && bookings.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full">
            <thead className="bg-muted/50">
              <tr>
                <th className="px-4 py-3 text-left text-sm font-medium">Customer</th>
                <th className="px-4 py-3 text-left text-sm font-medium">Vehicle</th>
                <th className="px-4 py-3 text-left text-sm font-medium">Start</th>
                <th className="px-4 py-3 text-left text-sm font-medium">End</th>
                <th className="px-4 py-3 text-left text-sm font-medium">Status</th>
                <th className="px-4 py-3 text-right text-sm font-medium">Total</th>
                <th className="px-4 py-3 text-right text-sm font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {bookings.map((booking) => {
                const canCancel = booking.status === 'PENDING' || booking.status === 'CONFIRMED';
                return (
                  <tr key={booking.id} className="border-t border-border hover:bg-muted/30">
                    <td className="px-4 py-3 text-sm">
                      <Link
                        href={`/admin/customers/${booking.customer.id}`}
                        className="font-medium hover:underline"
                      >
                        {booking.customer.fullName}
                      </Link>
                      <div className="text-xs text-muted-foreground">{booking.customer.phone}</div>
                    </td>
                    <td className="px-4 py-3 text-sm">
                      {booking.vehicle.make} {booking.vehicle.model} ({booking.vehicle.plateNumber})
                    </td>
                    <td className="px-4 py-3 text-sm">
                      {new Date(booking.startDate).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-sm">
                      {new Date(booking.endDate).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-sm">
                      <span
                        className={`inline-block rounded px-2 py-1 text-xs font-medium ${STATUS_BADGE_CLASS[booking.status] ?? ''}`}
                      >
                        {booking.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right text-sm">
                      GHS {booking.totalGhs.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-right text-sm">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8 p-0">
                            <span className="sr-only">Open menu</span>
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem asChild>
                            <Link href={`/admin/bookings/${booking.id}`}>Preview details</Link>
                          </DropdownMenuItem>
                          {canCancel && (
                            <DropdownMenuItem
                              variant="destructive"
                              onClick={() => {
                                setCancellingBookingId(booking.id);
                                setCancelReason('');
                              }}
                            >
                              Cancel booking
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Cancel Reason Dialog */}
      <Dialog
        open={Boolean(cancellingBookingId)}
        onOpenChange={(open) => !open && setCancellingBookingId(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel Booking</DialogTitle>
            <DialogDescription>
              Please provide a reason for cancelling this booking. This will be recorded for audit
              and compliance.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <Textarea
              placeholder="Enter reason for cancellation (e.g. Customer request, vehicle maintenance, branch change)..."
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              rows={4}
            />
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => setCancellingBookingId(null)}
                disabled={isSubmittingCancel}
              >
                Close
              </Button>
              <Button
                variant="destructive"
                onClick={handleCancelBooking}
                disabled={isSubmittingCancel || !cancelReason.trim()}
              >
                {isSubmittingCancel ? 'Cancelling...' : 'Confirm Cancellation'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default BookingsCalendarPage;
