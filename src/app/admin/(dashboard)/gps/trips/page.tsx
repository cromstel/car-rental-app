'use client';

import dynamic from 'next/dynamic';
import { useState } from 'react';

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useTripBookings, useTripDetail } from '@/hooks/useTrips';

const TripMapView = dynamic(
  () => import('@/components/gps/TripMapView').then((mod) => mod.TripMapView),
  {
    ssr: false,
    loading: () => <div className="h-[500px] w-full animate-pulse rounded-lg bg-muted" />,
  },
);

const StatTile = ({ label, value }: { label: string; value: string }) => (
  <div className="rounded-lg border border-border p-4">
    <p className="text-xs text-muted-foreground">{label}</p>
    <p className="font-display text-lg font-semibold">{value}</p>
  </div>
);

/**
 * Trip history per rental — PRD §6.8. `summarizeTrip` (lib/gps/telemetry.ts)
 * does the actual math; this page just picks a booking and shows what it
 * returns. Picking a booking has no dedicated search UI yet (there is no
 * general Bookings admin section built — TODO-CHECKLIST.md §13 is 0/9) —
 * this list is scoped to §8's own need, not a substitute for one.
 */
const TripsPage = () => {
  const { data: bookingsData, isLoading: bookingsLoading } = useTripBookings();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const { data: trip, isLoading: tripLoading } = useTripDetail(selectedId);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-xl font-semibold">Trip history</h1>
        <p className="text-sm text-muted-foreground">
          Route, distance and timestamps for a rental, derived from GPS fixes recorded during it.
        </p>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Customer</TableHead>
            <TableHead>Vehicle</TableHead>
            <TableHead>Start</TableHead>
            <TableHead>End</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {bookingsLoading && (
            <TableRow>
              <TableCell colSpan={5} className="text-center text-muted-foreground">
                Loading…
              </TableCell>
            </TableRow>
          )}
          {bookingsData?.bookings.map((booking) => (
            <TableRow
              key={booking.id}
              onClick={() => setSelectedId(booking.id)}
              className={`cursor-pointer ${selectedId === booking.id ? 'bg-muted' : ''}`}
            >
              <TableCell className="font-medium">{booking.customer.fullName}</TableCell>
              <TableCell>
                {booking.vehicle.make} {booking.vehicle.model} · {booking.vehicle.plateNumber}
              </TableCell>
              <TableCell>{new Date(booking.startDate).toLocaleDateString()}</TableCell>
              <TableCell>{new Date(booking.endDate).toLocaleDateString()}</TableCell>
              <TableCell>{booking.status}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      {selectedId && tripLoading && <p className="text-sm text-muted-foreground">Loading trip…</p>}

      {trip && (
        <div className="flex flex-col gap-4 rounded-lg border border-border p-4">
          <h2 className="font-display text-lg font-semibold">
            {trip.booking.customer.fullName} · {trip.booking.vehicle.plateNumber}
          </h2>

          {trip.summary.pointCount === 0 ? (
            <p className="text-sm text-muted-foreground">
              No GPS fixes recorded for this rental yet.
            </p>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                <StatTile label="Distance" value={`${trip.summary.distanceKm} km`} />
                <StatTile label="Duration" value={`${trip.summary.durationMinutes} min`} />
                <StatTile
                  label="Avg speed"
                  value={
                    trip.summary.averageSpeedKph ? `${trip.summary.averageSpeedKph} km/h` : '—'
                  }
                />
                <StatTile
                  label="Max speed"
                  value={trip.summary.maxSpeedKph ? `${trip.summary.maxSpeedKph} km/h` : '—'}
                />
                <StatTile label="GPS fixes" value={String(trip.summary.pointCount)} />
              </div>
              <TripMapView points={trip.points} />
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default TripsPage;
