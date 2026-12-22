import { useMutation } from '@tanstack/react-query';

import { staffAuthClient } from '@/lib/auth/client';

/** Change password while signed in — used first by the seeded demo admin
 * (admin@citcar-rentals.com) to move off the shared demo password, and
 * by any staff member afterward. Better Auth's core `changePassword`
 * endpoint re-verifies `currentPassword` server-side before writing the
 * new one — this route never trusts "I'm already signed in" alone. */
export const useChangeStaffPassword = () =>
  useMutation({
    mutationFn: async ({
      currentPassword,
      newPassword,
    }: {
      currentPassword: string;
      newPassword: string;
    }) => {
      const { data, error } = await (staffAuthClient as any).changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions: true,
      });
      if (error) throw new Error(error.message ?? 'Could not change your password');
      return data;
    },
  });
