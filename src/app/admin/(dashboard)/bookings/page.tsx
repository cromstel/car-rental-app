'use client';

import { useState } from 'react';

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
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
 * Bookings calendar — PRD §6.14: "Bookings calendar (branch, vehicle,
 * status)." A filterable table rather than a drag-and-drop month grid —
 * the volume this fleet size generates (a handful of branches, a few
 * dozen vehicles) is better served by a sortable list than a calendar
 * widget that would mostly show empty days.
 */
const BookingsCalendarPage = () => {
  const [branchId, setBranchId] = useState<string>(ALL_BRANCHES);
  const [status, setStatus] = useState<string>(ALL_STATUSES);

  const { data: branchData } = useBranches();
  const { data, isLoading, error } = useBookingsCalendar({
    branchId: branchId === ALL_BRANCHES ? undefined : branchId,
    status: status === ALL_STATUSES ? undefined : status,
  });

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
      <div>
        <h1 className="text-3xl font-bold">Bookings</h1>
        <p className="mt-2 text-muted-foreground">
          Bookings from 30 days ago through 60 days ahead
        </p>
      </div>

      <div className="flex gap-4">
        <Select value={branchId} onValueChange={setBranchId}>
          <SelectTrigger className="w-64">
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
          <SelectTrigger className="w-48">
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
              </tr>
            </thead>
            <tbody>
              {bookings.map((booking) => (
                <tr key={booking.id} className="border-t border-border hover:bg-muted/30">
                  <td className="px-4 py-3 text-sm">
                    <div>{booking.customer.fullName}</div>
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
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default BookingsCalendarPage;
