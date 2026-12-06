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

    <div className="mb-6 flex items-center gap-2.5 rounded-xl border border-primary/20 bg-primary/5 p-3.5 text-xs text-foreground">
      <ShieldCheck className="w-4 h-4 text-primary shrink-0" />
      <span>Restricted access: All authentication attempts are logged and monitored.</span>
    </div>

    <LoginForm realm="staff" />

    <div className="mt-8 pt-6 border-t border-border/60 text-center text-sm text-muted-foreground space-y-2">
      <p>
        Not a staff member?{' '}
        <Link
          href="/auth/login"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          Customer portal
        </Link>
      </p>
    </div>
  </AuthLayout>
);

export default AdminLoginPage;
