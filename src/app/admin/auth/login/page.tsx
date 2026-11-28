import type { Metadata } from 'next';

import { LoginForm } from '@/components/auth/LoginForm';
import { LogoIcon } from '@/components/ui/LogoIcon';
import { AuthLayout } from '@/components/auth/AuthLayout';

export const metadata: Metadata = { title: 'Staff sign in' };

const AdminLoginPage = () => (
  <AuthLayout noBrandPanel>
    <div className="text-center mb-10">
      <LogoIcon size={56} className="mx-auto mb-6" />
      <h1 className="font-display mb-2 text-2xl font-semibold text-foreground">
        Staff sign in
      </h1>
      <p className="text-sm text-muted-foreground max-w-xs mx-auto">
        Accounts are provisioned by an Administrator — this is not a self-service signup.
      </p>
    </div>
    <LoginForm realm="staff" />
  </AuthLayout>
);

export default AdminLoginPage;
