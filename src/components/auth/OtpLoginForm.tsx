'use client';

import { useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useSendSignInOtp, useSignInWithOtp } from '@/hooks/useOtpLogin';
import { OtpInput } from '@/components/auth/OtpInput';

/** Passwordless sign-in — PRD §6.1, customers only. A sibling to
 * LoginForm's password path rather than a mode of it, since the two
 * share almost nothing beyond "collect an email." */
export const OtpLoginForm = () => {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const sendOtp = useSendSignInOtp();
  const signIn = useSignInWithOtp();

  // Resend countdown timer
  useEffect(() => {
    if (resendCooldown > 0) {
      const timer = setInterval(() => {
        setResendCooldown((prev) => prev - 1);
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [resendCooldown]);

  const handleSend = async () => {
    try {
      await sendOtp.mutateAsync(email);
      setCodeSent(true);
      setResendCooldown(60);
      toast.success(`Code sent to ${email}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not send the code');
    }
  };

  const handleVerify = async () => {
    try {
      await signIn.mutateAsync({ email, otp });
      router.push('/search');
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Sign-in failed');
    }
  };

  return (
    <div className="flex w-full max-w-sm flex-col gap-4">
      <div>
        <Label htmlFor="otp-email">Email</Label>
        <Input
          id="otp-email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          disabled={codeSent}
        />
      </div>

      {!codeSent ? (
        <Button type="button" size="lg" onClick={handleSend} disabled={sendOtp.isPending || !email}>
          {sendOtp.isPending ? 'Sending…' : 'Send sign-in code'}
        </Button>
      ) : (
        <>
          <Label htmlFor="otp-code" className="block mb-2">
            Enter the 6-digit code
          </Label>
          <OtpInput
            id="otp-code"
            value={otp}
            onChange={setOtp}
            disabled={signIn.isPending}
            autoFocus
            aria-label="One-time passcode"
          />
          <div className="flex items-center justify-between mt-4">
            <Button
              type="button"
              size="lg"
              onClick={handleVerify}
              disabled={signIn.isPending || otp.length !== 6}
            >
              {signIn.isPending ? 'Signing in…' : 'Sign in'}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={handleSend}
              disabled={sendOtp.isPending || resendCooldown > 0}
            >
              {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend code'}
            </Button>
          </div>
        </>
      )}
    </div>
  );
};
