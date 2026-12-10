'use client';

import Link from 'next/link';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useCustomers } from '@/hooks/useCustomers';

const ALL_STATUSES = '__all__';

const STATUS_BADGE_CLASS: Record<string, string> = {
  VERIFIED: 'bg-green-50 text-green-700',
  REJECTED: 'bg-red-50 text-red-700',
  PENDING: 'bg-yellow-50 text-yellow-700',
};

/**
 * Customer directory — PRD §6.14: "search, verification status, history,
 * blacklist, loyalty tier." This list links to the per-customer detail
 * page (blacklist toggle lives there, not here, since it needs a reason).
 */
const CustomersPage = () => {
  const [q, setQ] = useState('');
  const [verificationStatus, setVerificationStatus] = useState(ALL_STATUSES);
  const [page, setPage] = useState(1);

  const { data, isLoading, error } = useCustomers({
    q: q || undefined,
    verificationStatus: verificationStatus === ALL_STATUSES ? undefined : verificationStatus,
    page,
  });

  if (error) {
    return (
      <div className="p-4">
        <p className="text-red-600">Error loading customers: {error.message}</p>
      </div>
    );
  }

  const customers = data?.customers ?? [];
  const totalPages = data ? Math.ceil(data.total / data.pageSize) : 1;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Customers Management</h1>
          <p className="mt-2 text-muted-foreground">
            Search, verification status, blacklist, loyalty
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Select
            value={verificationStatus}
            onValueChange={(value) => {
              setVerificationStatus(value);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-48">
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_STATUSES}>All statuses</SelectItem>
              <SelectItem value="PENDING">Pending</SelectItem>
              <SelectItem value="VERIFIED">Verified</SelectItem>
              <SelectItem value="REJECTED">Rejected</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {isLoading && <p className="text-muted-foreground">Loading...</p>}

      {!isLoading && customers.length === 0 && (
        <p className="py-8 text-center text-muted-foreground">No customers match this search</p>
      )}

      {!isLoading && customers.length > 0 && (
        <>
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full">
              <thead className="bg-muted/50">
                <tr>
                  <th className="px-4 py-3 text-left text-sm font-medium">Name</th>
                  <th className="px-4 py-3 text-left text-sm font-medium">Contact</th>
                  <th className="px-4 py-3 text-left text-sm font-medium">Type</th>
                  <th className="px-4 py-3 text-left text-sm font-medium">Verification</th>
                  <th className="px-4 py-3 text-left text-sm font-medium">Loyalty</th>
                  <th className="px-4 py-3 text-left text-sm font-medium">Status</th>
                  <th className="px-4 py-3 text-right text-sm font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((customer) => (
                  <tr key={customer.id} className="border-t border-border hover:bg-muted/30">
                    <td className="px-4 py-3 text-sm font-medium">{customer.fullName}</td>
                    <td className="px-4 py-3 text-sm">
                      <div>{customer.email}</div>
                      <div className="text-xs text-muted-foreground">{customer.phone}</div>
                    </td>
                    <td className="px-4 py-3 text-sm">{customer.accountType}</td>
                    <td className="px-4 py-3 text-sm">
                      <span
                        className={`inline-block rounded px-2 py-1 text-xs font-medium ${STATUS_BADGE_CLASS[customer.verificationStatus] ?? ''}`}
                      >
                        {customer.verificationStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm">
                      {customer.loyaltyAccount ? (
                        <div>
                          <span className="font-semibold">{customer.loyaltyAccount.tier}</span>
                          <span className="text-xs text-muted-foreground ml-1">
                            ({customer.loyaltyAccount.pointsBalance} pts)
                          </span>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-sm">
                      {customer.blacklisted ? (
                        <span className="rounded bg-red-100 px-2 py-1 text-xs font-medium text-red-700">
                          Blacklisted
                        </span>
                      ) : (
                        <span className="rounded bg-green-100 px-2 py-1 text-xs font-medium text-green-700">
                          Active
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right text-sm">
                      <Button asChild size="sm" variant="outline">
                        <Link href={`/admin/customers/${customer.id}`}>View</Link>
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Page {page} of {totalPages} ({data?.total} total)
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
              >
                Next
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default CustomersPage;
