import type { Metadata } from 'next';

import { LoginForm } from '@/components/auth/LoginForm';
import { LogoIcon } from '@/components/ui/LogoIcon';

export const metadata: Metadata = { title: 'Staff sign in' };

const AdminLoginPage = () => (
  <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-4">
    <LogoIcon size={40} className="mb-4" />
    <h1 className="font-display mb-1 text-center text-2xl font-semibold text-foreground">
      Staff sign in
    </h1>
    <p className="mb-8 text-center text-sm text-muted-foreground">
      Accounts are provisioned by an Administrator — this is not a self-service signup.
    </p>
    <LoginForm realm="staff" />
  </main>
);

export default AdminLoginPage;
