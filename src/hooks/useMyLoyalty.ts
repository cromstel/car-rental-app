import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

/**
 * Loyalty types mirroring the API response from /api/customers/me/loyalty
 */
export type LoyaltyAccount = {
  pointsBalance: number;
  tier: string;
};

export type LoyaltyLedgerEntry = {
  id: string;
  points: number;
  reason: string;
  createdAt: string;
};

export type MyLoyaltyResponse = {
  loyalty: LoyaltyAccount;
  history: LoyaltyLedgerEntry[];
  total: number;
  page: number;
  pageSize: number;
};

const fetchMyLoyalty = async (params?: {
  page?: number;
  pageSize?: number;
}): Promise<MyLoyaltyResponse> => {
  const search = new URLSearchParams();
  if (params?.page) search.set('page', String(params.page));
  if (params?.pageSize) search.set('pageSize', String(params.pageSize));
  search.set('page', String(params?.page ?? 1));
  search.set('pageSize', String(params?.pageSize ?? 50));

  const response = await fetch(`/api/customers/me/loyalty?${search.toString()}`);
  if (!response.ok) {
    if (response.status === 401) throw new Error('Please sign in to see your loyalty account.');
    throw new Error('Could not load your loyalty account');
  }
  return response.json();
};

/**
 * A customer's own loyalty account — the API scopes this to the session's
 * customer id, so there is no id to pass and none to tamper with.
 * Provisions the account on first read (returns 0 balance if no row exists).
 */
export const useMyLoyalty = (params?: { page?: number; pageSize?: number }) =>
  useQuery({
    queryKey: ['my-loyalty', params?.page, params?.pageSize],
    queryFn: () => fetchMyLoyalty(params),
    staleTime: 30 * 1000,
  });
