'use client';

import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

import { Badge } from '@/components/ui/badge';
import { Loader2 } from 'lucide-react';
import type { SmileIdDocumentType } from '@/lib/smile-id';

/**
 * Smile ID Document Verification capture flow — consent → selfie/liveness →
 * document photo → direct submission to Smile ID (never through this app's
 * server; only the short-lived token is server-issued).
 *
 * Uses the real Web Components from @smileid/web-sdk (v12), which are
 * Preact custom elements dynamically imported client-side only (they touch
 * `navigator.mediaDevices` and can't run during SSR). Each step's element is
 * created imperatively via `document.createElement` rather than JSX, since
 * these aren't declared in React's JSX.IntrinsicElements.
 *
 * Field/header names below (SmileID-Token, SmileID-Partner-ID,
 * multipart body keys) are confirmed against Smile ID's own OpenAPI spec and
 * API reference, but the full round trip has not been exercised against a
 * live sandbox from this environment (no credentials reachable here) — see
 * TODO-CHECKLIST.md §1 for what still needs one real manual run.
 */

type SmileIdCaptureProps = {
  idType: SmileIdDocumentType;
  fullName: string;
  email: string;
  phone: string;
};

type TokenData = {
  token: string;
  submissionBaseUrl: string;
  partnerId: string;
};

type CapturedImage = { image: string; image_type_id: number };
type CapturePublishDetail = { images: CapturedImage[]; meta?: { version: string } };
type ConsentGrantedDetail = { granted: true; granted_at: string };

const IMAGE_TYPE = {
  SELFIE_BASE64: 2,
  ID_CARD_BASE64: 3,
  LIVENESS_BASE64: 6,
  ID_CARD_BACK_BASE64: 7,
} as const;

type Step = 'loading' | 'consent' | 'selfie' | 'document' | 'submitting' | 'submitted' | 'error';

const splitName = (fullName: string): { givenNames: string; lastName: string } => {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) return { givenNames: parts[0], lastName: parts[0] };
  return { givenNames: parts.slice(0, -1).join(' '), lastName: parts[parts.length - 1] };
};

export const SmileIdCapture: React.FC<SmileIdCaptureProps> = ({
  idType,
  fullName,
  email,
  phone,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState<Step>('loading');
  const [error, setError] = useState<string | null>(null);
  const [tokenData, setTokenData] = useState<TokenData | null>(null);

  const consentRef = useRef<ConsentGrantedDetail | null>(null);
  const selfieRef = useRef<string | null>(null);
  const livenessRef = useRef<string[]>([]);
  const documentFrontRef = useRef<string | null>(null);
  const documentBackRef = useRef<string | null>(null);

  const fail = (message: string) => {
    setError(message);
    setStep('error');
    toast.error(message);
  };

  // Fetch the Smile ID token on mount.
  useEffect(() => {
    const fetchToken = async () => {
      try {
        const response = await fetch('/api/verifications/smile-id/token', { method: 'POST' });
        const data = (await response.json()) as Partial<TokenData> & { error?: string };

        if (!response.ok || !data.token || !data.submissionBaseUrl || !data.partnerId) {
          throw new Error(data.error || 'Failed to get Smile ID token');
        }

        setTokenData({
          token: data.token,
          submissionBaseUrl: data.submissionBaseUrl,
          partnerId: data.partnerId,
        });
        setStep('consent');
      } catch (err) {
        fail(err instanceof Error ? err.message : 'Failed to initialize Smile ID');
      }
    };

    fetchToken();
  }, []);

  const submit = async (data: TokenData) => {
    setStep('submitting');

    if (!consentRef.current || !selfieRef.current || !documentFrontRef.current) {
      fail('Capture incomplete — missing consent, selfie, or document image');
      return;
    }

    const { givenNames, lastName } = splitName(fullName);
    const body = new FormData();
    body.set('selfie_image', selfieRef.current);
    body.set('liveness_images', JSON.stringify(livenessRef.current));
    body.set('document', documentFrontRef.current);
    if (documentBackRef.current) body.set('document_back', documentBackRef.current);
    body.set('id_type', idType);
    body.set(
      'user_details',
      JSON.stringify({
        given_names: givenNames,
        last_name: lastName,
        email,
        phone_number: phone,
      }),
    );
    body.set(
      'consent',
      JSON.stringify({
        granted: true,
        granted_at: consentRef.current.granted_at,
        notice_language: 'EN',
      }),
    );

    try {
      const response = await fetch(`${data.submissionBaseUrl}/v3/document_verification`, {
        method: 'POST',
        headers: {
          'SmileID-Token': data.token,
          'SmileID-Partner-ID': data.partnerId,
        },
        body,
      });

      if (response.status !== 202 && !response.ok) {
        const errorText = await response.text();
        throw new Error(`Smile ID submission failed: ${response.status} ${errorText}`);
      }

      setStep('submitted');
    } catch (err) {
      fail(err instanceof Error ? err.message : 'Submission to Smile ID failed');
    }
  };

  // Mount the Web Component for the current step.
  useEffect(() => {
    if (!containerRef.current) return undefined;
    if (step !== 'consent' && step !== 'selfie' && step !== 'document') return undefined;

    const container = containerRef.current;
    container.innerHTML = '';
    let cancelled = false;

    const onConsentGranted = (event: Event) => {
      const { detail } = event as CustomEvent<ConsentGrantedDetail>;
      consentRef.current = detail;
      setStep('selfie');
    };
    const onConsentDenied = () => {
      fail('Verification requires your consent to proceed.');
    };
    const onSelfiePublish = (event: Event) => {
      const { detail } = event as CustomEvent<CapturePublishDetail>;
      const selfie = detail.images.find((img) => img.image_type_id === IMAGE_TYPE.SELFIE_BASE64);
      const liveness = detail.images.filter(
        (img) => img.image_type_id === IMAGE_TYPE.LIVENESS_BASE64,
      );
      if (!selfie) {
        fail('No selfie image captured');
        return;
      }
      selfieRef.current = selfie.image;
      livenessRef.current = liveness.map((img) => img.image);
      setStep('document');
    };
    const onDocumentPublish = (event: Event) => {
      const { detail } = event as CustomEvent<CapturePublishDetail>;
      const front = detail.images.find((img) => img.image_type_id === IMAGE_TYPE.ID_CARD_BASE64);
      const back = detail.images.find(
        (img) => img.image_type_id === IMAGE_TYPE.ID_CARD_BACK_BASE64,
      );
      if (!front) {
        fail('No document image captured');
        return;
      }
      documentFrontRef.current = front.image;
      documentBackRef.current = back?.image ?? null;
      if (tokenData) submit(tokenData);
    };

    const mount = async () => {
      try {
        if (step === 'consent') {
          await import('@smileid/web-sdk/consent');
          window.addEventListener('smileid-consent.granted', onConsentGranted);
          window.addEventListener('smileid-consent.denied', onConsentDenied);
          if (cancelled) return;
          const el = document.createElement('smileid-consent');
          el.setAttribute('partner-name', 'CIT Car Rentals Africa');
          el.setAttribute('consent-region', 'non-eu');
          container.appendChild(el);
        } else if (step === 'selfie') {
          await import('@smileid/web-sdk/selfie-capture');
          window.addEventListener('selfie-capture-screens.publish', onSelfiePublish);
          if (cancelled) return;
          const el = document.createElement('selfie-capture-screens');
          container.appendChild(el);
        } else if (step === 'document') {
          await import('@smileid/web-sdk/document-capture');
          window.addEventListener('document-capture-screens.publish', onDocumentPublish);
          if (cancelled) return;
          const el = document.createElement('document-capture-screens');
          container.appendChild(el);
        }
      } catch (err) {
        if (!cancelled) fail(err instanceof Error ? err.message : 'Failed to load capture step');
      }
    };

    mount();

    return () => {
      cancelled = true;
      window.removeEventListener('smileid-consent.granted', onConsentGranted);
      window.removeEventListener('smileid-consent.denied', onConsentDenied);
      window.removeEventListener('selfie-capture-screens.publish', onSelfiePublish);
      window.removeEventListener('document-capture-screens.publish', onDocumentPublish);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refs intentionally excluded
  }, [step, tokenData]);

  if (step === 'error') {
    return (
      <div className="space-y-3 rounded-xl border border-border bg-card p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-semibold">Identity Verification</h2>
          <Badge variant="destructive">Error</Badge>
        </div>
        <p className="text-sm text-destructive">{error}</p>
      </div>
    );
  }

  if (step === 'submitted') {
    return (
      <div className="space-y-3 rounded-xl border border-border bg-card p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-semibold">Identity Verification</h2>
          <Badge variant="success">Submitted</Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          Your verification has been submitted. Our team typically reviews submissions within one
          business day. You&rsquo;ll receive an email once the review is complete.
        </p>
      </div>
    );
  }

  if (step === 'loading' || step === 'submitting') {
    return (
      <div className="space-y-3 rounded-xl border border-border bg-card p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-semibold">Identity Verification</h2>
          <Badge variant="warning">{step === 'submitting' ? 'Submitting' : 'Loading'}</Badge>
        </div>
        <div className="flex items-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin" />
          <p className="text-sm text-muted-foreground">
            {step === 'submitting' ? 'Submitting to Smile ID…' : 'Initializing capture flow…'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-xl border border-border bg-card p-5">
      <div className="flex items-center justify-between">
        <h2 className="font-display font-semibold">Identity Verification ({idType})</h2>
        <Badge variant="warning">Pending</Badge>
      </div>
      <div ref={containerRef} className="space-y-3" />
    </div>
  );
};
