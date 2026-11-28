import crypto from 'crypto';

export type DiditConfig = {
  apiKey: string;
  env: 'sandbox' | 'production';
  verificationBaseUrl: string;
  accountApiBaseUrl: string;
  dataLocation: string;
};

const getDiditConfig = (): DiditConfig => {
  const apiKey = process.env.DIDIT_API_KEY;
  const env = (process.env.DIDIT_ENV ?? 'sandbox') as 'sandbox' | 'production';

  if (!apiKey) {
    throw new Error('DIDIT_API_KEY is not set (.env.example)');
  }

  return {
    apiKey,
    env,
    verificationBaseUrl: 'https://verification.didit.me',
    accountApiBaseUrl: 'https://apx.didit.me/auth/v2',
    dataLocation: 'eu',
  };
};

export type CreateDiditSessionInput = {
  vendorData: string;
  workflowId?: string;
  callbackUrl?: string;
};

export type DiditSessionResult = {
  sessionId: string;
  url: string;
  status: string;
};

export const createDiditSession = async (input: CreateDiditSessionInput): Promise<DiditSessionResult> => {
  const config = getDiditConfig();

  const response = await fetch(`${config.verificationBaseUrl}/v3/session/`, {
    method: 'POST',
    headers: {
      'x-api-key': config.apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      vendor_data: input.vendorData,
      workflow_id: input.workflowId,
      callback_url: input.callbackUrl,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Didit session creation failed: ${response.status} ${errorText}`);
  }

  const data = (await response.json()) as { session_id?: string; url?: string; status?: string };
  if (!data.session_id || !data.url) {
    throw new Error('Didit session response missing session_id or url');
  }

  return {
    sessionId: data.session_id,
    url: data.url,
    status: data.status ?? 'Created',
  };
};

export const getDiditSessionDecision = async (sessionId: string) => {
  const config = getDiditConfig();

  const response = await fetch(`${config.verificationBaseUrl}/v3/session/${sessionId}/decision/`, {
    method: 'GET',
    headers: {
      'x-api-key': config.apiKey,
    },
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Didit session decision check failed: ${response.status} ${errorText}`);
  }

  return await response.json();
};

export const verifyDiditWebhookSignature = (
  rawBody: string,
  signatureHeader: string | null,
  timestampHeader: string | null,
): boolean => {
  if (!signatureHeader || !timestampHeader) return false;

  const timestamp = Number(timestampHeader);
  if (isNaN(timestamp)) return false;

  const now = Math.floor(Date.now() / 1000);
  if (Math.abs(now - timestamp) > 300) {
    return false;
  }

  const webhookSecret = process.env.DIDIT_WEBHOOK_SECRET;
  if (!webhookSecret) {
    throw new Error('DIDIT_WEBHOOK_SECRET is not set');
  }

  const computed = crypto.createHmac('sha256', webhookSecret).update(rawBody).digest('hex');
  const computedBuffer = Buffer.from(computed, 'utf8');
  const providedBuffer = Buffer.from(signatureHeader, 'utf8');

  if (computedBuffer.length !== providedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(computedBuffer, providedBuffer);
};
