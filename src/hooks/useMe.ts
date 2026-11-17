import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

/**
 * Customer profile types mirroring the API response from /api/customers/me
 */
export type MeResponse = {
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
};

const fetchMe = async (): Promise<{ customer: MeResponse }> => {
  const response = await fetch('/api/customers/me');
  if (!response.ok) {
    if (response.status === 401) throw new Error('Please sign in to see your profile.');
    throw new Error('Could not load your profile');
  }
  return response.json();
};

/**
 * The signed-in customer's own profile and verification state
 */
export const useMe = () =>
  useQuery({
    queryKey: ['me'],
    queryFn: fetchMe,
    staleTime: 30 * 1000,
  });

/**
 * Phone verification - send OTP
 */
export const useSendPhoneOtp = () =>
  useMutation({
    mutationFn: () =>
      fetch('/api/customers/me/phone/send-otp', { method: 'POST' }).then((r) => {
        if (!r.ok) throw new Error('Failed to send OTP');
        return r.json();
      }),
  });

/**
 * Phone verification - verify OTP
 */
export const useVerifyPhoneOtp = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (code: string) =>
      fetch('/api/customers/me/phone/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      }).then((r) => {
        if (!r.ok) throw new Error('Failed to verify OTP');
        return r.json();
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['me'] }),
  });
};
