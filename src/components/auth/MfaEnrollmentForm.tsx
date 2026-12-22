'use client';

import { useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';
import { toast } from 'sonner';
import QRCode from 'qrcode';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { staffAuthClient } from '@/lib/auth/client';
import { OtpInput } from '@/components/auth/OtpInput';

/**
 * TOTP enrollment for staff accounts — allows enabling 2FA in the dashboard.
 * Two steps: (1) enable 2FA with the account password, which returns a TOTP URI
 * + backup codes and QR code rendering; (2) verify one code from the
 * authenticator app to confirm enrollment.
 */
export const MfaEnrollmentForm = () => {
  const router = useRouter();
  const [step, setStep] = useState<'password' | 'verify'>('password');
  const [password, setPassword] = useState('');
  const [totpUri, setTotpUri] = useState('');
  const [qrCodeUrl, setQrCodeUrl] = useState('');
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (totpUri) {
      QRCode.toDataURL(totpUri, { width: 220, margin: 2 }, (err, url) => {
        if (!err && url) {
          setQrCodeUrl(url);
        }
      });
    }
  }, [totpUri]);

  const handleEnable = async () => {
    setSubmitting(true);
    try {
      const { data, error } = await staffAuthClient.twoFactor.enable({ password, method: 'totp' });
      if (error) throw new Error(error.message ?? 'Could not start MFA enrollment');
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
      router.push('/admin/account');
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Invalid code');
    } finally {
      setSubmitting(false);
    }
  };

  const copyToClipboard = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copied`);
    } catch {
      toast.error('Failed to copy');
    }
  };

  const copyAllBackupCodes = () => {
    copyToClipboard(backupCodes.join('\n'), 'All backup codes');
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
          autoComplete="current-password"
        />
        <Button onClick={handleEnable} disabled={submitting || !password} size="lg">
          {submitting ? 'Starting…' : 'Continue'}
        </Button>
      </div>
    );
  }

  return (
    <div className="flex w-full max-w-sm flex-col gap-6">
      <div>
        <Label className="block mb-2 text-sm font-medium">Scan QR Code</Label>
        {qrCodeUrl && (
          <div className="flex justify-center p-3 rounded-lg border border-border bg-white mb-3 shadow-sm">
            <img src={qrCodeUrl} alt="Scan QR Code with Authenticator App" className="w-48 h-48" />
          </div>
        )}
        <details className="text-xs text-muted-foreground mt-2">
          <summary className="cursor-pointer font-medium hover:text-foreground">
            Or view setup key (TOTP URI)
          </summary>
          <div className="relative rounded-md border border-border bg-muted p-3 mt-2">
            <code className="block text-xs font-mono break-all text-ink">{totpUri}</code>
            <Button
              variant="ghost"
              size="sm"
              className="absolute top-2 right-2 text-xs"
              onClick={() => copyToClipboard(totpUri, 'TOTP URI')}
            >
              Copy
            </Button>
          </div>
        </details>
        <p className="mt-2 text-xs text-muted-foreground">
          Scan this QR code with your authenticator app (Google Authenticator, Authy, 1Password,
          etc.), then enter the 6-digit code below.
        </p>
      </div>

      {backupCodes.length > 0 && (
        <div className="rounded-md border border-border bg-muted p-4">
          <div className="flex items-center justify-between mb-3">
            <p className="font-medium text-sm">Backup codes — save these somewhere safe</p>
            <Button variant="ghost" size="sm" onClick={copyAllBackupCodes}>
              Copy all
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs font-mono">
            {backupCodes.map((backupCode, index) => (
              <div
                key={backupCode}
                className="flex items-center justify-between p-2 rounded bg-card border border-border"
              >
                <code>{backupCode}</code>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 p-0"
                  onClick={() => copyToClipboard(backupCode, 'Backup code')}
                  aria-label={`Copy backup code ${index + 1}`}
                >
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    aria-hidden="true"
                  >
                    <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                  </svg>
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div>
        <Label className="block mb-2">6-digit code from your authenticator app</Label>
        <OtpInput
          value={code}
          onChange={setCode}
          disabled={submitting}
          autoFocus
          aria-label="Authenticator code"
        />
      </div>

      <Button onClick={handleVerify} disabled={submitting || code.length !== 6} size="lg">
        {submitting ? 'Verifying…' : 'Verify and finish'}
      </Button>
    </div>
  );
};
