'use client';

import { useReports } from '@/hooks/useReports';
import { ghs } from '@/lib/format';
import { useQuery } from '@tanstack/react-query';
import {
  Shield,
  Users,
  Building2,
  Briefcase,
  Lock,
  TrendingUp,
  DollarSign,
  Activity,
  BarChart2,
  PieChart as PieIcon,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

type RoleStat = { role: string; count: number };
type DeptStat = { department: string; count: number };

const StatCard = ({
  label,
  value,
  detail,
  icon: Icon,
}: {
  label: string;
  value: string;
  detail?: string;
  icon?: LucideIcon;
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
 * Admin Dashboard & Operations Analytics — enhanced with visual performance graphs,
 * progress bars, and operational breakdown indicators.
 */
const AdminDashboardAnalyticsPage = () => {
  const { data, isLoading, error } = useReports();
  const { data: rbacData, isLoading: rbacLoading } = useQuery({
    queryKey: ['rbac-analytics'],
    queryFn: fetchRbacAnalytics,
  });

  if (error) {
    return (
      <div className="p-4">
        <p className="text-destructive">Error loading dashboard analytics: {error.message}</p>
      </div>
    );
  }

  if (isLoading || !data) {
    return <p className="text-muted-foreground">Loading operations dashboard...</p>;
  }

  const maxRoleCount =
    rbacData?.roles?.reduce((max: number, r: RoleStat) => Math.max(max, r.count), 1) || 1;
  const maxDeptCount =
    rbacData?.departments?.reduce((max: number, d: DeptStat) => Math.max(max, d.count), 1) || 1;

  const totalRevenue = data.revenue.totalGhs || 1;
  const directPct = Math.round((data.revenue.directGhs / totalRevenue) * 100);
  const invoicedPct = Math.round((data.revenue.invoicedGhs / totalRevenue) * 100);

  const fleetSize = data.utilization.fleetSize || 1;
  const bookedPct = Math.round((data.utilization.bookedCount / fleetSize) * 100);
  const availablePct = Math.round((data.utilization.availableCount / fleetSize) * 100);

  return (
    <div className="space-y-10 pb-12">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Operations & Performance Analytics</h1>
        <p className="mt-2 text-muted-foreground">
          Visual operational analytics, financial performance metrics, fleet utilization breakdown,
          and RBAC security compliance.
        </p>
      </div>

      {/* Key Metrics Overview */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Revenue"
          value={ghs(data.revenue.totalGhs)}
          detail={`${ghs(data.revenue.directGhs)} direct · ${ghs(data.revenue.invoicedGhs)} invoiced`}
          icon={DollarSign}
        />
        <StatCard
          label="Fleet Utilization"
          value={`${data.utilization.utilizationPct}%`}
          detail={`${data.utilization.bookedCount} booked / ${data.utilization.fleetSize} total vehicles`}
          icon={Activity}
        />
        <StatCard
          label="Verification Rejection Rate"
          value={`${data.verification.rejectionRatePct}%`}
          detail={`${data.verification.rejectedCount} rejected out of ${data.verification.verifiedCount + data.verification.rejectedCount} decided`}
          icon={Shield}
        />
        <StatCard
          label="MFA Security Adoption"
          value={rbacLoading ? '...' : `${rbacData?.summary.mfaAdoptionPct ?? 0}%`}
          detail={
            rbacLoading ? 'Loading...' : `${rbacData?.summary.mfaEnabledCount ?? 0} staff secured`
          }
          icon={Lock}
        />
      </div>

      {/* Visual Performance Graphs / Progress Bars Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Revenue Distribution Graph */}
        <div className="rounded-lg border border-border bg-card p-6 space-y-5 shadow-xs">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold flex items-center gap-2">
              <BarChart2 className="h-5 w-5 text-primary" /> Revenue Breakdown Visual
            </h3>
            <span className="text-xs font-semibold px-2.5 py-1 bg-primary/10 text-primary rounded-full">
              {ghs(data.revenue.totalGhs)} Total
            </span>
          </div>

          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-sm mb-1.5 font-medium">
                <span className="text-muted-foreground flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-emerald-500 inline-block" /> Direct
                  Payments
                </span>
                <span>
                  {ghs(data.revenue.directGhs)} ({directPct}%)
                </span>
              </div>
              <div className="h-3 w-full bg-muted rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 transition-all duration-500 rounded-full"
                  style={{ width: `${directPct}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-sm mb-1.5 font-medium">
                <span className="text-muted-foreground flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-blue-500 inline-block" /> Corporate
                  Invoiced
                </span>
                <span>
                  {ghs(data.revenue.invoicedGhs)} ({invoicedPct}%)
                </span>
              </div>
              <div className="h-3 w-full bg-muted rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-500 transition-all duration-500 rounded-full"
                  style={{ width: `${invoicedPct}%` }}
                />
              </div>
            </div>

            <div className="pt-2 border-t border-border/40 grid grid-cols-2 gap-4 text-xs text-muted-foreground">
              <div>
                Tax Collected:{' '}
                <strong className="text-foreground">{ghs(data.taxCollected.totalGhs)}</strong>
              </div>
              <div>
                Outstanding:{' '}
                <strong className="text-destructive">
                  {ghs(data.outstandingInvoices.totalGhs)}
                </strong>
              </div>
            </div>
          </div>
        </div>

        {/* Fleet Utilization Graph */}
        <div className="rounded-lg border border-border bg-card p-6 space-y-5 shadow-xs">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold flex items-center gap-2">
              <PieIcon className="h-5 w-5 text-primary" /> Fleet Status Distribution
            </h3>
            <span className="text-xs font-semibold px-2.5 py-1 bg-primary/10 text-primary rounded-full">
              {data.utilization.fleetSize} Total Fleet
            </span>
          </div>

          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-sm mb-1.5 font-medium">
                <span className="text-muted-foreground flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-indigo-600 inline-block" /> Booked /
                  Active Rentals
                </span>
                <span>
                  {data.utilization.bookedCount} vehicles ({bookedPct}%)
                </span>
              </div>
              <div className="h-3 w-full bg-muted rounded-full overflow-hidden">
                <div
                  className="h-full bg-indigo-600 transition-all duration-500 rounded-full"
                  style={{ width: `${bookedPct}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-sm mb-1.5 font-medium">
                <span className="text-muted-foreground flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-emerald-600 inline-block" /> Available
                  for Booking
                </span>
                <span>
                  {data.utilization.availableCount} vehicles ({availablePct}%)
                </span>
              </div>
              <div className="h-3 w-full bg-muted rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-600 transition-all duration-500 rounded-full"
                  style={{ width: `${availablePct}%` }}
                />
              </div>
            </div>

            <div className="pt-2 border-t border-border/40 grid grid-cols-2 gap-4 text-xs text-muted-foreground">
              <div>
                Utilization Rate:{' '}
                <strong className="text-foreground">{data.utilization.utilizationPct}%</strong>
              </div>
              <div>
                Overdue Returns: <strong className="text-destructive">{data.overdueReturns}</strong>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Operational Breakdown Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <div className="rounded-lg border border-border bg-card p-6 space-y-4">
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-primary" /> Financial Overview
          </h3>
          <div className="space-y-3 text-sm">
            <div className="flex justify-between py-2 border-b border-border/50">
              <span className="text-muted-foreground">Direct Payments</span>
              <span className="font-bold">{ghs(data.revenue.directGhs)}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-border/50">
              <span className="text-muted-foreground">Corporate Invoices</span>
              <span className="font-bold">{ghs(data.revenue.invoicedGhs)}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-border/50">
              <span className="text-muted-foreground">Tax Collected (VAT/NHIL/GETF)</span>
              <span className="font-bold">{ghs(data.taxCollected.totalGhs)}</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-muted-foreground">Outstanding Invoices</span>
              <span className="font-bold text-destructive">
                {ghs(data.outstandingInvoices.totalGhs)}
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-border bg-card p-6 space-y-4">
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <Activity className="h-5 w-5 text-primary" /> Fleet & Rentals Status
          </h3>
          <div className="space-y-3 text-sm">
            <div className="flex justify-between py-2 border-b border-border/50">
              <span className="text-muted-foreground">Total Fleet Size</span>
              <span className="font-bold">{data.utilization.fleetSize} vehicles</span>
            </div>
            <div className="flex justify-between py-2 border-b border-border/50">
              <span className="text-muted-foreground">Currently Booked</span>
              <span className="font-bold text-primary">{data.utilization.bookedCount}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-border/50">
              <span className="text-muted-foreground">Available for Rent</span>
              <span className="font-bold text-emerald-600">{data.utilization.availableCount}</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-muted-foreground">Overdue Returns</span>
              <span className="font-bold text-destructive">{data.overdueReturns} rentals</span>
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-border bg-card p-6 space-y-4">
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <Users className="h-5 w-5 text-primary" /> Staff & RBAC Summary
          </h3>
          {rbacLoading ? (
            <p className="text-sm text-muted-foreground">Loading staff metrics...</p>
          ) : rbacData ? (
            <div className="space-y-3 text-sm">
              <div className="flex justify-between py-2 border-b border-border/50">
                <span className="text-muted-foreground">Total Staff Accounts</span>
                <span className="font-bold">{rbacData.summary.totalStaff}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-border/50">
                <span className="text-muted-foreground">Active Staff</span>
                <span className="font-bold text-emerald-600">{rbacData.summary.activeStaff}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-border/50">
                <span className="text-muted-foreground">Assigned Roles</span>
                <span className="font-bold">{rbacData.roles.length} tiers</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-muted-foreground">Departments</span>
                <span className="font-bold">{rbacData.departments.length} units</span>
              </div>
            </div>
          ) : (
            <p className="text-sm text-destructive">Failed to load staff metrics.</p>
          )}
        </div>
      </div>

      {/* Role & Department Performance Visuals */}
      <div className="space-y-6 pt-6 border-t border-border">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Role & Department Performance</h2>
          <p className="mt-1 text-muted-foreground">
            Visual distribution of staff permissions and operational workload across roles and
            departments.
          </p>
        </div>

        {rbacLoading ? (
          <p className="text-sm text-muted-foreground">Loading RBAC details...</p>
        ) : rbacData ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Roles Graph Breakdown */}
            <div className="rounded-lg border border-border bg-card p-6 space-y-4 shadow-xs">
              <h3 className="text-lg font-semibold">Staff Count by Role</h3>
              <div className="space-y-3">
                {rbacData.roles.map((r: RoleStat) => {
                  const pct = Math.round((r.count / maxRoleCount) * 100);
                  return (
                    <div key={r.role} className="space-y-1">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium uppercase tracking-wide text-xs bg-muted px-2 py-0.5 rounded">
                          {r.role.replaceAll('_', ' ')}
                        </span>
                        <span className="font-bold">{r.count} staff</span>
                      </div>
                      <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
                        <div
                          className="h-full bg-primary rounded-full transition-all duration-500"
                          style={{ width: `${Math.max(pct, 5)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Departments Graph Breakdown */}
            <div className="rounded-lg border border-border bg-card p-6 space-y-4 shadow-xs">
              <h3 className="text-lg font-semibold">Staff Count by Department</h3>
              <div className="space-y-3">
                {rbacData.departments.map((d: DeptStat) => {
                  const pct = Math.round((d.count / maxDeptCount) * 100);
                  return (
                    <div key={d.department} className="space-y-1">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium uppercase tracking-wide text-xs bg-muted px-2 py-0.5 rounded">
                          {d.department.replaceAll('_', ' ')}
                        </span>
                        <span className="font-bold">{d.count} staff</span>
                      </div>
                      <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
                        <div
                          className="h-full bg-indigo-500 rounded-full transition-all duration-500"
                          style={{ width: `${Math.max(pct, 5)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};

export default AdminDashboardAnalyticsPage;
