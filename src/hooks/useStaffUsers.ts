import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { CreateStaffUserInput } from '@/types/user';

/**
 * The create-staff payload is defined ONCE, in src/types/user.ts, as a Zod
 * schema shared by the form (client validation), the API route (server
 * validation) and this hook (transport). This file used to redeclare its
 * own `CreateStaffUserInput` interface with a `fullName` field the API
 * never accepts — the form sends `firstName`/`lastName` — so the two
 * definitions drifted and `mutateAsync(values)` stopped type-checking.
 */
export type { CreateStaffUserInput };

export interface StaffUser {
  id: string;
  fullName: string;
  email: string;
  role: string;
  department: string;
  branchId: string | null;
  branch: { id: string; name: string } | null;
  mfaEnabled: boolean;
  active: boolean;
  createdAt: string;
}

export function useStaffUsers() {
  return useQuery({
    queryKey: ['staffUsers'],
    queryFn: async () => {
      const response = await fetch('/api/users');
      if (!response.ok) throw new Error('Failed to fetch staff users');
      return response.json() as Promise<{ users: StaffUser[] }>;
    },
    staleTime: 30 * 1000,
  });
}

export function useCreateStaffUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateStaffUserInput) => {
      const response = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to create staff account');
      }
      return response.json() as Promise<{
        user: { id: string; fullName: string; email: string; role: string; department: string };
        temporaryPassword: string;
      }>;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staffUsers'] });
    },
  });
}

export function useToggleStaffActive() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (userId: string) => {
      const response = await fetch(`/api/users/${userId}/toggle-active`, { method: 'POST' });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to update account status');
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staffUsers'] });
    },
  });
}
