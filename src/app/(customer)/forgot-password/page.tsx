'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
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
import { useForgotPassword } from '@/hooks/usePasswordReset';

const forgotPasswordSchema = z.object({ email: z.string().email() });

/** Request a password-reset link — PRD §6.1. Always shows the same
 * confirmation regardless of whether the email matched an account
 * (Better Auth itself doesn't reveal that, so this can't either without
 * turning "forgot password" into an account-enumeration oracle). */
const ForgotPasswordPage = () => {
  const [sent, setSent] = useState(false);
  const forgotPassword = useForgotPassword();

  const form = useForm({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = form.handleSubmit(async ({ email }) => {
    await forgotPassword.mutateAsync(email).catch(() => undefined);
    setSent(true);
  });

  return (
    <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-md flex-col items-center px-4 py-16">
      <LogoIcon size={40} className="mb-4" />
      <h1 className="font-display mb-2 text-center text-2xl font-semibold text-foreground">
        Reset your password
      </h1>
      <p className="mb-8 max-w-sm text-center text-sm text-muted-foreground">
        Enter the email on your account and we&rsquo;ll send a link to reset your password.
      </p>

      {sent ? (
        <p className="rounded-md border border-border bg-card p-4 text-center text-sm">
          If an account exists for that email, a reset link is on its way. It expires in 15
          minutes.
        </p>
      ) : (
        <Form {...form}>
          <form onSubmit={onSubmit} className="flex w-full flex-col gap-4">
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl>
                    <Input type="email" autoComplete="email" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button type="submit" size="lg" disabled={forgotPassword.isPending}>
              {forgotPassword.isPending ? 'Sending…' : 'Send reset link'}
            </Button>
          </form>
        </Form>
      )}
    </main>
  );
};

export default ForgotPasswordPage;
