import { useMutation } from '@tanstack/react-query';
import { customerAuthClient, staffAuthClient } from '@/lib/auth/client';
import { type LoginInput } from '@/types/customer';

export const useCustomerLogin = () =>
  useMutation({
    mutationFn: async (values: LoginInput & { rememberMe?: boolean }) => {
      const { data, error } = await customerAuthClient.signIn.email({
        email: values.email,
        password: values.password,
        rememberMe: values.rememberMe,
      });
      if (error) throw new Error(error.message ?? 'Login failed');
      return data;
    },
  });

export const useStaffLogin = () =>
  useMutation({
    mutationFn: async (values: LoginInput & { rememberMe?: boolean }) => {
      const { data, error } = await staffAuthClient.signIn.email({
        email: values.email,
        password: values.password,
        rememberMe: values.rememberMe,
      });
      if (error) throw new Error(error.message ?? 'Login failed');
      return data;
    },
  });
