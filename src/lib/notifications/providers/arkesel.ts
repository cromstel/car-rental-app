import {
  NotificationProviderError,
  type SmsProviderName,
  type SmsSendRequest,
  type SmsSendResult,
} from './types';
import { toGhanaDigits } from './phone';

/**
 * Arkesel — SMS, and the Ghana-native alternative to Africa's Talking.
 *
 * Confirmed against Arkesel's own OpenAPI spec
 * (`https://developers.arkesel.com/spec/api_spec.v2.4.0.yaml`), not a
 * blog post:
 *
 *   POST https://sms.arkesel.com/api/v2/sms/send
 *   api-key: <api key>          ← a custom header, NOT `Authorization: Bearer`
 *   Content-Type: application/json
 *   { sender, message, recipients: ["233…"], sandbox?, use_case? }
 *
 * Success is HTTP 200 with
 * `{ status: "success", data: [{ recipient, id }, …] }`.
 *
 * Two Arkesel-specific rules that shaped this implementation:
 *
 *  - `sender` is capped at **11 characters** and must be registered and
 *    approved first; an over-long sender silently fails to deliver.
 *  - `recipients` must be bare `233…` digits **without** a `+` — a `+`
 *    is rejected outright.
 */

const ARKESEL_API_URL = 'https://sms.arkesel.com/api/v2/sms/send';
const MAX_SENDER_LENGTH = 11;

export type ArkeselConfig = {
  apiKey: string;
  /** The registered sender ID, at most 11 characters. */
  sender: string;
  /** Send to the sandbox (free, never reaches the network) instead of live. */
  sandbox: boolean;
};

export const getArkeselConfig = (): ArkeselConfig => {
  const apiKey = process.env.NOTIFICATION_SMS_PROVIDER_KEY;
  const sender = process.env.NOTIFICATION_SMS_SENDER_ID;

  if (!apiKey) {
    throw new NotificationProviderError(
      'arkesel',
      'NOTIFICATION_SMS_PROVIDER_KEY is not set (.env.example, IMPLEMENT.md §4)',
    );
  }
  if (!sender) {
    throw new NotificationProviderError(
      'arkesel',
      'NOTIFICATION_SMS_SENDER_ID is not set — the registered Arkesel sender ID',
    );
  }
  if (sender.length > MAX_SENDER_LENGTH) {
    throw new NotificationProviderError(
      'arkesel',
      `NOTIFICATION_SMS_SENDER_ID "${sender}" is ${sender.length} characters — Arkesel caps senders at ${MAX_SENDER_LENGTH}`,
    );
  }

  return {
    apiKey,
    sender,
    sandbox: process.env.NOTIFICATION_SMS_SANDBOX === 'true',
  };
};

type ArkeselResponse = {
  status?: string;
  message?: string;
  data?: { recipient?: string; id?: string }[];
};

export const sendViaArkesel = async (
  config: ArkeselConfig,
  request: SmsSendRequest,
): Promise<SmsSendResult> => {
  const recipient = toGhanaDigits(request.to);
  if (!recipient) {
    throw new NotificationProviderError(
      'arkesel',
      `Recipient "${request.to}" is not a valid Ghanaian phone number`,
    );
  }

  const response = await fetch(ARKESEL_API_URL, {
    method: 'POST',
    headers: {
      'api-key': config.apiKey,
      'Content-Type': 'application/json',
      'User-Agent': 'cit-car-rentals/1.0',
    },
    body: JSON.stringify({
      sender: config.sender,
      message: request.message,
      recipients: [recipient],
      use_case: 'transactional',
      ...(config.sandbox ? { sandbox: true } : {}),
    }),
  });

  if (!response.ok) {
    let detail = `HTTP ${response.status}`;
    try {
      const body = (await response.json()) as ArkeselResponse;
      if (body.message) detail = body.message;
    } catch {
      // Keep the status-code detail.
    }
    throw new NotificationProviderError('arkesel', detail, response.status);
  }

  const payload = (await response.json()) as ArkeselResponse;
  if (payload.status !== 'success') {
    throw new NotificationProviderError(
      'arkesel',
      payload.message ?? 'Arkesel did not accept the message',
      response.status,
    );
  }

  return { id: payload.data?.[0]?.id ?? null, detail: payload.message ?? null };
};

export const ARKESEL_PROVIDER_NAME: SmsProviderName = 'arkesel';
