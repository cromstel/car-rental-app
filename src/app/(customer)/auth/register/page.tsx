import type { Metadata } from 'next';

import { RegistrationForm } from '@/components/forms/RegistrationForm';
import { LogoIcon } from '@/components/ui/LogoIcon';

export const metadata: Metadata = { title: 'Create your account' };

const AuthRegisterPage = () => (
  <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-4xl flex-col items-center px-4 py-12">
    <LogoIcon size={40} className="mb-4" />
    <h1 className="font-display mb-1 text-center text-2xl font-semibold text-foreground">
      Create your account
    </h1>
    <p className="mb-8 max-w-md text-center text-sm text-muted-foreground">
      We verify every driver&apos;s identity before a booking is confirmed — it only takes a moment
      and keeps everyone on the road safer.
    </p>
    <RegistrationForm />
  </main>
);

export default AuthRegisterPage;
