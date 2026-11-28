'use client';

import Link from 'next/link';
import { useState } from 'react';

import { LoginForm } from '@/components/auth/LoginForm';
import { OtpLoginForm } from '@/components/auth/OtpLoginForm';
import { LogoIcon } from '@/components/ui/LogoIcon';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

const AuthLoginPage = () => {
  const [mode, setMode] = useState<'password' | 'otp'>('password');

  return (
    <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-md flex-col items-center px-4 py-16">
      <LogoIcon size={40} className="mb-4" />
      <h1 className="font-display mb-8 text-center text-2xl font-semibold text-foreground">
        Welcome back
      </h1>

      <Tabs
        value={mode}
        onValueChange={(value) => setMode(value as 'password' | 'otp')}
        className="w-full max-w-sm"
      >
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="password">Password</TabsTrigger>
          <TabsTrigger value="otp">Email code</TabsTrigger>
        </TabsList>
        <TabsContent value="password" className="mt-4 flex justify-center">
          <LoginForm realm="customer" />
        </TabsContent>
        <TabsContent value="otp" className="mt-4 flex justify-center">
          <OtpLoginForm />
        </TabsContent>
      </Tabs>

      <p className="mt-6 text-sm text-muted-foreground">
        New to CIT Car Rentals?{' '}
        <Link
          href="/auth/register"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          Create an account
        </Link>
      </p>
    </main>
  );
};

export default AuthLoginPage;
