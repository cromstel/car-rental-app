/**
 * SMS message bodies — PRD §6.1 (phone OTP), §6.9 (SOS), §6.7 (overdue
 * return).
 *
 * Plain text, because that is all an SMS is. Two constraints shape every
 * message here:
 *
 *  - **Length.** A single SMS segment holds 160 GSM-7 characters; longer
 *    messages are split and cost more, and the second segment is the one
 *    that tends to get dropped. Every template below is written to fit in
 *    one segment where it can. `estimateSegments` counts the real thing
 *    so a regression is visible rather than discovered on a bill.
 *
 *  - **The OTP must be unambiguous.** A zero with a slash through it is
 *    read as an O, and "O" is read as a zero. Every code in this system
 *    is digits-only for that reason.
 *
 * The data each template expects is typed and tied to the template name,
 * so calling `renderSms('mfa-otp', …)` without an `otp` is a compile
 * error rather than an SMS reading "Your code is undefined".
 */

export type SmsTemplateName =
  | 'phone-verification-otp'
  | 'mfa-otp'
  | 'sos-alert'
  | 'overdue-return'
  | 'pickup-reminder'
  | 'return-reminder'
  | 'incident-alert'
  | 'no-show-notice';

export type SmsTemplateDataMap = {
  'phone-verification-otp': { otp: string };
  'mfa-otp': { otp: string };
  'sos-alert': {
    customerName: string;
    customerPhone: string;
    vehicle: string;
    location: string;
    incidentRef: string;
  };
  'overdue-return': { vehicle: string; returnDate: string; branchName: string };
  /**
   * A pre-pickup reminder. Distinct from `overdue-return` on purpose: the
   * return template says the car "was due for return ... Please return it
   * now", which is the wrong message entirely to a customer who has not
   * yet collected the vehicle.
   */
  'pickup-reminder': { vehicle: string; pickupDate: string; branchName: string };
  /**
   * A pre-due return reminder. Distinct from `overdue-return`, whose
   * "was due for return ... Please return it now" wording is written for
   * a car that is already late and reads as premature before the due
   * date has arrived.
   */
  'return-reminder': { vehicle: string; returnDate: string; branchName: string };
  'incident-alert': {
    incidentType: string;
    vehicle: string;
    location: string;
    incidentRef: string;
  };
  'no-show-notice': { vehicle: string; feeGhs: number; contactNumber: string };
};

export type SmsTemplateRequest = {
  [K in SmsTemplateName]: { template: K; data: SmsTemplateDataMap[K] };
}[SmsTemplateName];

export const SMS_BRAND = 'CIT Car Rentals';

/**
 * One renderer per template.
 *
 * A map rather than a switch, so that adding a template without adding
 * its renderer is a compile error (the mapped type demands every key)
 * and so each renderer's `data` parameter is typed to its own template
 * — which a switch over a generic `T` cannot narrow.
 */
const SMS_RENDERERS: {
  [K in SmsTemplateName]: (data: SmsTemplateDataMap[K]) => string;
} = {
  'phone-verification-otp': ({ otp }) =>
    `${SMS_BRAND}: your verification code is ${otp}. It expires in 10 minutes. Do not share it.`,

  'mfa-otp': ({ otp }) =>
    `${SMS_BRAND}: your two-factor code is ${otp}. It expires in 10 minutes. Do not share it.`,

  'sos-alert': ({ customerName, customerPhone, vehicle, location, incidentRef }) =>
    `SOS: ${customerName} (${customerPhone}) in ${vehicle}. ${location}. Ref ${incidentRef}.`,

  'overdue-return': ({ vehicle, returnDate, branchName }) =>
    `${SMS_BRAND}: ${vehicle} was due for return on ${returnDate} at ${branchName}. Please return it now or contact the branch.`,

  'pickup-reminder': ({ vehicle, pickupDate, branchName }) =>
    `${SMS_BRAND}: your pickup of ${vehicle} is on ${pickupDate} at ${branchName}. Bring your licence and Ghana Card.`,

  'return-reminder': ({ vehicle, returnDate, branchName }) =>
    `${SMS_BRAND}: ${vehicle} is due back on ${returnDate} at ${branchName}. Contact the branch if you need more time.`,

  'incident-alert': ({ incidentType, vehicle, location, incidentRef }) =>
    `${SMS_BRAND} ALERT: ${incidentType} — ${vehicle}. ${location}. Ref ${incidentRef}. Open the admin dashboard.`,

  'no-show-notice': ({ vehicle, feeGhs, contactNumber }) =>
    `${SMS_BRAND}: ${vehicle} was recorded as a no-show. Fee GH${feeGhs} applies. Call ${contactNumber} if this is wrong.`,
};

/**
 * Render a template to its message body.
 */
export const renderSms = <T extends SmsTemplateName>(request: {
  template: T;
  data: SmsTemplateDataMap[T];
}): string => {
  const render = SMS_RENDERERS[request.template] as (data: SmsTemplateDataMap[T]) => string;
  return render(request.data);
};

/**
 * How many SMS segments a message will cost.
 *
 * The GSM-7 alphabet is 160 characters per segment (153 once concatenated
 * behind a multipart header); anything outside it — an emoji, an accented
 * character that is not in the extended table — is UCS-2, which halves the
 * budget to 70/67 characters. Ghanaian customer names routinely contain
 * characters outside GSM-7, so the UCS-2 case is not academic.
 */
export const estimateSegments = (message: string): number => {
  const isGsm7 = /^[\x20-\x7E\n\r\t@£$¥èéùìòÇØøÅå]*$/.test(message);
  const perSegment = isGsm7 ? 153 : 67;
  return Math.max(1, Math.ceil(message.length / perSegment));
};
