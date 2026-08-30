import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

export interface MyVerificationState {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  emailVerified: boolean;
  phoneVerified: boolean;
  verificationStatus: 'PENDING' | 'VERIFIED' | 'REJECTED';
  idType: string;
  idDocumentUrl: string | null;
  licenseDocumentUrl: string | null;
  licenseExpiry: string;
}

const fetchMyVerification = async (): Promise<{ customer: MyVerificationState }> => {
  const response = await fetch('/api/customers/me');
  if (!response.ok) {
    if (response.status === 401) throw new Error('Please sign in.');
    throw new Error('Could not load your verification status');
  }
  return response.json();
};

export const useMyVerification = () =>
  useQuery({ queryKey: ['my-verification'], queryFn: fetchMyVerification, staleTime: 15 * 1000 });

export const useSendPhoneOtp = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const response = await fetch('/api/customers/me/phone/send-otp', { method: 'POST' });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to send verification code');
      }
      return response.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['my-verification'] }),
  });
};

export const useVerifyPhoneOtp = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (code: string) => {
      const response = await fetch('/api/customers/me/phone/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Verification failed');
      }
      return response.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['my-verification'] }),
  });
};

export const useUploadDocument = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ documentType, file }: { documentType: 'ID' | 'LICENSE'; file: File }) => {
      const formData = new FormData();
      formData.append('documentType', documentType);
      formData.append('document', file);
      const response = await fetch('/api/customers/me/documents', {
        method: 'POST',
        body: formData,
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to upload document');
      }
      return response.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['my-verification'] }),
  });
};
