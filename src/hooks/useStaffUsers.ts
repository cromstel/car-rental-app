import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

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

export interface CreateStaffUserInput {
  fullName: string;
  email: string;
  role: string;
  department: string;
  branchId?: string;
}

export function useStaffUsers(branchId?: string, department?: string) {
  return useQuery({
    queryKey: ['staffUsers', branchId, department],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (branchId) params.append('branchId', branchId);
      if (department) params.append('department', department);
      const queryString = params.toString();
      const url = queryString ? `/api/users?${queryString}` : '/api/users';
      const response = await fetch(url);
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
