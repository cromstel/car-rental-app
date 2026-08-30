import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

export interface VerificationRecordEntry {
  id: string;
  documentType: string;
  provider: string;
  result: string;
  status: string;
  createdAt: string;
}

export interface PendingVerificationCustomer {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  accountType: 'INDIVIDUAL' | 'CORPORATE';
  emailVerified: boolean;
  phoneVerified: boolean;
  idType: string;
  idNumber: string;
  idDocumentUrl: string | null;
  licenseNumber: string;
  licenseExpiry: string;
  licenseDocumentUrl: string | null;
  createdAt: string;
  verificationRecords: VerificationRecordEntry[];
}

export function useVerificationQueue(readyOnly: boolean = true) {
  return useQuery({
    queryKey: ['verificationQueue', readyOnly],
    queryFn: async () => {
      const response = await fetch(`/api/verifications?readyOnly=${readyOnly}`);
      if (!response.ok) throw new Error('Failed to fetch verification queue');
      return response.json() as Promise<{ customers: PendingVerificationCustomer[] }>;
    },
    staleTime: 30 * 1000,
  });
}

export function useDecideVerification() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      customerId,
      status,
      note,
    }: {
      customerId: string;
      status: 'VERIFIED' | 'REJECTED';
      note: string;
    }) => {
      const response = await fetch(`/api/verifications/${customerId}/decide`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, note }),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to record decision');
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['verificationQueue'] });
    },
  });
}
