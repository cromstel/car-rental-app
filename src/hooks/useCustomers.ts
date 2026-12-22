import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

export interface CustomerListItem {
  id: string;
  accountType: 'PRIVATE' | 'CORPORATE';
  fullName: string;
  firstName?: string | null;
  lastName?: string | null;
  email: string;
  phone: string;
  verificationStatus: 'PENDING' | 'VERIFIED' | 'REJECTED';
  blacklisted: boolean;
  createdAt: string;
  loyaltyAccount: { tier: string; pointsBalance: number } | null;
  corporateProfile: { companyName: string; approvalStatus: string } | null;
}

export interface CustomerDetail extends CustomerListItem {
  dateOfBirth: string;
  residentialAddress: string;
  ghanaPostGpsCode: string;
  idType: string;
  idNumber: string;
  licenseNumber: string;
  licenseExpiry: string;
  blacklistReason: string | null;
  verificationRecords: {
    id: string;
    documentType: string;
    provider: string;
    result: string;
    status: string;
    createdAt: string;
  }[];
  bookings: {
    id: string;
    startDate: string;
    endDate: string;
    status: string;
    totalGhs: number;
    vehicle: { make: string; model: string; plateNumber: string };
  }[];
  loyaltyAccount: {
    tier: string;
    pointsBalance: number;
    history: { id: string; points: number; reason: string; createdAt: string }[];
  } | null;
}

export function useCustomers(params: {
  q?: string;
  verificationStatus?: string;
  blacklisted?: boolean;
  page?: number;
  pageSize?: number;
}) {
  return useQuery({
    queryKey: ['customers', params],
    queryFn: async () => {
      const search = new URLSearchParams();
      if (params.q) search.set('q', params.q);
      if (params.verificationStatus) search.set('verificationStatus', params.verificationStatus);
      if (params.blacklisted !== undefined) search.set('blacklisted', String(params.blacklisted));
      if (params.page) search.set('page', String(params.page));
      if (params.pageSize) search.set('pageSize', String(params.pageSize));

      const response = await fetch(`/api/customers?${search}`);
      if (!response.ok) throw new Error('Failed to fetch customers');
      return response.json() as Promise<{
        customers: CustomerListItem[];
        total: number;
        page: number;
        pageSize: number;
      }>;
    },
    staleTime: 30 * 1000,
  });
}

export function useCustomerDetail(id: string | null) {
  return useQuery({
    queryKey: ['customer', id],
    queryFn: async () => {
      const response = await fetch(`/api/customers/${id}`);
      if (!response.ok) throw new Error('Failed to fetch customer');
      const data = await response.json();
      return data.customer as CustomerDetail;
    },
    enabled: Boolean(id),
    staleTime: 30 * 1000,
  });
}

export function useToggleBlacklist() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      customerId,
      blacklisted,
      reason,
    }: {
      customerId: string;
      blacklisted: boolean;
      reason?: string;
    }) => {
      const response = await fetch(`/api/customers/${customerId}/blacklist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ blacklisted, reason }),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to update blacklist status');
      }
      return response.json();
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      queryClient.invalidateQueries({ queryKey: ['customer', variables.customerId] });
    },
  });
}

export function useCreateCustomer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: Record<string, unknown>) => {
      const response = await fetch('/api/customers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to create customer');
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customers'] });
    },
  });
}

export function useUpdateCustomer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      customerId,
      data,
    }: {
      customerId: string;
      data: Record<string, unknown>;
    }) => {
      const response = await fetch(`/api/customers/${customerId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to update customer');
      }
      return response.json();
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      queryClient.invalidateQueries({ queryKey: ['customer', variables.customerId] });
    },
  });
}

export function useDeleteCustomer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (customerId: string) => {
      const response = await fetch(`/api/customers/${customerId}`, {
        method: 'DELETE',
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to delete customer');
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customers'] });
    },
  });
}
