'use client';

import { useState } from 'react';
import { toast } from 'sonner';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { LogoIcon } from '@/components/ui/LogoIcon';
import { SmileIdCapture } from '@/components/verification/smile-id-capture';
import type { SmileIdDocumentType } from '@/lib/smile-id';
import {
  useMyVerification,
  useSendPhoneOtp,
  useUploadDocument,
  useVerifyPhoneOtp,
} from '@/hooks/useVerification';

const STATUS_VARIANT: Record<string, 'success' | 'warning' | 'destructive'> = {
  VERIFIED: 'success',
  PENDING: 'warning',
  REJECTED: 'destructive',
};

const PhoneVerificationCard = ({
  phone,
  phoneVerified,
}: {
  phone: string;
  phoneVerified: boolean;
}) => {
  const [code, setCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const sendOtp = useSendPhoneOtp();
  const verifyOtp = useVerifyPhoneOtp();

  const handleSend = async () => {
    try {
      await sendOtp.mutateAsync();
      setCodeSent(true);
      toast.success(`Code sent to ${phone}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to send code');
    }
  };

  const handleVerify = async () => {
    try {
      await verifyOtp.mutateAsync(code);
      toast.success('Phone number verified');
      setCode('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Verification failed');
    }
  };

  if (phoneVerified) {
    return (
      <div className="rounded-xl border border-border bg-card p-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display font-semibold">Phone number</h2>
            <p className="text-sm text-muted-foreground">{phone}</p>
          </div>
          <Badge variant="success">Verified</Badge>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-xl border border-border bg-card p-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display font-semibold">Phone number</h2>
          <p className="text-sm text-muted-foreground">{phone}</p>
        </div>
        <Badge variant="warning">Not verified</Badge>
      </div>

      {!codeSent ? (
        <Button onClick={handleSend} disabled={sendOtp.isPending} size="sm">
          {sendOtp.isPending ? 'Sending...' : 'Send verification code'}
        </Button>
      ) : (
        <div className="flex items-end gap-2">
          <div className="flex-1">
            <Label htmlFor="otp-code">Enter the 6-digit code</Label>
            <Input
              id="otp-code"
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="000000"
              maxLength={6}
            />
          </div>
          <Button
            onClick={handleVerify}
            disabled={verifyOtp.isPending || code.length !== 6}
            size="sm"
          >
            {verifyOtp.isPending ? 'Verifying...' : 'Verify'}
          </Button>
          <Button variant="outline" onClick={handleSend} disabled={sendOtp.isPending} size="sm">
            Resend
          </Button>
        </div>
      )}
    </div>
  );
};

const DocumentUploadCard = ({
  documentType,
  label,
  currentUrl,
}: {
  documentType: 'ID' | 'LICENSE';
  label: string;
  currentUrl: string | null;
}) => {
  const upload = useUploadDocument();

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    try {
      await upload.mutateAsync({ documentType, file });
      toast.success(`${label} uploaded`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      input.value = '';
    }
  };

  return (
    <div className="space-y-3 rounded-xl border border-border bg-card p-5">
      <div className="flex items-center justify-between">
        <h2 className="font-display font-semibold">{label}</h2>
        <Badge variant={currentUrl ? 'success' : 'warning'}>
          {currentUrl ? 'Uploaded' : 'Not uploaded'}
        </Badge>
      </div>
      <div>
        <Label htmlFor={`upload-${documentType}`}>
          {currentUrl ? 'Replace file' : 'Upload a clear photo or scan'}
        </Label>
        <Input
          id={`upload-${documentType}`}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/heic"
          onChange={handleFileChange}
          disabled={upload.isPending}
        />
      </div>
    </div>
  );
};

/**
 * Customer verification centre — PRD §6.1: phone OTP verification and ID/
 * licence document upload, plus the overall Pending → Verified/Rejected
 * status. Email verification has no action here — Better Auth's own link
 * flow handles that (lib/auth/customer.ts's emailVerification hook) —
 * this just reflects its current state.
 */
const VerifyPage = () => {
  const { data, isLoading, error } = useMyVerification();

  if (isLoading) {
    return (
      <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-2xl flex-col items-center px-4 py-12">
        <p className="text-muted-foreground">Loading...</p>
      </main>
    );
  }

  if (error || !data) {
    return (
      <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-2xl flex-col items-center px-4 py-12">
        <p className="text-destructive">
          {error instanceof Error ? error.message : 'Could not load your verification status'}
        </p>
      </main>
    );
  }

  const { customer } = data;

  return (
    <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-2xl flex-col px-4 py-12">
      <div className="mb-8 flex flex-col items-center text-center">
        <LogoIcon size={40} className="mb-4" />
        <h1 className="font-display mb-1 text-2xl font-semibold text-foreground">
          Complete your verification
        </h1>
        <p className="max-w-md text-sm text-muted-foreground">
          We verify every driver before a booking is confirmed. Overall status:{' '}
          <Badge variant={STATUS_VARIANT[customer.verificationStatus]}>
            {customer.verificationStatus}
          </Badge>
        </p>
      </div>

      <div className="space-y-4">
        <div className="rounded-xl border border-border bg-card p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display font-semibold">Email address</h2>
              <p className="text-sm text-muted-foreground">{customer.email}</p>
            </div>
            <Badge variant={customer.emailVerified ? 'success' : 'warning'}>
              {customer.emailVerified ? 'Verified' : 'Check your inbox'}
            </Badge>
          </div>
        </div>

        <PhoneVerificationCard phone={customer.phone} phoneVerified={customer.phoneVerified} />

        <SmileIdCapture
          idType={(customer.idType as SmileIdDocumentType) || 'GHANA_CARD'}
          fullName={customer.fullName}
          email={customer.email}
          phone={customer.phone}
        />

        <DocumentUploadCard
          documentType="LICENSE"
          label="Driver's licence"
          currentUrl={customer.licenseDocumentUrl}
        />
      </div>

      <p className="mt-6 text-center text-xs text-muted-foreground">
        Once everything above is complete, our team reviews your documents — usually within one
        business day.
      </p>
    </main>
  );
};

export default VerifyPage;
