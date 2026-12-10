import type { Metadata } from 'next';

import { RegistrationForm } from '@/components/forms/RegistrationForm';
import { AuthLayout } from '@/components/auth/AuthLayout';

export const metadata: Metadata = { title: 'Create your account' };

const AuthRegisterPage = () => (
  <AuthLayout noBrandPanel formCardClassName="max-w-2xl !my-auto !py-6">
    <div className="text-center sm:text-left mb-4">
      <h1 className="font-display mb-1 text-xl sm:text-2xl font-semibold text-foreground">
        Create your account
      </h1>
      <p className="max-w-lg text-xs sm:text-sm text-muted-foreground">
        We verify every driver&apos;s identity before a booking is confirmed — it only takes a moment
        and keeps everyone on the road safer.
      </p>
    </div>
    <RegistrationForm />
  </AuthLayout>
);

export default AuthRegisterPage;
