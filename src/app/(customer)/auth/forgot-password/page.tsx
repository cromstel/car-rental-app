'use client';

import { useState } from 'react';
import Link from 'next/link';
import { standardSchemaResolver as zodResolver } from '@hookform/resolvers/standard-schema';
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

export const dynamic = 'force-dynamic';

const forgotPasswordSchema = z.object({ email: z.string().email() });

/** Request a password-reset link — PRD §6.1. Always shows the same
 * confirmation regardless of whether the email matched an account
 * (Better Auth itself doesn't reveal that, so this can't either without
 * turning "forgot password" into an account-enumeration oracle). */
const ForgotPasswordPage = () => {
  const [sent, setSent] = useState(false);
  const forgotPassword = useForgotPassword();

  const form = useForm<z.infer<typeof forgotPasswordSchema>>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = form.handleSubmit(async ({ email }) => {
    await forgotPassword.mutateAsync(email).catch(() => undefined);
    setSent(true);
  });

  return (
    <AuthLayout>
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
                <Button
                  type="submit"
                  disabled={forgotPassword.isPending}
                  className="w-full bg-gold text-ink hover:bg-gold/90 h-12 text-base font-medium rounded-xl shadow-lg transition-all"
                >
                  {forgotPassword.isPending ? 'Sending link...' : 'Send reset link'}
                </Button>
              </form>
            </Form>
            <div className="mt-6 text-center">
              <Link href="/login" className="text-sm font-medium text-accent hover:underline">
                Back to sign in
              </Link>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="success"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className="rounded-2xl border border-border/60 bg-card p-6 text-center shadow-sm"
          >
            <h2 className="font-display mb-2 text-xl font-semibold text-foreground">
              Check your email
            </h2>
            <p className="mb-6 text-sm text-muted-foreground">
              If an account exists with that email, we have sent instructions to reset your password.
            </p>
            <Button asChild className="w-full bg-gold text-ink hover:bg-gold/90">
              <Link href="/login">Return to sign in</Link>
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </AuthLayout>
  );
};

export default ForgotPasswordPage;
