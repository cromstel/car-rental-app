'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useSendSignInOtp, useSignInWithOtp } from '@/hooks/useOtpLogin';

/** Passwordless sign-in — PRD §6.1, customers only. A sibling to
 * LoginForm's password path rather than a mode of it, since the two
 * share almost nothing beyond "collect an email." */
export const OtpLoginForm = () => {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const sendOtp = useSendSignInOtp();
  const signIn = useSignInWithOtp();

  const handleSend = async () => {
    try {
      await sendOtp.mutateAsync(email);
      setCodeSent(true);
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
          <div>
            <Label htmlFor="otp-code">Enter the 6-digit code</Label>
            <Input
              id="otp-code"
              value={otp}
              onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="000000"
              maxLength={6}
            />
          </div>
          <Button
            type="button"
            size="lg"
            onClick={handleVerify}
            disabled={signIn.isPending || otp.length !== 6}
          >
            {signIn.isPending ? 'Signing in…' : 'Sign in'}
          </Button>
          <Button type="button" variant="outline" onClick={handleSend} disabled={sendOtp.isPending}>
            Resend code
          </Button>
        </>
      )}
    </div>
  );
};
