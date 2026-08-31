import { useQuery } from '@tanstack/react-query';

export interface ReportsData {
  period: { from: string; to: string };
  revenue: { directGhs: number; invoicedGhs: number; totalGhs: number };
  utilization: {
    fleetSize: number;
    bookedCount: number;
    availableCount: number;
    utilizationPct: number;
  };
  overdueReturns: number;
  verification: { verifiedCount: number; rejectedCount: number; rejectionRatePct: number };
  taxCollected: { vatGhs: number; nhilGhs: number; getfundGhs: number; totalGhs: number };
  outstandingInvoices: { count: number; totalGhs: number };
  loyaltyRedemption: { count: number; pointsRedeemed: number };
}

export function useReports(params: { from?: string; to?: string } = {}) {
  return useQuery({
    queryKey: ['reports', params],
    queryFn: async () => {
      const search = new URLSearchParams();
      if (params.from) search.set('from', params.from);
      if (params.to) search.set('to', params.to);
      const response = await fetch(`/api/reports?${search}`);
      if (!response.ok) throw new Error('Failed to fetch reports');
      return response.json() as Promise<ReportsData>;
    },
    staleTime: 60 * 1000,
  });
}
