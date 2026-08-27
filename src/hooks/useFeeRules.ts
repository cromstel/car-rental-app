import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { FeeRuleCode, FeeRuleUnit } from '@/types/fee';

export type FeeRule = {
  id: string;
  code: FeeRuleCode;
  label: string;
  amountGhs: string;
  unit: FeeRuleUnit;
  active: boolean;
  updatedBy: { id: string; fullName: string } | null;
  updatedAt: string;
};

const fetchFeeRules = async (): Promise<{ feeRules: FeeRule[] }> => {
  const response = await fetch('/api/fee-rules');
  if (!response.ok) throw new Error('Failed to load fee rules');
  return response.json();
};

export const useFeeRules = () =>
  useQuery({ queryKey: ['fee-rules'], queryFn: fetchFeeRules, staleTime: 60 * 1000 });

export const useUpdateFeeRule = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...input }: { id: string; amountGhs?: number; active?: boolean }) => {
      const response = await fetch(`/api/fee-rules/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: unknown };
        throw new Error(typeof body.error === 'string' ? body.error : 'Failed to update fee');
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['fee-rules'] });
      queryClient.invalidateQueries({ queryKey: ['pricing-audit'] });
    },
  });
};
