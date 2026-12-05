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

export const createDiditSession = async (
  input: CreateDiditSessionInput,
): Promise<DiditSessionResult> => {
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

export const getDiditSessionDecision = async (
  sessionId: string,
): Promise<Record<string, unknown>> => {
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

  const data = (await response.json()) as Record<string, unknown>;
  return data;
};

// ==========================================
// Standalone Verification APIs
// ==========================================

export const verifyIdDocument = async (
  formData: FormData,
  saveApiRequest = true,
  vendorData?: string,
): Promise<Record<string, unknown>> => {
  const config = getDiditConfig();
  if (saveApiRequest !== undefined) {
    formData.append('save_api_request', String(saveApiRequest));
  }
  if (vendorData) {
    formData.append('vendor_data', vendorData);
  }

  const response = await fetch(`${config.verificationBaseUrl}/v3/id-verification/`, {
    method: 'POST',
    headers: {
      'x-api-key': config.apiKey,
    },
    body: formData,
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Didit ID Verification failed: ${response.status} ${errText}`);
  }

  const data = (await response.json()) as Record<string, unknown>;
  return data;
};

export const verifyProofOfAddress = async (
  formData: FormData,
  saveApiRequest = true,
  vendorData?: string,
): Promise<Record<string, unknown>> => {
  const config = getDiditConfig();
  if (saveApiRequest !== undefined) {
    formData.append('save_api_request', String(saveApiRequest));
  }
  if (vendorData) {
    formData.append('vendor_data', vendorData);
  }

  const response = await fetch(`${config.verificationBaseUrl}/v3/poa/`, {
    method: 'POST',
    headers: {
      'x-api-key': config.apiKey,
    },
    body: formData,
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Didit POA Verification failed: ${response.status} ${errText}`);
  }

  const data = (await response.json()) as Record<string, unknown>;
  return data;
};

export const verifyDatabaseValidation = async (
  payload: Record<string, unknown>,
): Promise<Record<string, unknown>> => {
  const config = getDiditConfig();
  const response = await fetch(`${config.verificationBaseUrl}/v3/database-validation/`, {
    method: 'POST',
    headers: {
      'x-api-key': config.apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Didit Database Validation failed: ${response.status} ${errText}`);
  }

  const data = (await response.json()) as Record<string, unknown>;
  return data;
};

export const verifyDocumentAI = async (formData: FormData): Promise<Record<string, unknown>> => {
  const config = getDiditConfig();
  const response = await fetch(`${config.verificationBaseUrl}/v3/document-ai/`, {
    method: 'POST',
    headers: {
      'x-api-key': config.apiKey,
    },
    body: formData,
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Didit Document AI failed: ${response.status} ${errText}`);
  }

  const data = (await response.json()) as Record<string, unknown>;
  return data;
};

export const verifyPassiveLiveness = async (
  formData: FormData,
): Promise<Record<string, unknown>> => {
  const config = getDiditConfig();
  const response = await fetch(`${config.verificationBaseUrl}/v3/passive-liveness/`, {
    method: 'POST',
    headers: {
      'x-api-key': config.apiKey,
    },
    body: formData,
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Didit Passive Liveness failed: ${response.status} ${errText}`);
  }

  const data = (await response.json()) as Record<string, unknown>;
  return data;
};

export const verifyFaceMatch = async (formData: FormData): Promise<Record<string, unknown>> => {
  const config = getDiditConfig();
  const response = await fetch(`${config.verificationBaseUrl}/v3/face-match/`, {
    method: 'POST',
    headers: {
      'x-api-key': config.apiKey,
    },
    body: formData,
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Didit Face Match failed: ${response.status} ${errText}`);
  }

  const data = (await response.json()) as Record<string, unknown>;
  return data;
};

export const verifyFaceSearch = async (formData: FormData): Promise<Record<string, unknown>> => {
  const config = getDiditConfig();
  const response = await fetch(`${config.verificationBaseUrl}/v3/face-search/`, {
    method: 'POST',
    headers: {
      'x-api-key': config.apiKey,
    },
    body: formData,
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Didit Face Search failed: ${response.status} ${errText}`);
  }

  const data = (await response.json()) as Record<string, unknown>;
  return data;
};

export const verifyAgeEstimation = async (formData: FormData): Promise<Record<string, unknown>> => {
  const config = getDiditConfig();
  const response = await fetch(`${config.verificationBaseUrl}/v3/age-estimation/`, {
    method: 'POST',
    headers: {
      'x-api-key': config.apiKey,
    },
    body: formData,
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Didit Age Estimation failed: ${response.status} ${errText}`);
  }

  const data = (await response.json()) as Record<string, unknown>;
  return data;
};

export const verifyAML = async (payload: {
  full_name: string;
  entity_type: string;
  date_of_birth?: string;
  nationality?: string;
  document_number?: string;
  include_adverse_media?: boolean;
  include_ongoing_monitoring?: boolean;
}): Promise<Record<string, unknown>> => {
  const config = getDiditConfig();
  const response = await fetch(`${config.verificationBaseUrl}/v3/aml/`, {
    method: 'POST',
    headers: {
      'x-api-key': config.apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Didit AML screening failed: ${response.status} ${errText}`);
  }

  const data = (await response.json()) as Record<string, unknown>;
  return data;
};

export const kybSearch = async (payload: {
  country_code: string;
  name?: string;
  registration_number?: string;
  tier?: 'basic' | 'shareholders' | 'ubo';
  search_type?: 'contains';
  webhook_url?: string;
  vendor_data?: string;
  metadata?: Record<string, unknown>;
}): Promise<Record<string, unknown>> => {
  const config = getDiditConfig();
  const response = await fetch(`${config.verificationBaseUrl}/v3/kyb/search/`, {
    method: 'POST',
    headers: {
      'x-api-key': config.apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Didit KYB Search failed: ${response.status} ${errText}`);
  }

  const data = (await response.json()) as Record<string, unknown>;
  return data;
};

export const kybSelect = async (payload: {
  kyb_response_id: string;
  save_api_request?: boolean;
  vendor_data?: string;
  metadata?: Record<string, unknown>;
}): Promise<Record<string, unknown>> => {
  const config = getDiditConfig();
  const response = await fetch(`${config.verificationBaseUrl}/v3/kyb/select/`, {
    method: 'POST',
    headers: {
      'x-api-key': config.apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Didit KYB Select failed: ${response.status} ${errText}`);
  }

  const data = (await response.json()) as Record<string, unknown>;
  return data;
};

export const kybShareholders = async (payload: {
  kyb_response_id: string;
  save_api_request?: boolean;
  vendor_data?: string;
  metadata?: Record<string, unknown>;
}): Promise<Record<string, unknown>> => {
  const config = getDiditConfig();
  const response = await fetch(`${config.verificationBaseUrl}/v3/kyb/shareholders/`, {
    method: 'POST',
    headers: {
      'x-api-key': config.apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Didit KYB Shareholders failed: ${response.status} ${errText}`);
  }

  const data = (await response.json()) as Record<string, unknown>;
  return data;
};

export const kybUbo = async (payload: {
  kyb_response_id: string;
  save_api_request?: boolean;
  vendor_data?: string;
  metadata?: Record<string, unknown>;
}): Promise<Record<string, unknown>> => {
  const config = getDiditConfig();
  const response = await fetch(`${config.verificationBaseUrl}/v3/kyb/ubo/`, {
    method: 'POST',
    headers: {
      'x-api-key': config.apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Didit KYB UBO failed: ${response.status} ${errText}`);
  }

  const data = (await response.json()) as Record<string, unknown>;
  return data;
};

export const sendEmailOtp = async (email: string): Promise<Record<string, unknown>> => {
  const config = getDiditConfig();
  const response = await fetch(`${config.verificationBaseUrl}/v3/email/send/`, {
    method: 'POST',
    headers: {
      'x-api-key': config.apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Didit Send Email OTP failed: ${response.status} ${errText}`);
  }

  const data = (await response.json()) as Record<string, unknown>;
  return data;
};

export const checkEmailOtp = async (
  email: string,
  code: string,
): Promise<Record<string, unknown>> => {
  const config = getDiditConfig();
  const response = await fetch(`${config.verificationBaseUrl}/v3/email/check/`, {
    method: 'POST',
    headers: {
      'x-api-key': config.apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email, code }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Didit Check Email OTP failed: ${response.status} ${errText}`);
  }

  const data = (await response.json()) as Record<string, unknown>;
  return data;
};

export const sendPhoneOtp = async (
  phone: string,
  channel = 'sms',
): Promise<Record<string, unknown>> => {
  const config = getDiditConfig();
  const response = await fetch(`${config.verificationBaseUrl}/v3/phone/send/`, {
    method: 'POST',
    headers: {
      'x-api-key': config.apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ phone, channel }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Didit Send Phone OTP failed: ${response.status} ${errText}`);
  }

  const data = (await response.json()) as Record<string, unknown>;
  return data;
};

export const checkPhoneOtp = async (
  phone: string,
  code: string,
): Promise<Record<string, unknown>> => {
  const config = getDiditConfig();
  const response = await fetch(`${config.verificationBaseUrl}/v3/phone/check/`, {
    method: 'POST',
    headers: {
      'x-api-key': config.apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ phone, code }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Didit Check Phone OTP failed: ${response.status} ${errText}`);
  }

  const data = (await response.json()) as Record<string, unknown>;
  return data;
};

export const checkBankAccount = async (payload: {
  country: string;
  account: Record<string, unknown>;
  holder: Record<string, unknown>;
  vendor_data?: string;
}): Promise<Record<string, unknown>> => {
  const config = getDiditConfig();
  const response = await fetch(`${config.verificationBaseUrl}/v3/bank/account-check/`, {
    method: 'POST',
    headers: {
      'x-api-key': config.apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Didit Bank Account Check failed: ${response.status} ${errText}`);
  }

  const data = (await response.json()) as Record<string, unknown>;
  return data;
};

export const getMessagesConversations = async (
  status?: string,
  assignee?: string,
): Promise<Record<string, unknown>> => {
  const config = getDiditConfig();
  const params = new URLSearchParams();
  if (status) params.append('status', status);
  if (assignee) params.append('assignee', assignee);

  const response = await fetch(
    `${config.verificationBaseUrl}/v3/messages/conversations/?${params.toString()}`,
    {
      method: 'GET',
      headers: {
        'x-api-key': config.apiKey,
      },
    },
  );

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Didit Get Conversations failed: ${response.status} ${errText}`);
  }

  const data = (await response.json()) as Record<string, unknown>;
  return data;
};

export const updateMessageConversation = async (
  conversationId: string,
  payload: Record<string, unknown>,
): Promise<Record<string, unknown>> => {
  const config = getDiditConfig();
  const response = await fetch(
    `${config.verificationBaseUrl}/v3/messages/conversations/${conversationId}/`,
    {
      method: 'PATCH',
      headers: {
        'x-api-key': config.apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    },
  );

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Didit Update Conversation failed: ${response.status} ${errText}`);
  }

  const data = (await response.json()) as Record<string, unknown>;
  return data;
};

export const verifyDiditWebhookSignature = (
  rawBody: string,
  signatureHeader: string | null,
  timestampHeader: string | null,
): boolean => {
  if (!signatureHeader || !timestampHeader) return false;

  const timestamp = Number(timestampHeader);
  if (Number.isNaN(timestamp)) return false;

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
