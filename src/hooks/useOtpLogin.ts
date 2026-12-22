import { useMutation } from '@tanstack/react-query';

import { customerAuthClient } from '@/lib/auth/client';

/** Passwordless OTP login — PRD §6.1: "Passwordless OTP login option
 * (customers only — not internal `User` accounts)." Two steps: send a
 * code to the email on file, then sign in with it. Never wired into
 * lib/auth/staff.ts, which always requires password + MFA. */
export const useSendSignInOtp = () =>
  useMutation({
    mutationFn: async (email: string) => {
      const { data, error } = await (customerAuthClient as any).emailOtp.sendVerificationOtp({
        email,
        type: 'sign-in',
      });
      if (error) throw new Error(error.message ?? 'Could not send the sign-in code');
      return data;
    },
  });

export const useSignInWithOtp = () =>
  useMutation({
    mutationFn: async ({ email, otp }: { email: string; otp: string }) => {
      const { data, error } = await (customerAuthClient as any).signIn.emailOtp({ email, otp });
      if (error) throw new Error(error.message ?? 'Invalid or expired code');
      return data;
    },
  });
