'use client';

import dynamic from 'next/dynamic';
import { useState, useMemo } from 'react';
import { Search, Filter, Compass, MapPin, Calendar, Clock, Gauge, ArrowUpDown } from 'lucide-react';

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useTripBookings, useTripDetail } from '@/hooks/useTrips';

const TripMapView = dynamic(
  () => import('@/components/gps/TripMapView').then((mod) => mod.TripMapView),
  {
    ssr: false,
    loading: () => <div className="h-[500px] w-full animate-pulse rounded-lg bg-muted" />,
  },
);

const StatTile = ({ label, value, icon: Icon }: { label: string; value: string; icon?: any }) => (
  <div className="rounded-xl border border-border bg-card p-5 shadow-xs flex flex-col justify-between">
    <div>
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        {Icon && <Icon className="h-4 w-4 text-primary" />}
      </div>
      <p className="mt-2 font-display text-2xl font-bold tracking-tight">{value}</p>
    </div>
  </div>
);

const STATUS_BADGE: Record<string, 'default' | 'secondary' | 'outline' | 'destructive'> = {
  ACTIVE: 'default',
  COMPLETED: 'outline',
  CONFIRMED: 'secondary',
};

/**
 * Enhanced Trip History & Telemetry Page — PRD §6.8.
 * Provides searchable, filterable rental trips with rich GPS distance, duration,
 * speed analysis, and interactive Leaflet map polyline trajectory visualization.
 */
const TripsPage = () => {
  const { data: bookingsData, isLoading: bookingsLoading } = useTripBookings();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const { data: trip, isLoading: tripLoading } = useTripDetail(selectedId);

  const filteredBookings = useMemo(() => {
    if (!bookingsData?.bookings) return [];
    return bookingsData.bookings.filter((b) => {
      const matchesStatus = statusFilter === 'ALL' || b.status === statusFilter;
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        !q ||
        b.customer.fullName.toLowerCase().includes(q) ||
        b.vehicle.make.toLowerCase().includes(q) ||
        b.vehicle.model.toLowerCase().includes(q) ||
        b.vehicle.plateNumber.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [bookingsData, searchQuery, statusFilter]);

  return (
    <div className="space-y-8 pb-12">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Trip History & Telemetry</h1>
        <p className="mt-2 text-muted-foreground">
          Detailed route paths, travel distances, duration, and telemetry logs for active and
          completed rentals.
        </p>
      </div>

      {/* Filters Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-card p-4 rounded-xl border border-border shadow-xs">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search customer, vehicle, plate..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-full sm:w-44">
              <SelectValue placeholder="Filter Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Statuses</SelectItem>
              <SelectItem value="ACTIVE">Active</SelectItem>
              <SelectItem value="COMPLETED">Completed</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Bookings Selection Table */}
      <div className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
        <div className="p-4 border-b border-border font-semibold flex items-center justify-between">
          <span>Rentals with Telemetry Log</span>
          <span className="text-xs font-normal text-muted-foreground">
            Showing {filteredBookings.length} of {bookingsData?.bookings.length ?? 0} rentals
          </span>
        </div>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                <TableHead>Customer</TableHead>
                <TableHead>Vehicle</TableHead>
                <TableHead>Start Date</TableHead>
                <TableHead>End Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {bookingsLoading && (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                    Loading trip logs...
                  </TableCell>
                </TableRow>
              )}
              {!bookingsLoading && filteredBookings.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                    No matching rentals found.
                  </TableCell>
                </TableRow>
              )}
              {filteredBookings.map((booking) => {
                const isSelected = selectedId === booking.id;
                return (
                  <TableRow
                    key={booking.id}
                    onClick={() => setSelectedId(booking.id)}
                    className={`cursor-pointer transition-colors ${isSelected ? 'bg-primary/5 font-medium' : 'hover:bg-muted/30'}`}
                  >
                    <TableCell className="font-semibold">{booking.customer.fullName}</TableCell>
                    <TableCell>
                      {booking.vehicle.make} {booking.vehicle.model} ({booking.vehicle.plateNumber})
                    </TableCell>
                    <TableCell>{new Date(booking.startDate).toLocaleDateString()}</TableCell>
                    <TableCell>{new Date(booking.endDate).toLocaleDateString()}</TableCell>
                    <TableCell>
                      <Badge variant={STATUS_BADGE[booking.status] ?? 'outline'}>
                        {booking.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant={isSelected ? 'default' : 'outline'}>
                        {isSelected ? 'Viewing' : 'Inspect Route'}
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* Selected Trip Details & Interactive Map */}
      {selectedId && (
        <div className="space-y-6 pt-4 border-t border-border">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold tracking-tight">Trip Route & Telemetry Analysis</h2>
              {trip && (
                <p className="text-sm text-muted-foreground mt-1">
                  Rental for{' '}
                  <strong className="text-foreground">{trip.booking.customer.fullName}</strong> in{' '}
                  {trip.booking.vehicle.make} {trip.booking.vehicle.model} (
                  {trip.booking.vehicle.plateNumber})
                </p>
              )}
            </div>
            {selectedId && (
              <Button variant="outline" size="sm" onClick={() => setSelectedId(null)}>
                Close Inspection
              </Button>
            )}
          </div>

          {tripLoading && (
            <div className="h-64 rounded-xl border border-border bg-card p-8 flex items-center justify-center text-muted-foreground animate-pulse">
              Computing GPS telemetry summary and trajectory...
            </div>
          )}

          {trip && (
            <div className="space-y-6">
              {trip.summary.pointCount === 0 ? (
                <div className="rounded-xl border border-border bg-card p-8 text-center text-muted-foreground space-y-2">
                  <Compass className="h-8 w-8 mx-auto text-muted-foreground/60" />
                  <p className="font-medium text-foreground">No GPS Fixes Recorded Yet</p>
                  <p className="text-xs">
                    This rental has not transmitted live telemetry fixes during its active window,
                    or tracking consent was not granted.
                  </p>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                    <StatTile
                      label="Total Distance"
                      value={`${trip.summary.distanceKm} km`}
                      icon={MapPin}
                    />
                    <StatTile
                      label="Trip Duration"
                      value={`${trip.summary.durationMinutes} min`}
                      icon={Clock}
                    />
                    <StatTile
                      label="Average Speed"
                      value={
                        trip.summary.averageSpeedKph ? `${trip.summary.averageSpeedKph} km/h` : '—'
                      }
                      icon={Gauge}
                    />
                    <StatTile
                      label="Max Speed"
                      value={trip.summary.maxSpeedKph ? `${trip.summary.maxSpeedKph} km/h` : '—'}
                      icon={Gauge}
                    />
                    <StatTile
                      label="GPS Fixes Logged"
                      value={String(trip.summary.pointCount)}
                      icon={Compass}
                    />
                  </div>

                  <div className="rounded-xl border border-border bg-card p-6 space-y-4 shadow-xs">
                    <div className="flex items-center justify-between">
                      <h3 className="font-semibold flex items-center gap-2">
                        <MapPin className="h-5 w-5 text-primary" /> Interactive Route Trajectory Map
                      </h3>
                      <span className="text-xs text-muted-foreground font-mono">
                        {trip.summary.pointCount} telemetry points plotted
                      </span>
                    </div>
                    <TripMapView points={trip.points} />
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default TripsPage;
