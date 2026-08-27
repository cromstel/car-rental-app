import type { Metadata } from 'next';
import Link from 'next/link';

import { LoginForm } from '@/components/auth/LoginForm';
import { LogoIcon } from '@/components/ui/LogoIcon';

export const metadata: Metadata = { title: 'Sign in' };

const LoginPage = () => (
  <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-md flex-col items-center px-4 py-16">
    <LogoIcon size={40} className="mb-4" />
    <h1 className="font-display mb-8 text-center text-2xl font-semibold text-foreground">
      Welcome back
    </h1>
    <LoginForm realm="customer" />
    <p className="mt-6 text-sm text-muted-foreground">
      New to CIT Car Rentals?{' '}
      <Link
        href="/register"
        className="font-medium text-primary underline-offset-4 hover:underline"
      >
        Create an account
      </Link>
    </p>
  </main>
);

export default LoginPage;
