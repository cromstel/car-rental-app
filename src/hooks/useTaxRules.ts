import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

export type TaxRule = {
  id: string;
  name: string;
  ratePct: string;
  active: boolean;
  declaredAt: string | null;
  declaredBy: { id: string; fullName: string } | null;
  updatedAt: string;
};

const fetchTaxRules = async (): Promise<{ taxRules: TaxRule[] }> => {
  const response = await fetch('/api/tax-rules');
  if (!response.ok) throw new Error('Failed to load tax rules');
  return response.json();
};

export const useTaxRules = () =>
  useQuery({ queryKey: ['tax-rules'], queryFn: fetchTaxRules, staleTime: 60 * 1000 });

export const useCreateTaxRule = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { name: string; ratePct: number; active?: boolean }) => {
      const response = await fetch('/api/tax-rules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: any };
        const msg = typeof body.error === 'string' ? body.error : 'Failed to create tax rule';
        throw new Error(msg);
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tax-rules'] });
      queryClient.invalidateQueries({ queryKey: ['pricing-audit'] });
    },
  });
};

export const useUpdateTaxRule = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...input }: { id: string; active?: boolean; ratePct?: number }) => {
      const response = await fetch(`/api/tax-rules/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: unknown };
        throw new Error(typeof body.error === 'string' ? body.error : 'Failed to update tax rule');
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tax-rules'] });
      queryClient.invalidateQueries({ queryKey: ['pricing-audit'] });
    },
  });
};

export const useDeleteTaxRule = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await fetch(`/api/tax-rules/${id}`, {
        method: 'DELETE',
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: unknown };
        throw new Error(typeof body.error === 'string' ? body.error : 'Failed to delete tax rule');
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tax-rules'] });
      queryClient.invalidateQueries({ queryKey: ['pricing-audit'] });
    },
  });
};
