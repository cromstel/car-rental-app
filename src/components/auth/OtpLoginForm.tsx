'use client';

import { useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'motion/react';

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
  const [error, setError] = useState(false);
  const sendOtp = useSendSignInOtp();
  const signIn = useSignInWithOtp();

  // Resend countdown timer
  useEffect(() => {
    let timer: NodeJS.Timeout | undefined;
    if (resendCooldown > 0) {
      timer = setInterval(() => {
        setResendCooldown((prev) => prev - 1);
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [resendCooldown]);

  const handleSend = async () => {
    setError(false);
    try {
      await sendOtp.mutateAsync(email);
      setCodeSent(true);
      setResendCooldown(60);
      toast.success(`Code sent to ${email}`);
    } catch (sendError) {
      toast.error(sendError instanceof Error ? sendError.message : 'Could not send the code');
    }
  };

  const handleVerify = async (): Promise<void> => {
    try {
      await signIn.mutateAsync({ email, otp });
      router.push('/search');
      router.refresh();
    } catch (verifyError) {
      setError(true);
      toast.error(verifyError instanceof Error ? verifyError.message : 'Sign-in failed');
    }
  };

  return (
    <div className="flex w-full max-w-sm flex-col gap-4">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      >
        <Label htmlFor="otp-email" className="block mb-2">
          Email
        </Label>
        <Input
          id="otp-email"
          type="email"
          autoComplete="email"
          placeholder="name@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          disabled={codeSent}
        />
      </motion.div>

      <AnimatePresence mode="wait">
        {!codeSent ? (
          <motion.button
            key="send"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            onClick={handleSend}
            disabled={sendOtp.isPending || !email}
            className="w-full"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            {sendOtp.isPending ? 'Sending…' : 'Send sign-in code'}
          </motion.button>
        ) : (
          <motion.div
            key="verify"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.4, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col gap-4"
          >
            <Label className="block mb-2">Enter the 6-digit code</Label>
            <OtpInput
              value={otp}
              onChange={setOtp}
              disabled={signIn.isPending}
              autoFocus
              aria-label="One-time passcode"
              error={error}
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
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
