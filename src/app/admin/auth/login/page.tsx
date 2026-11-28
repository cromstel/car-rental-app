import type { Metadata } from 'next';

import { LoginForm } from '@/components/auth/LoginForm';
import { LogoIcon } from '@/components/ui/LogoIcon';
import { AuthLayout } from '@/components/auth/AuthLayout';

export const metadata: Metadata = { title: 'Staff sign in' };

const AdminLoginPage = () => (
  <AuthLayout noBrandPanel>
    <div className="text-center mb-8">
      <LogoIcon size={40} className="mx-auto mb-4" />
      <h1 className="font-display mb-1 text-2xl font-semibold text-foreground">
        Staff sign in
      </h1>
      <p className="text-sm text-muted-foreground">
        Accounts are provisioned by an Administrator — this is not a self-service signup.
      </p>
    </div>
    <LoginForm realm="staff" />
  </AuthLayout>
);

export default AdminLoginPage;
