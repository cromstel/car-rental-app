/**
 * Notification Triggers — PRD §6.15 / TODO-CHECKLIST.md §14
 *
 * Event-driven notification sending. Called from business logic at
 * key lifecycle points. Each trigger uses the factory to resolve the
 * active provider per channel (EMAIL/SMS/PUSH) and sends using DB
 * templates (with code defaults as fallback).
 *
 * These are fire-and-forget: a notification failure should never block
 * the primary business operation.
 */

import { sendNotification } from './factory';
import type { NotificationType } from './templates';
import type { NotificationChannel } from './types';

// Lazy prisma import to avoid DATABASE_URL check at module load time
const getPrisma = () => {
  const { prisma } = require('@/lib/db/prisma');
  return prisma;
};

type TriggerContext = {
  customerId?: string;
  userId?: string; // For push notifications
  email?: string;
  phone?: string;
  data: Record<string, unknown>;
};

/** Send a notification across all configured channels for a type */
async function sendMultiChannel(
  type: NotificationType,
  context: TriggerContext,
): Promise<void> {
  const channels: NotificationChannel[] = ['EMAIL', 'SMS', 'PUSH'];

  // Fire all channels in parallel; individual failures don't block others
  await Promise.allSettled(
    channels.map(async (channel) => {
      try {
        let recipient: string;

        switch (channel) {
          case 'EMAIL':
            recipient = context.email ?? context.data.email as string ?? '';
            break;
          case 'SMS':
            recipient = context.phone ?? context.data.phone as string ?? '';
            break;
          case 'PUSH':
            recipient = context.userId ?? context.customerId ?? context.data.customerId as string ?? '';
            break;
          default:
            return;
        }

        if (!recipient) {
          // No recipient for this channel - skip
          return;
        }

        const prisma = getPrisma();
        await sendNotification(prisma, channel, type, recipient, context.data);
      } catch (error) {
        // Log but don't throw - notifications are secondary
        console.error(`[notification trigger] ${type} ${channel} failed:`, error);
      }
    }),
  );
}

/**
 * Trigger: Booking confirmed (after payment webhook)
 * PRD §6.6 - booking confirmation email/SMS
 */
export async function triggerBookingConfirmed(
  customerId: string,
  booking: {
    id: string;
    reference: string;
    vehicle: { make: string; model: string; plate: string };
    pickupBranch: string;
    dropoffBranch: string;
    startDate: string;
    endDate: string;
    totalGhs: number;
    depositGhs: number;
    customer: { email: string; phone: string; fullName: string };
  },
): Promise<void> {
  await sendMultiChannel('booking_confirmation', {
    customerId,
    email: booking.customer.email,
    phone: booking.customer.phone,
    data: {
      customerName: booking.customer.fullName,
      bookingReference: booking.reference,
      vehicleMake: booking.vehicle.make,
      vehicleModel: booking.vehicle.model,
      vehiclePlate: booking.vehicle.plate,
      pickupBranch: booking.pickupBranch,
      dropoffBranch: booking.dropoffBranch,
      startDate: booking.startDate,
      endDate: booking.endDate,
      totalAmount: booking.totalGhs.toFixed(2),
      depositAmount: booking.depositGhs.toFixed(2),
      bookingUrl: `${process.env.BETTER_AUTH_URL}/bookings/${booking.id}`,
    },
  });
}

/**
 * Trigger: Payment received (webhook confirmation)
 * PRD §6.6 - payment receipt
 */
export async function triggerPaymentReceived(
  customerId: string,
  payment: {
    bookingId: string;
    bookingReference: string;
    amountGhs: number;
    method: string;
    reference: string;
    date: string;
    customer: { email: string; phone: string; fullName: string };
  },
): Promise<void> {
  await sendMultiChannel('payment_received', {
    customerId,
    email: payment.customer.email,
    phone: payment.customer.phone,
    data: {
      customerName: payment.customer.fullName,
      bookingReference: payment.bookingReference,
      amount: payment.amountGhs.toFixed(2),
      paymentMethod: payment.method,
      paymentReference: payment.reference,
      date: payment.date,
    },
  });
}

/**
 * Trigger: OTP email sent
 * PRD §6.1 - email verification / password reset
 */
export async function triggerOtpEmail(
  email: string,
  code: string,
  expiresInMinutes: number,
): Promise<void> {
  await sendMultiChannel('otp_email', {
    email,
    data: { code, expiresInMinutes },
  });
}

/**
 * Trigger: OTP SMS sent
 * PRD §6.1 - phone verification
 */
export async function triggerOtpSms(
  phone: string,
  code: string,
  expiresInMinutes: number,
): Promise<void> {
  await sendMultiChannel('otp_sms', {
    phone,
    data: { code, expiresInMinutes },
  });
}

/**
 * Trigger: Invoice due reminder
 * PRD §6.6 - 5 business days terms
 */
export async function triggerInvoiceDue(
  corporateProfileId: string,
  invoice: {
    id: string;
    number: string;
    amountGhs: number;
    dueDate: string;
    paymentUrl: string;
    corporateProfile: { companyName: string; customer: { email: string; phone: string } };
  },
): Promise<void> {
  await sendMultiChannel('invoice_due', {
    email: invoice.corporateProfile.customer.email,
    phone: invoice.corporateProfile.customer.phone,
    data: {
      companyName: invoice.corporateProfile.companyName,
      invoiceNumber: invoice.number,
      amount: invoice.amountGhs.toFixed(2),
      dueDate: invoice.dueDate,
      paymentUrl: invoice.paymentUrl,
    },
  });
}

/**
 * Trigger: Invoice overdue
 * PRD §6.6 - overdue escalation
 */
export async function triggerInvoiceOverdue(
  corporateProfileId: string,
  invoice: {
    id: string;
    number: string;
    amountGhs: number;
    dueDate: string;
    daysOverdue: number;
    paymentUrl: string;
    corporateProfile: { companyName: string; customer: { email: string; phone: string } };
  },
): Promise<void> {
  await sendMultiChannel('invoice_overdue', {
    email: invoice.corporateProfile.customer.email,
    phone: invoice.corporateProfile.customer.phone,
    data: {
      companyName: invoice.corporateProfile.companyName,
      invoiceNumber: invoice.number,
      amount: invoice.amountGhs.toFixed(2),
      dueDate: invoice.dueDate,
      daysOverdue: invoice.daysOverdue,
      paymentUrl: invoice.paymentUrl,
    },
  });
}

/**
 * Trigger: Cancellation confirmation
 * PRD §6.7 - cancellation policy
 */
export async function triggerCancellationConfirmation(
  customerId: string,
  cancellation: {
    bookingReference: string;
    reason: string;
    refundAmount: number;
    feeAmount: number;
    policyTier: string;
    refundRoute: string;
    customer: { email: string; phone: string; fullName: string };
  },
): Promise<void> {
  await sendMultiChannel('cancellation_confirmation', {
    customerId,
    email: cancellation.customer.email,
    phone: cancellation.customer.phone,
    data: {
      customerName: cancellation.customer.fullName,
      bookingReference: cancellation.bookingReference,
      cancellationReason: cancellation.reason,
      refundAmount: cancellation.refundAmount.toFixed(2),
      feeAmount: cancellation.feeAmount.toFixed(2),
      policyTier: cancellation.policyTier,
      refundRoute: cancellation.refundRoute,
    },
  });
}

/**
 * Trigger: Refund processed
 * PRD §6.7 - refund routing
 */
export async function triggerRefundProcessed(
  customerId: string,
  refund: {
    bookingReference: string;
    refundAmount: number;
    paymentMethod: string;
    expectedArrivalDays: number;
    customer: { email: string; phone: string; fullName: string };
  },
): Promise<void> {
  await sendMultiChannel('refund_processed', {
    customerId,
    email: refund.customer.email,
    phone: refund.customer.phone,
    data: {
      customerName: refund.customer.fullName,
      bookingReference: refund.bookingReference,
      refundAmount: refund.refundAmount.toFixed(2),
      paymentMethod: refund.paymentMethod,
      expectedArrivalDays: refund.expectedArrivalDays,
    },
  });
}

/**
 * Trigger: Geofence breach alert
 * PRD §6.8 - geofencing alerts
 */
export async function triggerGeofenceAlert(
  incident: {
    vehiclePlate: string;
    geofenceName: string;
    breachTime: string;
    location: string;
    speed: number;
    recipients: { email: string; phone: string }[];
  },
): Promise<void> {
  // Send to all recipients (fleet managers, branch managers, admins)
  for (const recipient of incident.recipients) {
    await sendMultiChannel('geofence_alert', {
      email: recipient.email,
      phone: recipient.phone,
      data: {
        vehiclePlate: incident.vehiclePlate,
        geofenceName: incident.geofenceName,
        breachTime: incident.breachTime,
        location: incident.location,
        speed: incident.speed,
      },
    });
  }
}

/**
 * Trigger: SOS alert
 * PRD §6.9 - SOS button
 */
export async function triggerSosAlert(
  sos: {
    vehiclePlate: string;
    driverName: string;
    location: string;
    time: string;
    recipients: { email: string; phone: string; userId?: string }[];
  },
): Promise<void> {
  for (const recipient of sos.recipients) {
    await sendMultiChannel('sos_alert', {
      userId: recipient.userId,
      email: recipient.email,
      phone: recipient.phone,
      data: {
        vehiclePlate: sos.vehiclePlate,
        driverName: sos.driverName,
        location: sos.location,
        time: sos.time,
      },
    });
  }
}

/**
 * Trigger: Verification approved
 * PRD §6.1 - KYC verification
 */
export async function triggerVerificationApproved(
  customerId: string,
  verification: {
    documentType: string;
    customer: { email: string; phone: string; fullName: string };
  },
): Promise<void> {
  await sendMultiChannel('verification_approved', {
    customerId,
    email: verification.customer.email,
    phone: verification.customer.phone,
    data: {
      customerName: verification.customer.fullName,
      documentType: verification.documentType,
    },
  });
}

/**
 * Trigger: Verification rejected
 * PRD §6.1 - KYC verification
 */
export async function triggerVerificationRejected(
  customerId: string,
  verification: {
    documentType: string;
    rejectionReason: string;
    retryUrl: string;
    customer: { email: string; phone: string; fullName: string };
  },
): Promise<void> {
  await sendMultiChannel('verification_rejected', {
    customerId,
    email: verification.customer.email,
    phone: verification.customer.phone,
    data: {
      customerName: verification.customer.fullName,
      documentType: verification.documentType,
      rejectionReason: verification.rejectionReason,
      retryUrl: verification.retryUrl,
    },
  });
}

/**
 * Trigger: Loyalty tier upgrade
 * PRD §6.11 - loyalty program
 */
export async function triggerLoyaltyTierUp(
  customerId: string,
  loyalty: {
    oldTier: string;
    newTier: string;
    pointsBalance: number;
    benefitsUrl: string;
    customer: { email: string; phone: string; fullName: string };
  },
): Promise<void> {
  await sendMultiChannel('loyalty_tier_up', {
    customerId,
    email: loyalty.customer.email,
    phone: loyalty.customer.phone,
    data: {
      customerName: loyalty.customer.fullName,
      oldTier: loyalty.oldTier,
      newTier: loyalty.newTier,
      pointsBalance: loyalty.pointsBalance,
      benefitsUrl: loyalty.benefitsUrl,
    },
  });
}

/**
 * Trigger: Handover (pickup) reminder
 * PRD §6.10 - next-day reminder
 */
export async function triggerHandoverReminder(
  customerId: string,
  booking: {
    id: string;
    reference: string;
    vehicle: { make: string; model: string; plate: string };
    pickupBranch: string;
    pickupTime: string;
    branchAddress: string;
    branchPhone: string;
    customer: { email: string; phone: string; fullName: string };
  },
): Promise<void> {
  await sendMultiChannel('handover_reminder', {
    customerId,
    email: booking.customer.email,
    phone: booking.customer.phone,
    data: {
      customerName: booking.customer.fullName,
      bookingReference: booking.reference,
      vehicleMake: booking.vehicle.make,
      vehicleModel: booking.vehicle.model,
      vehiclePlate: booking.vehicle.plate,
      pickupBranch: booking.pickupBranch,
      pickupTime: booking.pickupTime,
      branchAddress: booking.branchAddress,
      branchPhone: booking.branchPhone,
    },
  });
}

/**
 * Trigger: Return reminder
 * PRD §6.10 - return due reminder
 */
export async function triggerReturnReminder(
  customerId: string,
  booking: {
    id: string;
    reference: string;
    vehicle: { make: string; model: string; plate: string };
    dropoffBranch: string;
    returnTime: string;
    branchAddress: string;
    branchPhone: string;
    customer: { email: string; phone: string; fullName: string };
  },
): Promise<void> {
  await sendMultiChannel('return_reminder', {
    customerId,
    email: booking.customer.email,
    phone: booking.customer.phone,
    data: {
      customerName: booking.customer.fullName,
      bookingReference: booking.reference,
      vehicleMake: booking.vehicle.make,
      vehicleModel: booking.vehicle.model,
      vehiclePlate: booking.vehicle.plate,
      dropoffBranch: booking.dropoffBranch,
      returnTime: booking.returnTime,
      branchAddress: booking.branchAddress,
      branchPhone: booking.branchPhone,
    },
  });
}