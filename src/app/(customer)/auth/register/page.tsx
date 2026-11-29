import type { Metadata } from 'next';

import { RegistrationForm } from '@/components/forms/RegistrationForm';
import { AuthLayout } from '@/components/auth/AuthLayout';

export const metadata: Metadata = { title: 'Create your account' };

const AuthRegisterPage = () => (
  <AuthLayout formCardClassName="max-w-2xl">
    <h1 className="font-display mb-3 text-2xl font-semibold text-foreground">
      Create your account
    </h1>
    <p className="mb-8 max-w-md text-sm text-muted-foreground">
      We verify every driver&apos;s identity before a booking is confirmed — it only takes a moment
      and keeps everyone on the road safer.
    </p>
    <RegistrationForm />
  </AuthLayout>
);

export default AuthRegisterPage;
