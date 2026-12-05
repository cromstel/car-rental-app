import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

export type DiscountTier = {
  id: string;
  vehicleTypeId: string;
  vehicleTypeName: string;
  minDays: number;
  discountPct: string;
};

export type DiscountTierCreateInput = {
  vehicleTypeId: string;
  minDays: number;
  discountPct: number;
};

export type DiscountTierUpdateInput = {
  minDays?: number;
  discountPct?: number;
  vehicleTypeId?: string;
};

const errorMessage = async (response: Response, fallback: string): Promise<string> => {
  const body = (await response.json().catch(() => ({}))) as { error?: unknown };
  if (typeof body.error === 'string') return body.error;
  return fallback;
};

const fetchDiscountTiers = async (vehicleTypeId?: string): Promise<{ tiers: DiscountTier[] }> => {
  const params = new URLSearchParams({ page: '1', pageSize: '100' });
  if (vehicleTypeId) params.set('vehicleTypeId', vehicleTypeId);
  const response = await fetch(`/api/discount-tiers?${params.toString()}`);
  if (!response.ok) throw new Error('Failed to load discount tiers');
  return response.json();
};

/** Discount tiers — PRD §4/§6.4. Reference data, long staleTime, same
 * treatment as useVehicleTypes (IMPLEMENT.md §10). */
export const useDiscountTiers = (vehicleTypeId?: string) =>
  useQuery({
    queryKey: ['discount-tiers', vehicleTypeId ?? 'all'],
    queryFn: () => fetchDiscountTiers(vehicleTypeId),
    staleTime: 5 * 60 * 1000,
  });

export const useCreateDiscountTier = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: DiscountTierCreateInput) => {
      const response = await fetch('/api/discount-tiers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      if (!response.ok) {
        throw new Error(await errorMessage(response, 'Failed to add the discount tier'));
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['discount-tiers'] });
      // A tier change writes audit rows — keep the history panel honest.
      queryClient.invalidateQueries({ queryKey: ['pricing-audit'] });
      // The vehicle-type screen shows a tier count per type.
      queryClient.invalidateQueries({ queryKey: ['vehicle-types'] });
    },
  });
};

export const useUpdateDiscountTier = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...input }: DiscountTierUpdateInput & { id: string }) => {
      const response = await fetch(`/api/discount-tiers/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      if (!response.ok) {
        throw new Error(await errorMessage(response, 'Failed to update the discount tier'));
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['discount-tiers'] });
      queryClient.invalidateQueries({ queryKey: ['pricing-audit'] });
      queryClient.invalidateQueries({ queryKey: ['vehicle-types'] });
    },
  });
};

export const useDeleteDiscountTier = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await fetch(`/api/discount-tiers/${id}`, { method: 'DELETE' });
      if (!response.ok) {
        throw new Error(await errorMessage(response, 'Failed to remove the discount tier'));
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['discount-tiers'] });
      queryClient.invalidateQueries({ queryKey: ['pricing-audit'] });
      queryClient.invalidateQueries({ queryKey: ['vehicle-types'] });
    },
  });
};
