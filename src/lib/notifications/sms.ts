/**
 * SMS notifications — PRD §6.1 (phone OTP verification, doubles as MoMo
 * number confirmation), §6.9 (SOS), §6.15.
 *
 * **Provider selection.** `NOTIFICATION_SMS_PROVIDER` names the transport
 * — `africastalking` (default) or `arkesel`. Both were implemented
 * against their own published API references; see
 * `lib/notifications/providers/*.ts` for the exact endpoints and the docs
 * each was confirmed from.
 *
 * Ghana is the constraint that shaped the choice: Africa's Talking's
 * default sender ID only works in Kenya, so a Ghanaian sender ID must be
 * registered and applied for before any live message goes out. Both
 * providers here require `NOTIFICATION_SMS_SENDER_ID` for that reason.
 *
 * With no provider key set, this stays a console-logging stub in
 * development and throws clearly outside it, exactly as before.
 */

import { getAfricasTalkingConfig, sendViaAfricasTalking } from './providers/africastalking';
import { getArkeselConfig, sendViaArkesel } from './providers/arkesel';
import {
  NotificationProviderError,
  type SmsProviderName,
  type SmsSendResult,
} from './providers/types';
import { renderSms, type SmsTemplateDataMap, type SmsTemplateName } from './sms-templates';

export type SmsTemplate = SmsTemplateName;

export type SendSmsInput<T extends SmsTemplate = SmsTemplate> = {
  to: string;
  template: T;
  data: SmsTemplateDataMap[T];
};

const resolveProviderName = (): SmsProviderName => {
  const configured = (process.env.NOTIFICATION_SMS_PROVIDER ?? 'africastalking').toLowerCase();
  if (configured === 'arkesel') return 'arkesel';
  if (configured === 'africastalking') return 'africastalking';
  throw new NotificationProviderError(
    'sms',
    `NOTIFICATION_SMS_PROVIDER="${configured}" is not a supported provider (africastalking | arkesel)`,
  );
};

export const sendSms = async <T extends SmsTemplate>({
  to,
  template,
  data,
}: SendSmsInput<T>): Promise<SmsSendResult> => {
  const providerKey = process.env.NOTIFICATION_SMS_PROVIDER_KEY;

  const message = renderSms({ template, data } as { template: T; data: SmsTemplateDataMap[T] });

  if (!providerKey) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(
        'NOTIFICATION_SMS_PROVIDER_KEY is not set — cannot send SMS in production (.env.example, IMPLEMENT.md §4)',
      );
    }
    // eslint-disable-next-line no-console
    console.info(`[dev sms] to=${to} template=${template} message="${message}"`);
    return { id: null, detail: 'dev-stub' };
  }

  const provider = resolveProviderName();
  const request = { to, message };

  if (provider === 'arkesel') {
    return sendViaArkesel(getArkeselConfig(), request);
  }
  return sendViaAfricasTalking(getAfricasTalkingConfig(), request);
};
