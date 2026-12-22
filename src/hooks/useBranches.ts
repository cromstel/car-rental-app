import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { BranchInput } from '@/types/branch';

export type Branch = BranchInput & { id: string; createdAt: string; updatedAt: string };

const fetchBranches = async (): Promise<{ branches: Branch[]; total: number }> => {
  const response = await fetch('/api/branches?page=1&pageSize=100');
  if (!response.ok) throw new Error('Failed to load branches');
  return response.json();
};

// Branch/vehicle-type-style reference data changes rarely — IMPLEMENT.md
// §10 calls for a longer staleTime on exactly this kind of list versus
// live booking/GPS data.
export const useBranches = () =>
  useQuery({
    queryKey: ['branches'],
    queryFn: fetchBranches,
    staleTime: 5 * 60 * 1000,
  });

export const useCreateBranch = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: BranchInput) => {
      const response = await fetch('/api/branches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: unknown };
        throw new Error(typeof body.error === 'string' ? body.error : 'Failed to create branch');
      }
      return response.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['branches'] }),
  });
};

export const useUpdateBranch = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...input }: Partial<BranchInput> & { id: string }) => {
      const response = await fetch(`/api/branches/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: unknown };
        throw new Error(typeof body.error === 'string' ? body.error : 'Failed to update branch');
      }
      return response.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['branches'] }),
  });
};
