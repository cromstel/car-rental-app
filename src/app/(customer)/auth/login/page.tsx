'use client';

export const dynamic = 'force-dynamic';

import Link from 'next/link';
import { useState } from 'react';
import { motion } from 'motion/react';

import { LoginForm } from '@/components/auth/LoginForm';
import { OtpLoginForm } from '@/components/auth/OtpLoginForm';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AuthLayout } from '@/components/auth/AuthLayout';

const AuthLoginPage = () => {
  const [mode, setMode] = useState<'password' | 'otp'>('password');

  return (
    <AuthLayout formCardClassName="max-w-md !py-4 sm:!py-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      >
        <Tabs
          value={mode}
          onValueChange={(value) => setMode(value as 'password' | 'otp')}
          className="w-full"
        >
          <TabsList
            className="grid w-full grid-cols-2 mb-6"
            role="tablist"
            aria-label="Sign-in method"
          >
            <TabsTrigger value="password" role="tab" aria-selected={mode === 'password'}>
              Password
            </TabsTrigger>
            <TabsTrigger value="otp" role="tab" aria-selected={mode === 'otp'}>
              Email code
            </TabsTrigger>
          </TabsList>
          <TabsContent
            value="password"
            className="mt-2"
            role="tabpanel"
            aria-labelledby="password-tab"
          >
            <LoginForm realm="customer" />
          </TabsContent>
          <TabsContent value="otp" className="mt-2" role="tabpanel" aria-labelledby="otp-tab">
            <OtpLoginForm />
          </TabsContent>
        </Tabs>

        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className="mt-6 text-center text-sm text-muted-foreground"
        >
          New to CIT Car Rentals?{' '}
          <Link
            href="/auth/register"
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            Create an account
          </Link>
        </motion.p>
      </motion.div>
    </AuthLayout>
  );
};

export default AuthLoginPage;
