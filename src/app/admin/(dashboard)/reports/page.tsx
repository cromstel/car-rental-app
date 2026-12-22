'use client';

import { useReports } from '@/hooks/useReports';
import { ghs } from '@/lib/format';
import { useQuery } from '@tanstack/react-query';
import { Shield, Users, Building2, Briefcase, Lock } from 'lucide-react';

const StatCard = ({
  label,
  value,
  detail,
  icon: Icon,
}: {
  label: string;
  value: string;
  detail?: string;
  icon?: any;
}) => (
  <div className="rounded-lg border border-border bg-card p-5 shadow-xs flex flex-col justify-between">
    <div>
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-muted-foreground">{label}</p>
        {Icon && <Icon className="h-4 w-4 text-primary" />}
      </div>
      <p className="mt-2 text-2xl font-bold tracking-tight">{value}</p>
    </div>
    {detail && <p className="mt-2 text-xs text-muted-foreground">{detail}</p>}
  </div>
);

const fetchRbacAnalytics = async () => {
  const res = await fetch('/api/admin/rbac-analytics');
  if (!res.ok) throw new Error('Failed to fetch RBAC analytics');
  return res.json();
};

/**
 * Reports & RBAC Analytics — revenue, fleet utilization, operational metrics,
 * and role-based access control (RBAC) analytics breakdown across staff members,
 * roles, departments, branches, and MFA adoption.
 */
const ReportsPage = () => {
  const { data, isLoading, error } = useReports();
  const { data: rbacData, isLoading: rbacLoading } = useQuery({
    queryKey: ['rbac-analytics'],
    queryFn: fetchRbacAnalytics,
  });

  if (error) {
    return (
      <div className="p-4">
        <p className="text-destructive">Error loading reports: {error.message}</p>
      </div>
    );
  }

  if (isLoading || !data) {
    return <p className="text-muted-foreground">Loading operational reports...</p>;
  }

  return (
    <div className="space-y-10 pb-12">
      {/* Operational Reports Section */}
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Operations & Financial Reports</h1>
          <p className="mt-2 text-muted-foreground">
            Revenue and tax figures cover {new Date(data.period.from).toLocaleDateString()} –{' '}
            {new Date(data.period.to).toLocaleDateString()}; current-state snapshots for fleet and
            verifications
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
        </div>
      </div>

      {/* RBAC Analytics Section */}
      <div className="space-y-6 pt-6 border-t border-border">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">RBAC & Staff Security Analytics</h2>
          <p className="mt-1 text-muted-foreground">
            Real-time breakdown of role distribution, department workloads, branch staff, and
            2FA/MFA security compliance
          </p>
        </div>

        {rbacLoading ? (
          <p className="text-sm text-muted-foreground">Loading RBAC analytics...</p>
        ) : rbacData ? (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                label="Total Staff Accounts"
                value={String(rbacData.summary.totalStaff)}
                detail={`${rbacData.summary.activeStaff} active, ${rbacData.summary.inactiveStaff} inactive`}
                icon={Users}
              />
              <StatCard
                label="MFA / 2FA Adoption"
                value={`${rbacData.summary.mfaAdoptionPct}%`}
                detail={`${rbacData.summary.mfaEnabledCount} secured, ${rbacData.summary.mfaDisabledCount} pending`}
                icon={Lock}
              />
              <StatCard
                label="Active Roles"
                value={String(rbacData.roles.length)}
                detail="Distinct RBAC access levels assigned"
                icon={Shield}
              />
              <StatCard
                label="Departments Covered"
                value={String(rbacData.departments.length)}
                detail="Internal organizational units"
                icon={Briefcase}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Roles Breakdown */}
              <div className="rounded-lg border border-border bg-card p-6 space-y-4">
                <h3 className="text-lg font-semibold">Staff by RBAC Role</h3>
                <div className="space-y-3">
                  {rbacData.roles.map((r: any) => (
                    <div
                      key={r.role}
                      className="flex items-center justify-between py-2 border-b border-border/50 text-sm"
                    >
                      <span className="font-medium uppercase tracking-wide text-xs bg-muted px-2 py-1 rounded">
                        {r.role.replaceAll('_', ' ')}
                      </span>
                      <span className="font-bold">{r.count} staff</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Departments Breakdown */}
              <div className="rounded-lg border border-border bg-card p-6 space-y-4">
                <h3 className="text-lg font-semibold">Staff by Department</h3>
                <div className="space-y-3">
                  {rbacData.departments.map((d: any) => (
                    <div
                      key={d.department}
                      className="flex items-center justify-between py-2 border-b border-border/50 text-sm"
                    >
                      <span className="font-medium uppercase tracking-wide text-xs bg-muted px-2 py-1 rounded">
                        {d.department.replaceAll('_', ' ')}
                      </span>
                      <span className="font-bold">{d.count} staff</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Branch Distribution */}
            <div className="rounded-lg border border-border bg-card p-6 space-y-4">
              <h3 className="text-lg font-semibold">Staff Assignment by Branch</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {rbacData.branchDistribution.map((b: any) => (
                  <div
                    key={b.branchId ?? 'fleet'}
                    className="rounded-md border border-border p-4 bg-muted/20 flex items-center justify-between"
                  >
                    <div>
                      <p className="text-sm font-semibold">{b.branchName}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">Branch Staff</p>
                    </div>
                    <span className="text-lg font-bold bg-primary/10 text-primary px-3 py-1 rounded-md">
                      {b.count}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <p className="text-sm text-destructive">Failed to load RBAC analytics data.</p>
        )}
      </div>
    </div>
  );
};

export default ReportsPage;
