'use client';

import Link from 'next/link';
import { useState } from 'react';
import { motion } from 'motion/react';

import { LoginForm } from '@/components/auth/LoginForm';
import { OtpLoginForm } from '@/components/auth/OtpLoginForm';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AuthLayout } from '@/components/auth/AuthLayout';

export const dynamic = 'force-dynamic';

function AuthLoginPage() {
  const [mode, setMode] = useState<'password' | 'otp'>('password');

  return (
    <AuthLayout formCardClassName="max-w-md !py-4 sm:!py-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="space-y-4"
      >
        <div className="text-center space-y-1.5 mb-2">
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
            Welcome back
          </h1>
          <p className="text-sm text-muted-foreground">
            Sign in to manage your bookings and track your fleet in real time.
          </p>
        </div>

        <Tabs value={mode} onValueChange={(v) => setMode(v as 'password' | 'otp')} className="w-full">
          <TabsList className="grid w-full grid-cols-2 mb-4 h-11 bg-muted/60 p-1 rounded-xl">
            <TabsTrigger value="password" className="rounded-lg text-sm font-medium">
              Password
            </TabsTrigger>
            <TabsTrigger value="otp" className="rounded-lg text-sm font-medium">
              One-Time Code (OTP)
            </TabsTrigger>
          </TabsList>
          <TabsContent value="password" className="mt-0">
            <LoginForm realm="customer" />
          </TabsContent>
          <TabsContent value="otp" className="mt-0">
            <OtpLoginForm realm="customer" />
          </TabsContent>
        </Tabs>

        <div className="text-center pt-2 text-sm text-muted-foreground">
          Don&apos;t have an account?{' '}
          <Link href="/register" className="font-medium text-accent hover:underline">
            Create account
          </Link>
        </div>
      </motion.div>
    </AuthLayout>
  );
}

export default AuthLoginPage;
