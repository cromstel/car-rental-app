import { useMutation } from '@tanstack/react-query';

import { customerAuthClient, staffAuthClient } from '@/lib/auth/client';
import type { LoginInput } from '@/types/customer';

export const useCustomerLogin = () =>
  useMutation({
    mutationFn: async (input: LoginInput) => {
      const { data, error } = await customerAuthClient.signIn.email({
        email: input.email,
        password: input.password,
      });
      if (error) throw new Error(error.message ?? 'Login failed');
      return data;
    },
  });

export const useStaffLogin = () =>
  useMutation({
    mutationFn: async (input: LoginInput) => {
      const { data, error } = await staffAuthClient.signIn.email({
        email: input.email,
        password: input.password,
      });
      if (error) throw new Error(error.message ?? 'Login failed');
      return data;
    },
  });
