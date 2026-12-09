'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { LogoIcon } from '@/components/ui/LogoIcon';
import { PasswordStrengthMeter } from '@/components/auth/PasswordStrengthMeter';
import { useResetPassword } from '@/hooks/usePasswordReset';
import { passwordSchema } from '@/types/common';

const resetPasswordSchema = z.object({ newPassword: passwordSchema });

/** Consume the reset link — PRD §6.1. Better Auth appends `?token=...` to
 * the `redirectTo` URL configured in useForgotPassword; a missing or
 * already-used token surfaces as a clean error from resetPassword itself
 * rather than this page trying to pre-validate it. */
const ResetPasswordForm = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token');
  const resetPassword = useResetPassword();

  const form = useForm({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { newPassword: '' },
  });

  const onSubmit = form.handleSubmit(async ({ newPassword }) => {
    if (!token) {
      toast.error('This reset link is missing its token — request a new one.');
      return;
    }
    try {
      await resetPassword.mutateAsync({ newPassword, token });
      toast.success('Password updated — sign in with your new password.');
      router.push('/auth/login');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not reset your password');
    }
  });

  if (!token) {
    return (
      <p className="rounded-md border border-destructive/40 bg-destructive/10 p-4 text-center text-sm">
        This link is missing its reset token. Request a new one from the{' '}
        <a href="/forgot-password" className="underline">
          forgot password
        </a>{' '}
        page.
      </p>
    );
  }

  return (
    <Form {...form}>
      <form onSubmit={onSubmit} className="flex w-full flex-col gap-4">
        <FormField
          control={form.control}
          name="newPassword"
          render={({ field }) => (
            <FormItem>
              <FormLabel>New password</FormLabel>
              <FormControl>
                <Input type="password" autoComplete="new-password" {...field} />
              </FormControl>
              <PasswordStrengthMeter password={field.value} />
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit" size="lg" disabled={resetPassword.isPending}>
          {resetPassword.isPending ? 'Updating...' : 'Update password'}
        </Button>
      </form>
    </Form>
  );
};

const ResetPasswordPage = () => (
  <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-md flex-col items-center px-4 py-16">
    <LogoIcon size={40} className="mb-4" />
    <h1 className="font-display mb-8 text-center text-2xl font-semibold text-foreground">
      Choose a new password
    </h1>
    <Suspense fallback={<p className="text-sm text-muted-foreground">Loading...</p>}>
      <ResetPasswordForm />
    </Suspense>
  </main>
);

export default ResetPasswordPage;
