import type { Metadata } from 'next';

import { getStaffSession } from '@/lib/auth/require-staff-session';
import { redirect } from 'next/navigation';
import { MfaEnrollmentForm } from '@/components/auth/MfaEnrollmentForm';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { StepIndicator } from '@/components/auth/StepIndicator';
import { LogoIcon } from '@/components/ui/LogoIcon';

export const metadata: Metadata = { title: 'Set up multi-factor authentication' };

/**
 * Mandatory, non-skippable MFA enrollment — IMPLEMENT.md §12, GUIDE.md §2:
 * "you'll be asked to enroll an authenticator app on first login. This
 * isn't optional for any internal role." A signed-in staff session lands
 * here and only here until `twoFactorEnabled` is true (see
 * requireStaffSession in lib/auth/require-staff-session.ts, which is what
 * actually enforces this for every other admin route).
 */
const MfaSetupPage = async () => {
  const staff = await getStaffSession();
  if (!staff) redirect('/admin/auth/login');
  if (staff.twoFactorEnabled) redirect('/admin');

  return (
    <AuthLayout noBrandPanel>
      <div className="text-center mb-8">
        <LogoIcon size={56} className="mx-auto mb-6" />
        <h1 className="font-display mb-3 text-2xl font-semibold text-foreground">
          Set up multi-factor authentication
        </h1>
        <p className="text-sm text-muted-foreground max-w-xs mx-auto">
          Required for every staff account before you can continue.
        </p>
      </div>
      <StepIndicator
        steps={[
          { label: 'Password' },
          { label: 'Verify' },
        ]}
        currentStep={0}
      />
      <MfaEnrollmentForm />
    </AuthLayout>
  );
};

export default MfaSetupPage;
