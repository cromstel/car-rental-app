import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

export type Department = {
  id: string;
  name: string;
  code: string;
  description?: string;
  branchId: string;
  managerId?: string | null;
  active: boolean;
  branch?: { id: string; name: string };
  manager?: { id: string; fullName: string; email: string } | null;
  _count?: { staff: number };
};

export const useDepartments = (branchId?: string) =>
  useQuery({
    queryKey: ['departments', branchId],
    queryFn: async () => {
      const url = branchId ? `/api/departments?branchId=${branchId}` : '/api/departments';
      const res = await fetch(url);
      if (!res.ok) throw new Error('Failed to fetch departments');
      const data = await res.json();
      return data.departments as Department[];
    },
  });

export const useCreateDepartment = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      name: string;
      code: string;
      description?: string;
      branchId: string;
      managerId?: string | null;
    }) => {
      const res = await fetch('/api/departments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create department');
      return data.department;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['departments'] });
    },
  });
};

export const useUpdateDepartment = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      ...input
    }: {
      id: string;
      name?: string;
      code?: string;
      description?: string;
      branchId?: string;
      managerId?: string | null;
      active?: boolean;
    }) => {
      const res = await fetch(`/api/departments/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update department');
      return data.department;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['departments'] });
    },
  });
};

export const useDeleteDepartment = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/departments/${id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete department');
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['departments'] });
    },
  });
};
