import {
  NotificationProviderError,
  type SmsProviderName,
  type SmsSendRequest,
  type SmsSendResult,
} from './types';
import { toE164Ghana } from './phone';

/**
 * Africa's Talking — SMS, and the primary Ghana aggregator.
 *
 * Confirmed against Africa's Talking's own developer documentation and
 * their official SDK source (`AfricasTalkingLtd/africastalking-node.js`,
 * `lib/common.js` and `lib/sms.js`):
 *
 *   POST https://api.africastalking.com/version1/messaging
 *   apiKey: <api key>          ← a custom header, NOT Basic auth
 *   Accept: application/json
 *   Content-Type: application/x-www-form-urlencoded
 *   username=<app username>&to=<E.164>&message=<text>&from=<sender id>
 *
 * Success is HTTP **201** with
 * `{ SMSMessageData: { Message, Recipients: [{ statusCode, number, status, cost, messageId }] } }`.
 *
 * The sandbox is `https://api.sandbox.africastalking.com/version1/messaging`
 * and its username is always `sandbox` — the SDK switches base URL on
 * `username === 'sandbox'`.
 *
 * **Sender ID is required for Ghana.** Africa's Talking's default sender
 * only works in Kenya, on Airtel numbers; every other region needs a
 * sender ID applied for through the client dashboard. `from` is therefore
 * required here rather than optional.
 */

const LIVE_BASE_URL = 'https://api.africastalking.com/version1';
const SANDBOX_BASE_URL = 'https://api.sandbox.africastalking.com/version1';
const SANDBOX_USERNAME = 'sandbox';

export type AfricasTalkingConfig = {
  apiKey: string;
  /** The app username from the Africa's Talking dashboard. */
  username: string;
  /** The registered alphanumeric sender ID or shortcode. */
  from: string;
};

export const getAfricasTalkingConfig = (): AfricasTalkingConfig => {
  const apiKey = process.env.NOTIFICATION_SMS_PROVIDER_KEY;
  const username = process.env.NOTIFICATION_SMS_USERNAME;
  const from = process.env.NOTIFICATION_SMS_SENDER_ID;

  if (!apiKey) {
    throw new NotificationProviderError(
      'africastalking',
      'NOTIFICATION_SMS_PROVIDER_KEY is not set (.env.example, IMPLEMENT.md §4)',
    );
  }
  if (!username) {
    throw new NotificationProviderError(
      'africastalking',
      "NOTIFICATION_SMS_USERNAME is not set — the Africa's Talking app username",
    );
  }
  if (!from) {
    throw new NotificationProviderError(
      'africastalking',
      'NOTIFICATION_SMS_SENDER_ID is not set — Ghana requires a registered sender ID',
    );
  }

  return { apiKey, username, from };
};

type AtRecipient = {
  statusCode?: number;
  number?: string;
  status?: string;
  cost?: string;
  messageId?: string;
};

type AtResponse = {
  SMSMessageData?: {
    Message?: string;
    Recipients?: AtRecipient[];
  };
};

/** Status codes Africa's Talking documents as the successful path. */
const SUCCESS_STATUS_CODES = new Set([100, 101, 102]);

export const sendViaAfricasTalking = async (
  config: AfricasTalkingConfig,
  request: SmsSendRequest,
): Promise<SmsSendResult> => {
  const to = toE164Ghana(request.to);
  if (!to) {
    throw new NotificationProviderError(
      'africastalking',
      `Recipient "${request.to}" is not a valid Ghanaian phone number`,
    );
  }

  const isSandbox = config.username === SANDBOX_USERNAME;
  const baseUrl = isSandbox ? SANDBOX_BASE_URL : LIVE_BASE_URL;

  const body = new URLSearchParams({
    username: config.username,
    to,
    message: request.message,
    from: config.from,
  });

  const response = await fetch(`${baseUrl}/messaging`, {
    method: 'POST',
    headers: {
      apiKey: config.apiKey,
      Accept: 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': 'cit-car-rentals/1.0',
    },
    body: body.toString(),
  });

  if (!response.ok) {
    let detail = `HTTP ${response.status}`;
    try {
      const bodyText = await response.text();
      if (bodyText) detail = bodyText.slice(0, 300);
    } catch {
      // Keep the status-code detail.
    }
    throw new NotificationProviderError('africastalking', detail, response.status);
  }

  const payload = (await response.json()) as AtResponse;
  const recipients = payload.SMSMessageData?.Recipients ?? [];
  const failed = recipients.filter(
    (recipient) =>
      typeof recipient.statusCode === 'number' && !SUCCESS_STATUS_CODES.has(recipient.statusCode),
  );

  if (failed.length > 0) {
    // A 201 with a failed recipient is a partial failure: the API accepted
    // the request but refused to deliver. Treating it as success would
    // mean a customer never receives their OTP and nobody is told why.
    const first = failed[0];
    throw new NotificationProviderError(
      'africastalking',
      `Message to ${first.number ?? to} was not accepted: status ${first.statusCode ?? '?'} ${
        first.status ?? ''
      }`.trim(),
      response.status,
    );
  }

  const first = recipients[0];
  return {
    id: first?.messageId ?? null,
    detail: payload.SMSMessageData?.Message ?? null,
  };
};

export const AFRICASTALKING_PROVIDER_NAME: SmsProviderName = 'africastalking';
