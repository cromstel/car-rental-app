/**
 * Smile ID integration — PRD §6.1, IMPLEMENT.md §6/§9. Server-side only
 * (SMILE_ID_API_KEY never reaches the client). Handles Ghana Card,
 * Passport, Voter's ID, and Driver's License verification plus
 * selfie-to-ID liveness/biometric matching.
 *
 * Confirmed vendor (AGENT-INSTRUCTIONS.md §6 — never swap for an
 * alternative). ID/selfie images are sent directly to Smile ID's API and
 * are NOT processed by the Sharp pipeline in lib/image (IMPLEMENT.md §9's
 * explicit exception) — this module never persists raw document bytes
 * itself, only the result.
 */

export type SmileIdDocumentType = 'GHANA_CARD' | 'PASSPORT' | 'VOTERS_ID' | 'DRIVERS_LICENSE';

export type SmileIdVerificationRequest = {
  customerId: string;
  documentType: SmileIdDocumentType;
  documentImageBase64: string;
  selfieImageBase64: string;
};

export type SmileIdVerificationResult = {
  status: 'VERIFIED' | 'REJECTED' | 'PENDING'; // PENDING → routed to the staff manual-review queue
  confidence: number;
  rawResult: string;
};

const getConfig = () => {
  const partnerId = process.env.SMILE_ID_PARTNER_ID;
  const apiKey = process.env.SMILE_ID_API_KEY;
  const env = process.env.SMILE_ID_ENV ?? 'sandbox';
  if (!partnerId || !apiKey) {
    throw new Error(
      'SMILE_ID_PARTNER_ID / SMILE_ID_API_KEY are not set (.env.example, IMPLEMENT.md §4)',
    );
  }
  return { partnerId, apiKey, env };
};

/**
 * Submit a document + selfie for liveness/biometric verification.
 *
 * NOT YET WIRED TO SMILE ID'S REAL API — this project has no network
 * access to any third-party vendor from the environment it was scaffolded
 * in (see PROGRESS.md), so the actual Smile ID SDK/REST call has not been
 * exercised. Replace the body of this function with a real call per Smile
 * ID's current partner API docs before this gates any real booking; keep
 * the function signature (and the PENDING/manual-review path below) so
 * callers don't need to change.
 */
export const verifyIdentity = async (
  request: SmileIdVerificationRequest,
): Promise<SmileIdVerificationResult> => {
  getConfig(); // fails fast if unconfigured, even before the TODO below is resolved

  // TODO: call Smile ID's actual verification endpoint here.
  throw new Error(
    `Smile ID integration not yet implemented for customer ${request.customerId} — see TODO above`,
  );
};
