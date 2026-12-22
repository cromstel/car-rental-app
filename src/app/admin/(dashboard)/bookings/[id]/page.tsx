'use client';

import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import {
  Calendar,
  Car,
  User,
  DollarSign,
  ShieldCheck,
  FileText,
  ArrowLeft,
  Building2,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ghs } from '@/lib/format';

interface AdminBookingDetail {
  id: string;
  startDate: string;
  endDate: string;
  status: string;
  totalGhs: number;
  baseAmountGhs: number;
  discountGhs: number;
  depositGhs: number;
  oneWayFeeGhs: number;
  vatGhs: number;
  nhilGhs: number;
  getfundGhs: number;
  gpsConsentAcceptedAt: string | null;
  sourceChannel: string;
  createdAt: string;
  customer: {
    id: string;
    fullName: string;
    email: string;
    phone: string;
    accountType: string;
    verificationStatus: string;
    blacklisted: boolean;
  };
  vehicle: {
    id: string;
    make: string;
    model: string;
    plateNumber: string;
    year: number;
    color: string | null;
    vehicleType: {
      name: string;
      dailyRateGhs: number;
      depositGhs: number;
    };
  };
  pickupBranch: { id: string; name: string; city: string; ghanaPostGpsCode: string } | null;
  dropoffBranch: { id: string; name: string; city: string; ghanaPostGpsCode: string } | null;
  payments: {
    id: string;
    status: string;
    method: string;
    amountGhs: number;
    createdAt: string;
  }[];
  inspectionReports: {
    id: string;
    type: string;
    mileage: number;
    fuelLevel: string;
    notes: string | null;
    createdAt: string;
  }[];
}

const fetchAdminBooking = async (id: string) => {
  const res = await fetch(`/api/admin/bookings/${id}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || err.message || 'Failed to fetch booking details');
  }
  const json = await res.json();
  return json.data as AdminBookingDetail;
};

const STATUS_BADGE: Record<string, 'default' | 'secondary' | 'outline' | 'destructive'> = {
  PENDING: 'secondary',
  CONFIRMED: 'default',
  ACTIVE: 'default',
  COMPLETED: 'outline',
  CANCELLED: 'destructive',
  NO_SHOW: 'destructive',
};

/**
 * Staff booking detail & preview page — allows staff to inspect full booking
 * breakdown, customer details, vehicle specs, branch info, payments, and inspection reports.
 */
const AdminBookingDetailPage = () => {
  const params = useParams<{ id: string }>();
  const {
    data: booking,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['adminBooking', params.id],
    queryFn: () => fetchAdminBooking(params.id),
    enabled: Boolean(params.id),
  });

  if (isLoading) {
    return <p className="text-muted-foreground p-6">Loading booking preview...</p>;
  }

  if (error || !booking) {
    return (
      <div className="p-6 space-y-4">
        <p className="text-destructive font-medium">
          {error instanceof Error ? error.message : 'Booking not found'}
        </p>
        <Button asChild variant="outline" size="sm">
          <Link href="/admin/bookings">← Back to Bookings Management</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-5xl mx-auto pb-12">
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <Button asChild variant="ghost" size="sm" className="-ml-2 text-muted-foreground">
              <Link href="/admin/bookings">
                <ArrowLeft className="h-4 w-4 mr-1" /> Back
              </Link>
            </Button>
            <span className="text-muted-foreground">·</span>
            <span className="text-xs font-mono text-muted-foreground">ID: {booking.id}</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight">
            Booking Preview: {booking.vehicle.year} {booking.vehicle.make} {booking.vehicle.model}
          </h1>
          <p className="text-muted-foreground">
            Reserved by <strong className="text-foreground">{booking.customer.fullName}</strong> via{' '}
            {booking.sourceChannel} channel
          </p>
        </div>
        <Badge variant={STATUS_BADGE[booking.status] ?? 'outline'} className="text-sm px-3 py-1">
          {booking.status}
        </Badge>
      </div>

      {/* Grid Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Customer Information */}
        <div className="rounded-xl border border-border bg-card p-6 space-y-4 shadow-xs">
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <User className="h-5 w-5 text-primary" /> Customer Profile
          </h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between py-1.5 border-b border-border/40">
              <span className="text-muted-foreground">Full Name</span>
              <Link
                href={`/admin/customers/${booking.customer.id}`}
                className="font-medium text-primary hover:underline"
              >
                {booking.customer.fullName} →
              </Link>
            </div>
            <div className="flex justify-between py-1.5 border-b border-border/40">
              <span className="text-muted-foreground">Email</span>
              <span className="font-medium">{booking.customer.email}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-border/40">
              <span className="text-muted-foreground">Phone</span>
              <span className="font-medium">{booking.customer.phone}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-border/40">
              <span className="text-muted-foreground">Account Type</span>
              <span className="font-medium">{booking.customer.accountType}</span>
            </div>
            <div className="flex justify-between py-1.5">
              <span className="text-muted-foreground">Verification Status</span>
              <span className="font-medium text-emerald-600">
                {booking.customer.verificationStatus}
              </span>
            </div>
          </div>
        </div>

        {/* Vehicle & Branches */}
        <div className="rounded-xl border border-border bg-card p-6 space-y-4 shadow-xs">
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <Car className="h-5 w-5 text-primary" /> Vehicle & Route
          </h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between py-1.5 border-b border-border/40">
              <span className="text-muted-foreground">Vehicle Model</span>
              <span className="font-medium">
                {booking.vehicle.make} {booking.vehicle.model} ({booking.vehicle.plateNumber})
              </span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-border/40">
              <span className="text-muted-foreground">Vehicle Type</span>
              <span className="font-medium">{booking.vehicle.vehicleType.name}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-border/40">
              <span className="text-muted-foreground">Pickup Branch</span>
              <span className="font-medium">{booking.pickupBranch?.name ?? 'Main Branch'}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-border/40">
              <span className="text-muted-foreground">Dropoff Branch</span>
              <span className="font-medium">{booking.dropoffBranch?.name ?? 'Main Branch'}</span>
            </div>
            <div className="flex justify-between py-1.5">
              <span className="text-muted-foreground">GPS Consent</span>
              <span className="font-medium">
                {booking.gpsConsentAcceptedAt ? 'Accepted' : 'Not Provided'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Dates & Financial Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-xl border border-border bg-card p-6 space-y-4 shadow-xs">
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <Calendar className="h-5 w-5 text-primary" /> Rental Schedule
          </h3>
          <div className="space-y-3 text-sm">
            <div className="flex justify-between py-2 border-b border-border/40">
              <span className="text-muted-foreground">Pickup Date & Time</span>
              <span className="font-bold">{new Date(booking.startDate).toLocaleString()}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-border/40">
              <span className="text-muted-foreground">Dropoff Date & Time</span>
              <span className="font-bold">{new Date(booking.endDate).toLocaleString()}</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-muted-foreground">Booking Created</span>
              <span className="text-muted-foreground">
                {new Date(booking.createdAt).toLocaleString()}
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-6 space-y-4 shadow-xs">
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <DollarSign className="h-5 w-5 text-primary" /> Financial Breakdown
          </h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between py-1.5 border-b border-border/40">
              <span className="text-muted-foreground">Base Rental Amount</span>
              <span>{ghs(booking.baseAmountGhs)}</span>
            </div>
            {booking.discountGhs > 0 && (
              <div className="flex justify-between py-1.5 border-b border-border/40 text-emerald-600">
                <span>Loyalty / Duration Discount</span>
                <span>-{ghs(booking.discountGhs)}</span>
              </div>
            )}
            {booking.oneWayFeeGhs > 0 && (
              <div className="flex justify-between py-1.5 border-b border-border/40">
                <span>One-Way Branch Fee</span>
                <span>{ghs(booking.oneWayFeeGhs)}</span>
              </div>
            )}
            <div className="flex justify-between py-1.5 border-b border-border/40 text-muted-foreground text-xs">
              <span>Taxes (VAT + NHIL + GETFund)</span>
              <span>{ghs(booking.vatGhs + booking.nhilGhs + booking.getfundGhs)}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-border/40">
              <span className="text-muted-foreground">Refundable Security Deposit</span>
              <span>{ghs(booking.depositGhs)}</span>
            </div>
            <div className="flex justify-between py-2 font-bold text-base">
              <span>Total Payable</span>
              <span className="text-primary">{ghs(booking.totalGhs)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Payments & Inspection Reports */}
      <div className="space-y-6">
        <div className="rounded-xl border border-border bg-card p-6 space-y-4 shadow-xs">
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <FileText className="h-5 w-5 text-primary" /> Payment History
          </h3>
          {booking.payments.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No payments recorded for this booking yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-muted-foreground text-xs text-left">
                    <th className="pb-2">Payment ID</th>
                    <th className="pb-2">Method</th>
                    <th className="pb-2">Status</th>
                    <th className="pb-2">Date</th>
                    <th className="pb-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {booking.payments.map((p) => (
                    <tr key={p.id} className="border-b border-border/50">
                      <td className="py-2.5 font-mono text-xs">{p.id}</td>
                      <td className="py-2.5 font-medium uppercase">{p.method}</td>
                      <td className="py-2.5">
                        <Badge
                          variant={p.status === 'PAID' ? 'default' : 'secondary'}
                          className="text-xs"
                        >
                          {p.status}
                        </Badge>
                      </td>
                      <td className="py-2.5 text-muted-foreground">
                        {new Date(p.createdAt).toLocaleString()}
                      </td>
                      <td className="py-2.5 text-right font-bold">{ghs(p.amountGhs)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-border bg-card p-6 space-y-4 shadow-xs">
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" /> Inspection Reports
          </h3>
          {booking.inspectionReports.length === 0 ? (
            <p className="text-sm text-muted-foreground">No inspection reports recorded yet.</p>
          ) : (
            <div className="space-y-3">
              {booking.inspectionReports.map((report) => (
                <div
                  key={report.id}
                  className="rounded-lg border border-border p-4 bg-muted/20 space-y-2 text-sm"
                >
                  <div className="flex justify-between items-center">
                    <span className="font-semibold uppercase tracking-wider text-xs px-2.5 py-1 bg-primary/10 text-primary rounded">
                      {report.type} Inspection
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {new Date(report.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-4 text-xs">
                    <div>
                      Odometer: <strong className="text-foreground">{report.mileage} km</strong>
                    </div>
                    <div>
                      Fuel Level: <strong className="text-foreground">{report.fuelLevel}</strong>
                    </div>
                  </div>
                  {report.notes && (
                    <p className="text-xs text-muted-foreground bg-card p-2 rounded border border-border/50">
                      <strong>Notes:</strong> {report.notes}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdminBookingDetailPage;
