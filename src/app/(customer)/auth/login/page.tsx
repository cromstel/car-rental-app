'use client';

import Link from 'next/link';
import { useState } from 'react';

import { LoginForm } from '@/components/auth/LoginForm';
import { OtpLoginForm } from '@/components/auth/OtpLoginForm';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AuthLayout } from '@/components/auth/AuthLayout';

const AuthLoginPage = () => {
  const [mode, setMode] = useState<'password' | 'otp'>('password');

  return (
    <AuthLayout>
      <Tabs
        value={mode}
        onValueChange={(value) => setMode(value as 'password' | 'otp')}
        className="w-full"
      >
        <TabsList className="grid w-full grid-cols-2 mb-6" role="tablist" aria-label="Sign-in method">
          <TabsTrigger value="password" role="tab" aria-selected={mode === 'password'}>
            Password
          </TabsTrigger>
          <TabsTrigger value="otp" role="tab" aria-selected={mode === 'otp'}>
            Email code
          </TabsTrigger>
        </TabsList>
        <TabsContent value="password" className="mt-2" role="tabpanel" aria-labelledby="password-tab">
          <LoginForm realm="customer" />
        </TabsContent>
        <TabsContent value="otp" className="mt-2" role="tabpanel" aria-labelledby="otp-tab">
          <OtpLoginForm />
        </TabsContent>
      </Tabs>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        New to CIT Car Rentals?{' '}
        <Link
          href="/auth/register"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          Create an account
        </Link>
      </p>
    </AuthLayout>
  );
};

export default AuthLoginPage;
