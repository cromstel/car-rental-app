import { useMutation } from '@tanstack/react-query';

import { customerAuthClient } from '@/lib/auth/client';

/** Request a reset link — PRD §6.1: "time-limited, single-use token sent
 * only to the verified email/phone already on file." Better Auth's own
 * `forgetPassword` looks up the account by email and, if one exists,
 * calls `sendResetPassword` (lib/auth/customer.ts) — it does not reveal
 * whether the email matched, so the response here can't either. */
export const useForgotPassword = () =>
  useMutation({
    mutationFn: async (email: string) => {
      const { data, error } = await (customerAuthClient as any).requestPasswordReset({
        email,
        redirectTo: '/reset-password',
      });
      if (error) throw new Error(error.message ?? 'Could not send the reset link');
      return data;
    },
  });

export const useResetPassword = () =>
  useMutation({
    mutationFn: async ({ newPassword, token }: { newPassword: string; token: string }) => {
      const { data, error } = await (customerAuthClient as any).resetPassword({ newPassword, token });
      if (error) throw new Error(error.message ?? 'Could not reset your password');
      return data;
    },
  });
