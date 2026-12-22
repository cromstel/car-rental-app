'use client';

import Link from 'next/link';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { motion, AnimatePresence } from 'motion/react';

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
import { useForgotPassword } from '@/hooks/usePasswordReset';
import { AuthLayout } from '@/components/auth/AuthLayout';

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
    <AuthLayout noBrandPanel formCardClassName="max-w-md !py-4 sm:!py-4">
      <AnimatePresence mode="wait">
        {!sent ? (
          <motion.div
            key="form"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          >
            <motion.h1
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
              className="font-display mb-3 text-2xl font-semibold text-foreground"
            >
              Reset your password
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
              className="mb-8 max-w-sm text-sm text-muted-foreground"
            >
              Enter the email on your account and we&rsquo;ll send a link to reset your password.
            </motion.p>
            <Form {...form}>
              <form onSubmit={onSubmit} className="flex w-full flex-col gap-4">
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input
                          type="email"
                          autoComplete="email"
                          placeholder="name@example.com"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button type="submit" size="lg" disabled={forgotPassword.isPending}>
                  {forgotPassword.isPending ? 'Sending...' : 'Send reset link'}
                </Button>
              </form>
            </Form>
            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="mt-6 text-center text-sm text-muted-foreground"
            >
              Remember your password?{' '}
              <Link
                href="/auth/login"
                className="font-medium text-primary underline-offset-4 hover:underline"
              >
                Sign in
              </Link>
            </motion.p>
          </motion.div>
        ) : (
          <motion.div
            key="success"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className="text-center"
          >
            <h1 className="font-display mb-3 text-2xl font-semibold text-foreground">
              Check your email
            </h1>
            <p className="mb-6 text-sm text-muted-foreground">
              If an account exists for {form.getValues('email')}, we have sent a password reset
              link.
            </p>
            <Button asChild variant="outline" size="lg">
              <Link href="/auth/login">Return to sign in</Link>
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </AuthLayout>
  );
};

export default ForgotPasswordPage;
