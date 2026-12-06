import type { Metadata } from 'next';
import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';

import { LoginForm } from '@/components/auth/LoginForm';
import { AuthLayout } from '@/components/auth/AuthLayout';

export const metadata: Metadata = { title: 'Staff sign in' };

const AdminLoginPage = () => (
  <AuthLayout noBrandPanel formCardClassName="max-w-md">
    <div className="text-center mb-8">
      <h1 className="font-display mb-2 text-2xl font-semibold text-foreground">
        Staff &amp; Admin Portal
      </h1>
      <p className="text-sm text-muted-foreground max-w-sm mx-auto">
        Secure internal gateway. Accounts are provisioned by administrators with mandatory
        two-factor authentication.
      </p>
    </div>

    <LoginForm realm="staff" />
  </AuthLayout>
);

export default AdminLoginPage;
