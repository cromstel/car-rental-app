/**
 * Notification Template Registry — Phase 2.1
 *
 * Centralized template definitions for all 14 notification types.
 * DB-stored templates (NotificationTemplate model) take precedence;
 * these code defaults serve as fallback when DB template is missing.
 *
 * Template format: {{variableName}} placeholders replaced at send time.
 * Variables are documented per template for admin UI validation.
 */

import type { NotificationTemplate } from './types';

/**
 * All supported notification types.
 * Must stay in sync with NotificationTemplate enum in prisma/schema.prisma
 * and the NotificationType type below.
 */
export const NOTIFICATION_TYPES = [
  'booking_confirmation',
  'payment_received',
  'otp_email',
  'otp_sms',
  'invoice_due',
  'invoice_overdue',
  'cancellation_confirmation',
  'refund_processed',
  'geofence_alert',
  'sos_alert',
  'verification_approved',
  'verification_rejected',
  'loyalty_tier_up',
  'handover_reminder',
  'return_reminder',
] as const;

export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

/**
 * Template variable definitions for each notification type.
 * Used for admin UI validation and documentation.
 */
export const TEMPLATE_VARIABLES: Record<NotificationType, string[]> = {
  booking_confirmation: [
    'customerName',
    'bookingReference',
    'vehicleMake',
    'vehicleModel',
    'vehiclePlate',
    'pickupBranch',
    'dropoffBranch',
    'startDate',
    'endDate',
    'totalAmount',
    'depositAmount',
    'bookingUrl',
  ],
  payment_received: [
    'customerName',
    'bookingReference',
    'amount',
    'paymentMethod',
    'paymentReference',
    'date',
  ],
  otp_email: ['code', 'expiresInMinutes'],
  otp_sms: ['code', 'expiresInMinutes'],
  invoice_due: ['companyName', 'invoiceNumber', 'amount', 'dueDate', 'paymentUrl'],
  invoice_overdue: [
    'companyName',
    'invoiceNumber',
    'amount',
    'dueDate',
    'daysOverdue',
    'paymentUrl',
  ],
  cancellation_confirmation: [
    'customerName',
    'bookingReference',
    'cancellationReason',
    'refundAmount',
    'feeAmount',
    'policyTier',
    'refundRoute',
  ],
  refund_processed: [
    'customerName',
    'bookingReference',
    'refundAmount',
    'paymentMethod',
    'expectedArrivalDays',
  ],
  geofence_alert: ['vehiclePlate', 'geofenceName', 'breachTime', 'location', 'speed'],
  sos_alert: ['vehiclePlate', 'driverName', 'location', 'time'],
  verification_approved: ['customerName', 'documentType'],
  verification_rejected: ['customerName', 'documentType', 'rejectionReason', 'retryUrl'],
  loyalty_tier_up: ['customerName', 'oldTier', 'newTier', 'pointsBalance', 'benefitsUrl'],
  handover_reminder: [
    'customerName',
    'bookingReference',
    'vehicleMake',
    'vehicleModel',
    'vehiclePlate',
    'pickupBranch',
    'pickupTime',
    'branchAddress',
    'branchPhone',
  ],
  return_reminder: [
    'customerName',
    'bookingReference',
    'vehicleMake',
    'vehicleModel',
    'vehiclePlate',
    'dropoffBranch',
    'returnTime',
    'branchAddress',
    'branchPhone',
  ],
};

/**
 * Default templates (code fallback).
 * These are used when no DB template exists for the type/channel.
 * Channels: 'email', 'sms', 'push'
 */
export const DEFAULT_TEMPLATES: Record<
  NotificationType,
  { email?: NotificationTemplate; sms?: NotificationTemplate; push?: NotificationTemplate }
> = {
  booking_confirmation: {
    email: {
      subject: 'Your CIT Car Rentals Booking Confirmation — {{bookingReference}}',
      body: `Dear {{customerName}},

Your booking is confirmed!

Booking Reference: {{bookingReference}}
Vehicle: {{vehicleMake}} {{vehicleModel}} ({{vehiclePlate}})
Pickup: {{pickupBranch}} on {{startDate}}
Return: {{dropoffBranch}} on {{endDate}}

Total: GHS {{totalAmount}} (Deposit: GHS {{depositAmount}})

View your booking: {{bookingUrl}}

Safe travels,
The CIT Car Rentals Team`,
      variables: TEMPLATE_VARIABLES.booking_confirmation,
    },
    sms: {
      body: `CIT Car Rentals: Booking {{bookingReference}} confirmed. {{vehicleMake}} {{vehicleModel}} pickup {{startDate}} at {{pickupBranch}}. Total GHS {{totalAmount}}. Details: {{bookingUrl}}`,
      variables: [
        'bookingReference',
        'vehicleMake',
        'vehicleModel',
        'startDate',
        'pickupBranch',
        'totalAmount',
        'bookingUrl',
      ],
    },
    push: {
      body: 'Your booking {{bookingReference}} is confirmed. Pickup {{startDate}} at {{pickupBranch}}.',
      variables: ['bookingReference', 'startDate', 'pickupBranch'],
    },
  },

  payment_received: {
    email: {
      subject: 'Payment Received — Booking {{bookingReference}}',
      body: `Dear {{customerName}},

We've received your payment for booking {{bookingReference}}.

Amount: GHS {{amount}}
Method: {{paymentMethod}}
Reference: {{paymentReference}}
Date: {{date}}

Your booking is now fully confirmed.

Thank you,
The CIT Car Rentals Team`,
      variables: TEMPLATE_VARIABLES.payment_received,
    },
    sms: {
      body: `CIT Car Rentals: Payment GHS {{amount}} received for booking {{bookingReference}} ({{paymentMethod}}). Reference: {{paymentReference}}`,
      variables: ['amount', 'bookingReference', 'paymentMethod', 'paymentReference'],
    },
    push: {
      body: 'Payment of GHS {{amount}} received for booking {{bookingReference}}.',
      variables: ['amount', 'bookingReference'],
    },
  },

  otp_email: {
    email: {
      subject: 'Your CIT Car Rentals Verification Code',
      body: `Your verification code is: {{code}}

This code expires in {{expiresInMinutes}} minutes.

If you didn't request this, please ignore this email.

— CIT Car Rentals Security`,
      variables: TEMPLATE_VARIABLES.otp_email,
    },
    // OTP email doesn't use SMS/push channels
  },

  otp_sms: {
    sms: {
      body: `Your CIT Car Rentals verification code: {{code}}. Expires in {{expiresInMinutes}} min. Do not share.`,
      variables: TEMPLATE_VARIABLES.otp_sms,
    },
    // OTP SMS doesn't use email/push channels
  },

  invoice_due: {
    email: {
      subject: 'Invoice {{invoiceNumber}} Due — {{dueDate}}',
      body: `Dear {{companyName}},

This is a reminder that invoice {{invoiceNumber}} is due on {{dueDate}}.

Amount: GHS {{amount}}

Please make payment before the due date to avoid service disruption.

Pay now: {{paymentUrl}}

Thank you,
CIT Car Rentals Finance`,
      variables: TEMPLATE_VARIABLES.invoice_due,
    },
    sms: {
      body: `CIT Car Rentals: Invoice {{invoiceNumber}} (GHS {{amount}}) due {{dueDate}}. Pay: {{paymentUrl}}`,
      variables: ['invoiceNumber', 'amount', 'dueDate', 'paymentUrl'],
    },
    push: {
      body: 'Invoice {{invoiceNumber}} for GHS {{amount}} is due {{dueDate}}.',
      variables: ['invoiceNumber', 'amount', 'dueDate'],
    },
  },

  invoice_overdue: {
    email: {
      subject: 'OVERDUE: Invoice {{invoiceNumber}} — {{daysOverdue}} days past due',
      body: `Dear {{companyName}},

Invoice {{invoiceNumber}} is now {{daysOverdue}} day(s) overdue.

Amount: GHS {{amount}}
Original due date: {{dueDate}}

Immediate payment is required to avoid account suspension and late fees.

Pay now: {{paymentUrl}}

If you've already paid, please contact finance@citcarrentals.africa with your payment reference.

CIT Car Rentals Finance`,
      variables: TEMPLATE_VARIABLES.invoice_overdue,
    },
    sms: {
      body: `URGENT: CIT Car Rentals invoice {{invoiceNumber}} (GHS {{amount}}) is {{daysOverdue}} days overdue. Pay immediately: {{paymentUrl}}`,
      variables: ['invoiceNumber', 'amount', 'daysOverdue', 'paymentUrl'],
    },
    push: {
      body: 'OVERDUE: Invoice {{invoiceNumber}} — {{daysOverdue}} days past due. Amount: GHS {{amount}}.',
      variables: ['invoiceNumber', 'daysOverdue', 'amount'],
    },
  },

  cancellation_confirmation: {
    email: {
      subject: 'Booking Cancelled — {{bookingReference}}',
      body: `Dear {{customerName}},

Your booking {{bookingReference}} has been cancelled.

Reason: {{cancellationReason}}
Refund amount: GHS {{refundAmount}}
Fee applied: GHS {{feeAmount}} ({{policyTier}} policy)
Refund method: {{refundRoute}}

{{#if refundAmount}}
The refund will be processed to your original payment method within 5-10 business days.
{{/if}}

If you have questions, contact support@citcarrentals.africa

CIT Car Rentals Team`,
      variables: TEMPLATE_VARIABLES.cancellation_confirmation,
    },
    sms: {
      body: `CIT Car Rentals: Booking {{bookingReference}} cancelled. Refund: GHS {{refundAmount}} ({{refundRoute}}). Fee: GHS {{feeAmount}}.`,
      variables: ['bookingReference', 'refundAmount', 'refundRoute', 'feeAmount'],
    },
    push: {
      body: 'Booking {{bookingReference}} cancelled. Refund: GHS {{refundAmount}}.',
      variables: ['bookingReference', 'refundAmount'],
    },
  },

  refund_processed: {
    email: {
      subject: 'Refund Processed — Booking {{bookingReference}}',
      body: `Dear {{customerName}},

Your refund for booking {{bookingReference}} has been processed.

Amount: GHS {{refundAmount}}
Original payment method: {{paymentMethod}}
Expected arrival: {{expectedArrivalDays}} business days

The refund will appear on your statement shortly.

CIT Car Rentals Team`,
      variables: TEMPLATE_VARIABLES.refund_processed,
    },
    sms: {
      body: `CIT Car Rentals: Refund GHS {{refundAmount}} processed for booking {{bookingReference}} ({{paymentMethod}}). Arrives in {{expectedArrivalDays}} days.`,
      variables: ['refundAmount', 'bookingReference', 'paymentMethod', 'expectedArrivalDays'],
    },
    push: {
      body: 'Refund of GHS {{refundAmount}} processed for booking {{bookingReference}}.',
      variables: ['refundAmount', 'bookingReference'],
    },
  },

  geofence_alert: {
    email: {
      subject: 'GEOFENCE ALERT: Vehicle {{vehiclePlate}} breached {{geofenceName}}',
      body: `ALERT: Geofence breach detected.

Vehicle: {{vehiclePlate}}
Geofence: {{geofenceName}}
Time: {{breachTime}}
Location: {{location}}
Speed: {{speed}} km/h

This vehicle has left a permitted operating area. Please investigate immediately.

— CIT Car Rentals Fleet Monitoring`,
      variables: TEMPLATE_VARIABLES.geofence_alert,
    },
    sms: {
      body: `CIT ALERT: Vehicle {{vehiclePlate}} breached geofence {{geofenceName}} at {{breachTime}}. Location: {{location}}. Speed: {{speed}} km/h.`,
      variables: ['vehiclePlate', 'geofenceName', 'breachTime', 'location', 'speed'],
    },
    push: {
      body: 'GEOFENCE BREACH: {{vehiclePlate}} left {{geofenceName}} at {{breachTime}}.',
      variables: ['vehiclePlate', 'geofenceName', 'breachTime'],
    },
  },

  sos_alert: {
    email: {
      subject: 'SOS ALERT: Vehicle {{vehiclePlate}} — Immediate Attention Required',
      body: `EMERGENCY SOS ALERT

Vehicle: {{vehiclePlate}}
Driver: {{driverName}}
Location: {{location}}
Time: {{time}}

The driver has triggered an SOS alert. Immediate response required.

— CIT Car Rentals Emergency Monitoring`,
      variables: TEMPLATE_VARIABLES.sos_alert,
    },
    sms: {
      body: `CIT SOS ALERT: Vehicle {{vehiclePlate}} ({{driverName}}) triggered SOS at {{location}} {{time}}. IMMEDIATE RESPONSE REQUIRED.`,
      variables: ['vehiclePlate', 'driverName', 'location', 'time'],
    },
    push: {
      body: 'SOS ALERT: {{vehiclePlate}} at {{location}} — {{driverName}} needs help.',
      variables: ['vehiclePlate', 'location', 'driverName'],
    },
  },

  verification_approved: {
    email: {
      subject: 'KYC Verification Approved — Welcome to CIT Car Rentals!',
      body: `Dear {{customerName}},

Your {{documentType}} verification has been APPROVED.

You can now book vehicles and access all CIT Car Rentals services.

Welcome aboard!

The CIT Car Rentals Team`,
      variables: TEMPLATE_VARIABLES.verification_approved,
    },
    sms: {
      body: `CIT Car Rentals: Your {{documentType}} verification is APPROVED. You can now book vehicles. Welcome!`,
      variables: ['documentType'],
    },
    push: {
      body: 'KYC verification approved. You can now book vehicles.',
      variables: [],
    },
  },

  verification_rejected: {
    email: {
      subject: 'KYC Verification Needs Attention — {{documentType}}',
      body: `Dear {{customerName}},

Your {{documentType}} verification was not approved.

Reason: {{rejectionReason}}

You can resubmit your documents here: {{retryUrl}}

Please ensure:
- Document is clear and legible
- All four corners are visible
- Information matches your registration details

If you need help, contact support@citcarrentals.africa

CIT Car Rentals Verification Team`,
      variables: TEMPLATE_VARIABLES.verification_rejected,
    },
    sms: {
      body: `CIT Car Rentals: {{documentType}} verification rejected. Reason: {{rejectionReason}}. Resubmit: {{retryUrl}}`,
      variables: ['documentType', 'rejectionReason', 'retryUrl'],
    },
    push: {
      body: 'KYC verification rejected: {{rejectionReason}}. Tap to resubmit.',
      variables: ['rejectionReason'],
    },
  },

  loyalty_tier_up: {
    email: {
      subject: "Congratulations! You've reached {{newTier}} tier!",
      body: `Dear {{customerName}},

Congratulations! You've been upgraded to {{newTier}} tier! 🎉

Previous tier: {{oldTier}}
Current points: {{pointsBalance}}

As a {{newTier}} member, you enjoy:
- Priority support
- Exclusive discounts
- Free upgrades (subject to availability)
- Extended return grace period

View all benefits: {{benefitsUrl}}

Thank you for choosing CIT Car Rentals!

The CIT Car Rentals Team`,
      variables: TEMPLATE_VARIABLES.loyalty_tier_up,
    },
    sms: {
      body: `CIT Car Rentals: Congratulations! You're now {{newTier}} tier with {{pointsBalance}} points. Benefits: {{benefitsUrl}}`,
      variables: ['newTier', 'pointsBalance', 'benefitsUrl'],
    },
    push: {
      body: "You've reached {{newTier}} tier! {{pointsBalance}} points. View benefits: {{benefitsUrl}}",
      variables: ['newTier', 'pointsBalance', 'benefitsUrl'],
    },
  },

  handover_reminder: {
    email: {
      subject: 'Reminder: Vehicle Pickup Tomorrow — {{bookingReference}}',
      body: `Dear {{customerName}},

This is a reminder for your vehicle pickup tomorrow.

Booking: {{bookingReference}}
Vehicle: {{vehicleMake}} {{vehicleModel}} ({{vehiclePlate}})
Pickup: {{pickupBranch}} at {{pickupTime}}
Address: {{branchAddress}}
Branch phone: {{branchPhone}}

Please bring:
- Valid driver's license
- Ghana Card / Passport used for registration
- Payment method for any outstanding balance

Arrive 15 minutes early for inspection and handover.

Safe travels,
CIT Car Rentals Team`,
      variables: TEMPLATE_VARIABLES.handover_reminder,
    },
    sms: {
      body: `CIT Car Rentals: Reminder — Pickup {{vehicleMake}} {{vehicleModel}} ({{vehiclePlate}}) tomorrow {{pickupTime}} at {{pickupBranch}}. Bring license & ID.`,
      variables: ['vehicleMake', 'vehicleModel', 'vehiclePlate', 'pickupTime', 'pickupBranch'],
    },
    push: {
      body: 'Reminder: Pickup {{vehicleMake}} {{vehicleModel}} tomorrow at {{pickupTime}} from {{pickupBranch}}.',
      variables: ['vehicleMake', 'vehicleModel', 'pickupTime', 'pickupBranch'],
    },
  },

  return_reminder: {
    email: {
      subject: 'Reminder: Vehicle Return Due — {{bookingReference}}',
      body: `Dear {{customerName}},

This is a reminder that your rental return is due soon.

Booking: {{bookingReference}}
Vehicle: {{vehicleMake}} {{vehicleModel}} ({{vehiclePlate}})
Return: {{dropoffBranch}} by {{returnTime}}
Address: {{branchAddress}}
Branch phone: {{branchPhone}}

Please ensure:
- Vehicle is clean and undamaged
- Fuel level matches pickup level (or refuel charges apply)
- All personal items removed
- Keys returned to branch staff

Late returns incur hourly charges per our fee schedule.

CIT Car Rentals Team`,
      variables: TEMPLATE_VARIABLES.return_reminder,
    },
    sms: {
      body: `CIT Car Rentals: Return {{vehicleMake}} {{vehicleModel}} ({{vehiclePlate}}) by {{returnTime}} at {{dropoffBranch}}. Late returns incur charges.`,
      variables: ['vehicleMake', 'vehicleModel', 'vehiclePlate', 'returnTime', 'dropoffBranch'],
    },
    push: {
      body: 'Return due: {{vehicleMake}} {{vehicleModel}} by {{returnTime}} at {{dropoffBranch}}.',
      variables: ['vehicleMake', 'vehicleModel', 'returnTime', 'dropoffBranch'],
    },
  },
};

/**
 * Get template for a notification type and channel.
 * Falls back to code defaults if DB template not provided.
 * DB lookup is handled in factory.ts — this returns code defaults only.
 */
export function getDefaultTemplate(
  type: NotificationType,
  channel: 'email' | 'sms' | 'push',
): NotificationTemplate | undefined {
  return DEFAULT_TEMPLATES[type]?.[channel];
}

/**
 * Get all variables expected for a notification type.
 */
export function getTemplateVariables(type: NotificationType): string[] {
  return TEMPLATE_VARIABLES[type] ?? [];
}

/**
 * Validate that provided data contains all required variables for a template.
 * Returns missing variable names (empty array = all present).
 */
export function validateTemplateData(
  type: NotificationType,
  data: Record<string, unknown>,
): string[] {
  const required = getTemplateVariables(type);
  return required.filter((v) => !(v in data));
}

/**
 * Simple template renderer — replaces {{variable}} with data values.
 * Used by providers when sending. Does not handle conditionals ({{#if}})
 * — those are pre-processed in templates.ts defaults for email.
 */
export function renderTemplate(template: string, data: Record<string, unknown>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    const value = data[key];
    return value !== undefined && value !== null ? String(value) : `{{${key}}}`;
  });
}
