import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, View } from 'react-native';
import {
  CaptureType,
  DocumentType,
  JobType,
  UseSmileIDBuilder,
  type JobSubmissionResponse,
  type UseSmileIDResult,
} from '@smileid/usesmileid';

import { ThemedText } from '@/components/themed-text';
import { apiFetch } from '@/lib/api/client';
import { faceAnalyzer, documentAnalyzer } from '@/lib/smile-id/providers';

const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL;

// The web app serves a real privacy policy at /privacy
// (src/app/(public)/privacy/page.tsx, Data Protection Act 2012 aligned),
// which Smile ID's consent screen requires as a real URL.
const PRIVACY_POLICY_URL = `${API_BASE_URL}/privacy`;

type TokenData = {
  token: string;
  submissionBaseUrl: string;
  partnerId: string;
};

type CustomerProfile = {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  idType: string;
};

const splitName = (fullName: string): { givenNames: string; lastName: string } => {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) return { givenNames: parts[0], lastName: parts[0] };
  return { givenNames: parts.slice(0, -1).join(' '), lastName: parts[parts.length - 1] };
};

/**
 * DocumentType here is capture-frame UI config (orientation, aspect
 * ratio, whether there's a back side) — a different concept from
 * `documentVerificationParams.idType`, the plain server-side string
 * (GHANA_CARD/PASSPORT/VOTERS_ID, matching idTypeSchema in the web repo's
 * src/types/common.ts). No Ghana Card / Voter's ID preset exists in the
 * SDK, so those use the GenericDocument catch-all with sensible defaults.
 */
const documentTypeFor = (idType: string) => {
  if (idType === 'PASSPORT') return DocumentType.Passport;
  return DocumentType.GenericDocument({ displayName: idType.replace('_', ' ') });
};

/**
 * Smile ID Document Verification — mobile. Mirrors the web capture flow's
 * data contract exactly (src/components/verification/smile-id-capture.tsx,
 * web repo): fetches a token from the EXISTING, UNMODIFIED
 * POST /api/verifications/smile-id/token, and the eventual verdict arrives
 * only via the existing webhook route — this screen's onResult is
 * submission-only feedback, never a verdict (confirmed: the SDK's
 * JobSubmissionResponse.status field is "submitted", not a verification
 * result — see @smileid/usesmileid's README).
 */
export const KycScreen = () => {
  const [tokenData, setTokenData] = useState<TokenData | null>(null);
  const [customer, setCustomer] = useState<CustomerProfile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const [tokenRes, meRes] = await Promise.all([
          apiFetch('/api/verifications/smile-id/token', { method: 'POST' }),
          apiFetch('/api/customers/me'),
        ]);

        if (!tokenRes.ok) {
          const body = (await tokenRes.json().catch(() => ({}))) as { error?: string };
          throw new Error(body.error || 'Failed to get verification token');
        }
        if (!meRes.ok) throw new Error('Failed to load your profile');

        const token = (await tokenRes.json()) as TokenData;
        const me = (await meRes.json()) as { customer: CustomerProfile };

        setTokenData(token);
        setCustomer(me.customer);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to initialize verification');
      }
    };

    load();
  }, []);

  const handleResult = (result: UseSmileIDResult<JobSubmissionResponse>) => {
    if (result.status === 'success') {
      // Submission accepted only — NOT the verdict. The webhook
      // (unchanged, shared with web) updates Customer.verificationStatus
      // once Smile ID finishes processing; this screen just confirms the
      // job reached Smile ID.
      setSubmitted(true);
      return;
    }
    if (result.status === 'cancelled') {
      setError('Verification cancelled.');
      return;
    }
    // Handle failure status - check for error property that may exist
    const failureData = result as { status: 'failure'; error?: unknown };
    if (failureData.status === 'failure' && failureData.error) {
      setError(
        failureData.error instanceof Error ? failureData.error.message : 'Verification failed',
      );
    } else {
      setError('Verification failed');
    }
  };

  if (error) {
    return (
      <View style={styles.container}>
        <ThemedText type="title">Identity verification</ThemedText>
        <ThemedText themeColor="destructive">{error}</ThemedText>
      </View>
    );
  }

  if (submitted) {
    return (
      <View style={styles.container}>
        <ThemedText type="title">Submitted</ThemedText>
        <ThemedText>
          Your verification has been submitted. Our team typically reviews submissions within one
          business day. You&rsquo;ll be notified once the review is complete.
        </ThemedText>
      </View>
    );
  }

  if (!tokenData || !customer) {
    return (
      <View style={styles.container}>
        <ActivityIndicator />
      </View>
    );
  }

  const { givenNames, lastName } = splitName(customer.fullName);

  return (
    <UseSmileIDBuilder
      builder={(b) => {
        b.documentVerificationParams = {
          country: 'GH',
          idType: customer.idType,
        };
        b.userDetails = {
          givenNames,
          lastName,
          email: customer.email,
          phoneNumber: customer.phone,
        };

        b.network((n) => {
          n.config((c) => {
            c.jobType = JobType.documentVerification;
            c.token = tokenData.token;
            c.partnerConfig((p) => {
              p.partnerId = tokenData.partnerId;
              // callback_url and country are already bound server-side into
              // the token payload (generateSmileIdToken, src/lib/smile-id) —
              // the SDK's own request-signing binds to the token as issued,
              // so a value set here cannot override what the server bound.
              p.useSandbox = tokenData.submissionBaseUrl.includes('testapi');
            });
          });
        });

        b.ml((m) => {
          m.analyzers((a) => {
            a.forCaptureType(CaptureType.selfie, (face) => face.add(faceAnalyzer));
            a.forCaptureType(CaptureType.document, (doc) => doc.add(documentAnalyzer));
          });
        });

        b.screens((screens) => {
          screens.consent((c) => {
            c.partnerName = 'CIT Car Rentals';
            c.partnerIcon = <Image source={require('../../assets/images/icon.png')} />;
            c.partnerPrivacyPolicyUrl = PRIVACY_POLICY_URL;
          });
          screens.instructions((i) => {
            i.titleEmphasis = customer.idType.replace('_', ' ');
          });
          screens.capture((cap) => {
            cap.captureType = CaptureType.document;
            cap.document((doc) => {
              doc.documentType = documentTypeFor(customer.idType);
              doc.captureBothSides = true;
              doc.allowGalleryUpload = false;
            });
          });
          screens.capture((cap) => {
            cap.captureType = CaptureType.selfie;
            cap.selfie((sel) => {
              sel.enableEnhancedLiveness = true;
            });
          });
          screens.preview((p) => {
            p.allowRetake = true;
          });
          screens.processing();
        });

        b.onResult = handleResult;
      }}
    />
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
});
