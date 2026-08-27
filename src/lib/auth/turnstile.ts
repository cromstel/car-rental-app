/**
 * Cloudflare Turnstile verification — IMPLEMENT.md §12. Called server-side
 * only, from the registration route handler and (via the account-lockout
 * hook) after repeated failed logins. TURNSTILE_SECRET_KEY must never
 * reach the client (.env.example, IMPLEMENT.md §4).
 */

const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

export type TurnstileVerifyResult = { success: boolean; errorCodes?: string[] };

export const verifyTurnstileToken = async (
  token: string,
  remoteIp?: string,
): Promise<TurnstileVerifyResult> => {
  const secretKey = process.env.TURNSTILE_SECRET_KEY;
  if (!secretKey) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('TURNSTILE_SECRET_KEY is not set — cannot verify CAPTCHA in production');
    }
    // Development convenience only — never falls through like this in prod.
    return { success: true };
  }

  const body = new URLSearchParams({ secret: secretKey, response: token });
  if (remoteIp) body.set('remoteip', remoteIp);

  const response = await fetch(TURNSTILE_VERIFY_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });

  const result = (await response.json()) as { success: boolean; 'error-codes'?: string[] };
  return { success: result.success, errorCodes: result['error-codes'] };
};
