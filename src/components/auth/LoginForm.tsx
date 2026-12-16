'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'motion/react';
import { Mail, Lock, Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';

import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { useCustomerLogin, useStaffLogin } from '@/hooks/useLogin';
import { loginSchema, type LoginInput } from '@/types/customer';

/** Login — PRD §6.1. Shared between the customer and staff realms; only
 * which mutation/redirect it uses differs, since both are plain
 * email+password against their own Better Auth instance. */
export const LoginForm = ({ realm }: { realm: 'customer' | 'staff' }) => {
  const router = useRouter();
  const customerLogin = useCustomerLogin();
  const staffLogin = useStaffLogin();
  const mutation = realm === 'customer' ? customerLogin : staffLogin;

  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  const form = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await mutation.mutateAsync({
        ...values,
        rememberMe,
      } as any);
      router.push(realm === 'customer' ? '/search' : '/admin');
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Login failed');
    }
  });

  return (
    <Form {...form}>
      <motion.form
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        onSubmit={onSubmit}
        className="flex w-full max-w-sm flex-col gap-5"
      >
        <AnimatePresence mode="wait">
          <motion.div
            key="email"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          >
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{realm === 'staff' ? 'Staff Email Address' : 'Email'}</FormLabel>
                  <div className="relative flex items-center">
                    {realm === 'staff' && (
                      <Mail className="absolute left-3.5 h-4 w-4 text-muted-foreground pointer-events-none" />
                    )}
                    <FormControl>
                      <Input
                        type="email"
                        autoComplete="email"
                        placeholder={realm === 'staff' ? 'Staff Email Address' : 'name@example.com'}
                        className={realm === 'staff' ? 'pl-10 h-11' : ''}
                        {...field}
                      />
                    </FormControl>
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />
          </motion.div>
        </AnimatePresence>

        <AnimatePresence mode="wait">
          <motion.div
            key="password"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.3, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
          >
            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem>
                  <div className="flex items-center justify-between">
                    <FormLabel>Password</FormLabel>
                    {realm === 'customer' && (
                      <Link
                        href="/auth/forgot-password"
                        className="text-xs text-muted-foreground underline-offset-4 hover:underline transition-colors"
                      >
                        Forgot password?
                      </Link>
                    )}
                  </div>
                  <div className="relative flex items-center">
                    {realm === 'staff' && (
                      <Lock className="absolute left-3.5 h-4 w-4 text-muted-foreground pointer-events-none" />
                    )}
                    <FormControl>
                      <Input
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        placeholder={realm === 'staff' ? 'Password' : '••••••••••••'}
                        className={`${realm === 'staff' ? 'pl-10 ' : ''}pr-10 h-11`}
                        {...field}
                      />
                    </FormControl>
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3.5 text-muted-foreground hover:text-foreground focus:outline-none transition-colors"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />
          </motion.div>
        </AnimatePresence>

        {/* Remember me checkbox */}
        <div className="flex items-center text-sm">
          <label
            htmlFor="remember"
            className="flex items-center gap-2.5 cursor-pointer select-none text-muted-foreground hover:text-foreground transition-colors"
          >
            <input
              id="remember"
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              name="remember"
              className="h-4 w-4 rounded border-border text-primary accent-primary focus:ring-primary/40 cursor-pointer"
            />
            <span>Remember me</span>
          </label>
        </div>

        <AnimatePresence mode="wait">
          <motion.button
            key="submit"
            type="submit"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.3, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
            disabled={mutation.isPending}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            className="w-full bg-gold text-ink hover:bg-gold/90 font-semibold h-12"
          >
            {mutation.isPending ? 'Signing in…' : 'Sign in'}
          </motion.button>
        </AnimatePresence>
      </motion.form>
    </Form>
  );
};
