'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { staffAuthClient } from '@/lib/auth/client';

/**
 * TOTP enrollment for staff accounts — IMPLEMENT.md §12 (mandatory, never
 * skippable). Two steps: (1) enable 2FA with the account password, which
 * returns a TOTP URI + backup codes; (2) verify one code from the
 * authenticator app to confirm enrollment before it counts as enabled.
 *
 * Renders the otpauth:// URI as copyable text rather than a scanned QR
 * image — a QR code image is worth adding (a small `qrcode` dependency)
 * once this flow is verified end to end; not blocking for now.
 */
export const MfaEnrollmentForm = () => {
  const router = useRouter();
  const [step, setStep] = useState<'password' | 'verify'>('password');
  const [password, setPassword] = useState('');
  const [totpUri, setTotpUri] = useState('');
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleEnable = async () => {
    setSubmitting(true);
    try {
      const { data, error } = await staffAuthClient.twoFactor.enable({ password, method: 'totp' });
      if (error) throw new Error(error.message ?? 'Could not start MFA enrollment');
      // The response type is a `method`-discriminated union regardless of
      // what we requested — passing `method: 'totp'` above doesn't narrow
      // it, so check the discriminant before reading TOTP-only fields.
      if (data.method !== 'totp') {
        throw new Error('Unexpected MFA enrollment response — expected a TOTP setup payload');
      }
      setTotpUri(data.totpURI);
      setBackupCodes(data.backupCodes ?? []);
      setStep('verify');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not start MFA enrollment');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerify = async () => {
    setSubmitting(true);
    try {
      const { error } = await staffAuthClient.twoFactor.verifyTotp({ code });
      if (error) throw new Error(error.message ?? 'Invalid code');
      toast.success("MFA enabled — you're all set.");
      router.push('/admin');
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Invalid code');
    } finally {
      setSubmitting(false);
    }
  };

  if (step === 'password') {
    return (
      <div className="flex w-full max-w-sm flex-col gap-4">
        <Label htmlFor="mfa-password">Confirm your password to continue</Label>
        <Input
          id="mfa-password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <Button onClick={handleEnable} disabled={submitting || !password} size="lg">
          {submitting ? 'Starting…' : 'Continue'}
        </Button>
      </div>
    );
  }

  return (
    <div className="flex w-full max-w-sm flex-col gap-4">
      <div className="rounded-md border border-border bg-muted p-3 text-xs break-all">
        {totpUri}
      </div>
      <p className="text-xs text-muted-foreground">
        Add this to your authenticator app (Google Authenticator, Authy, 1Password, etc.), then
        enter the 6-digit code it shows.
      </p>
      {backupCodes.length > 0 && (
        <div className="rounded-md border border-border bg-muted p-3 text-xs">
          <p className="mb-1 font-medium">Backup codes — save these somewhere safe:</p>
          <p className="font-mono">{backupCodes.join('  ')}</p>
        </div>
      )}
      <Label htmlFor="mfa-code">6-digit code</Label>
      <Input id="mfa-code" value={code} onChange={(e) => setCode(e.target.value)} maxLength={6} />
      <Button onClick={handleVerify} disabled={submitting || code.length !== 6} size="lg">
        {submitting ? 'Verifying…' : 'Verify and finish'}
      </Button>
    </div>
  );
};
