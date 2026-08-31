'use client';

import { useReports } from '@/hooks/useReports';

const ghs = (value: number) =>
  `GHS ${value.toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const StatCard = ({ label, value, detail }: { label: string; value: string; detail?: string }) => (
  <div className="rounded-lg border border-border p-5">
    <p className="text-sm text-muted-foreground">{label}</p>
    <p className="mt-1 text-2xl font-bold">{value}</p>
    {detail && <p className="mt-1 text-xs text-muted-foreground">{detail}</p>}
  </div>
);

/**
 * Reports — PRD §6.14: revenue, utilization, overdue returns,
 * verification rejection rate, tax collected, outstanding invoices,
 * loyalty redemption. Revenue and tax figures are windowed (default:
 * last 30 days); the rest are current-state snapshots — see the API
 * route's header comment for why.
 */
const ReportsPage = () => {
  const { data, isLoading, error } = useReports();

  if (error) {
    return (
      <div className="p-4">
        <p className="text-red-600">Error loading reports: {error.message}</p>
      </div>
    );
  }

  if (isLoading || !data) {
    return <p className="text-muted-foreground">Loading...</p>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Reports</h1>
        <p className="mt-2 text-muted-foreground">
          Revenue and tax figures cover {new Date(data.period.from).toLocaleDateString()} –{' '}
          {new Date(data.period.to).toLocaleDateString()}; everything else is current
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          label="Revenue"
          value={ghs(data.revenue.totalGhs)}
          detail={`${ghs(data.revenue.directGhs)} direct + ${ghs(data.revenue.invoicedGhs)} invoiced`}
        />
        <StatCard
          label="Fleet utilization"
          value={`${data.utilization.utilizationPct}%`}
          detail={`${data.utilization.bookedCount} booked / ${data.utilization.fleetSize} total`}
        />
        <StatCard
          label="Overdue returns"
          value={String(data.overdueReturns)}
          detail="Active rentals past their scheduled return"
        />
        <StatCard
          label="Verification rejection rate"
          value={`${data.verification.rejectionRatePct}%`}
          detail={`${data.verification.rejectedCount} rejected / ${data.verification.verifiedCount + data.verification.rejectedCount} decided`}
        />
        <StatCard
          label="Tax collected"
          value={ghs(data.taxCollected.totalGhs)}
          detail={`VAT ${ghs(data.taxCollected.vatGhs)} · NHIL ${ghs(data.taxCollected.nhilGhs)} · GETFund ${ghs(data.taxCollected.getfundGhs)}`}
        />
        <StatCard
          label="Outstanding invoices"
          value={ghs(data.outstandingInvoices.totalGhs)}
          detail={`${data.outstandingInvoices.count} unpaid invoice(s)`}
        />
        <StatCard
          label="Loyalty points redeemed"
          value={String(data.loyaltyRedemption.pointsRedeemed)}
          detail={`${data.loyaltyRedemption.count} redemption(s)`}
        />
      </div>
    </div>
  );
};

export default ReportsPage;
