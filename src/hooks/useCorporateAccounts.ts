import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

export interface CorporateAccount {
  id: string;
  fullName: string;
  email: string;
  createdAt: string;
  corporateProfile: {
    companyName: string;
    tin: string;
    approvalStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
    creditLimitGhs: number;
    paymentTermsDays: number;
    onTimePaymentStreak: number;
    invoiceSuspended: boolean;
    lastReviewedAt: string | null;
  };
}

interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  pages: number;
}

export function useCorporateAccounts(status?: string, page: number = 1, limit: number = 20) {
  return useQuery({
    queryKey: ['corporateAccounts', status, page, limit],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        ...(status && { status }),
      });
      const response = await fetch(`/api/corporate-accounts?${params}`);
      if (!response.ok) throw new Error('Failed to fetch corporate accounts');
      return response.json() as Promise<{
        accounts: CorporateAccount[];
        pagination: PaginationMeta;
      }>;
    },
    staleTime: 30 * 1000,
  });
}

export function useApproveCorporateAccount() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      customerId,
      creditLimitGhs,
      paymentTermsDays,
    }: {
      customerId: string;
      creditLimitGhs?: number;
      paymentTermsDays?: number;
    }) => {
      const response = await fetch(`/api/corporate-accounts/${customerId}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ creditLimitGhs, paymentTermsDays }),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to approve account');
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['corporateAccounts'] });
    },
  });
}

export function useRejectCorporateAccount() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ customerId, reason }: { customerId: string; reason: string }) => {
      const response = await fetch(`/api/corporate-accounts/${customerId}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason }),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to reject account');
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['corporateAccounts'] });
    },
  });
}
