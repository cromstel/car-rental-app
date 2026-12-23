import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  notifyBookingConfirmed,
  notifyBookingCancelled,
  notifyLoyaltyTierUp,
  notifyNoShow,
  notifyPickupReminder,
  notifyReturnReminder,
} from '@/lib/notifications/events';

/**
 * The best-effort guarantee for push, and the events that push.
 *
 * **The guarantee.** `events.ts` says, in its own header, that every
 * notification is best-effort: a provider that is down, rate-limited or
 * misconfigured must never stop a payment being confirmed, a vehicle
 * being released or an incident being recorded. Push is a provider like
 * any other, so it inherits that rule exactly: a push failure is logged
 * and swallowed, and the caller carries on.
 *
 * **The coverage.** The second half of this file pins WHICH events push.
 * Push is not "every event that happens to have a customer": a push
 * that fires for something the customer can read in an email is noise,
 * and noise trains people to swipe notifications away without reading
 * them.
 */

// --- Mocks, declared BEFORE the modules under test are imported -------
//
// `vi.mock` factories are hoisted above the module's own imports, so the
// spies they close over must be created with `vi.hoisted` — a plain
// `const` would still be in its temporal dead zone when the factory runs.

const {
  pushDeviceFindMany,
  pushDeviceDeleteMany,
  bookingFindUnique,
  customerFindUnique,
  branchFindUnique,
  dispatchNotification,
  sendSms,
  sendPushToCustomer,
} = vi.hoisted(() => ({
  pushDeviceFindMany: vi.fn(),
  pushDeviceDeleteMany: vi.fn(),
  bookingFindUnique: vi.fn(),
  customerFindUnique: vi.fn(),
  branchFindUnique: vi.fn(),
  dispatchNotification: vi.fn(),
  sendSms: vi.fn(),
  sendPushToCustomer: vi.fn(),
}));

vi.mock('@/lib/db/prisma', () => ({
  prisma: {
    pushDevice: {
      findMany: pushDeviceFindMany,
      deleteMany: pushDeviceDeleteMany,
    },
    booking: { findUnique: bookingFindUnique },
    customer: { findUnique: customerFindUnique },
    branch: { findUnique: branchFindUnique },
    user: { findMany: vi.fn().mockResolvedValue([]) },
    invoice: { findUnique: vi.fn().mockResolvedValue(null) },
  },
}));

vi.mock('@/lib/notifications/dispatcher', () => ({
  dispatchNotification: (...args: unknown[]) => dispatchNotification(...args),
}));

vi.mock('@/lib/notifications/sms', () => ({
  sendSms: (...args: unknown[]) => sendSms(...args),
}));

vi.mock('@/lib/notifications/push', () => ({
  sendPushToCustomer: (...args: unknown[]) => sendPushToCustomer(...args),
}));

const CUSTOMER = {
  id: 'cust_1',
  email: 'customer@example.com',
  phone: '+233200000000',
  fullName: 'Ama Serwaa',
  corporateProfile: null,
};

const VEHICLE = { id: 'veh_1', make: 'Toyota', model: 'Corolla', plateNumber: 'GR-1234-26' };

const BOOKING = {
  id: 'bk_1',
  customerId: 'cust_1',
  startDate: new Date('2026-09-10T00:00:00.000Z'),
  endDate: new Date('2026-09-14T00:00:00.000Z'),
  customer: CUSTOMER,
  vehicle: VEHICLE,
  pickupBranchId: 'branch_1',
};

const BRANCH = { id: 'branch_1', name: 'Accra Main Branch', contactPhone: '+233302000000' };

beforeEach(() => {
  vi.clearAllMocks();
  bookingFindUnique.mockResolvedValue({
    ...BOOKING,
    customer: CUSTOMER,
    vehicle: VEHICLE,
  });
  branchFindUnique.mockResolvedValue(BRANCH);
  customerFindUnique.mockResolvedValue({
    id: 'cust_1',
    email: 'customer@example.com',
    phone: '+233200000000',
  });
  dispatchNotification.mockResolvedValue(undefined);
  sendSms.mockResolvedValue({ id: null });
  sendPushToCustomer.mockResolvedValue({ sent: 1, failed: 0, ids: ['tkt_1'], errors: [] });
});

describe('push is best-effort — a push failure never escapes the event', () => {
  it('does not reject out of notifyBookingConfirmed when the push provider throws', async () => {
    sendPushToCustomer.mockRejectedValue(new Error('push service unreachable'));

    await expect(notifyBookingConfirmed('bk_1')).resolves.toBeUndefined();

    // The email still went out — the state change and its notification
    // are unaffected by the push.
    expect(dispatchNotification).toHaveBeenCalledTimes(1);
  });

  it('does not reject out of notifyPickupReminder when the push provider throws', async () => {
    sendPushToCustomer.mockRejectedValue(new Error('push service unreachable'));

    await expect(notifyPickupReminder('bk_1')).resolves.toBeUndefined();
    expect(dispatchNotification).toHaveBeenCalledTimes(1);
  });

  it('does not reject out of notifyReturnReminder when the push provider throws', async () => {
    sendPushToCustomer.mockRejectedValue(new Error('push service unreachable'));

    await expect(notifyReturnReminder('bk_1')).resolves.toBeUndefined();
    expect(dispatchNotification).toHaveBeenCalledTimes(1);
  });

  it('does not reject out of notifyBookingCancelled when the push provider throws', async () => {
    sendPushToCustomer.mockRejectedValue(new Error('push service unreachable'));

    await expect(
      notifyBookingCancelled({ bookingId: 'bk_1', policyTier: 'FREE_24H', refundAmountGhs: 150 }),
    ).resolves.toBeUndefined();
    expect(dispatchNotification).toHaveBeenCalledTimes(1);
  });

  it('does not reject out of notifyNoShow when the push provider throws', async () => {
    sendPushToCustomer.mockRejectedValue(new Error('push service unreachable'));

    await expect(notifyNoShow({ bookingId: 'bk_1', feeGhs: 50 })).resolves.toBeUndefined();
    expect(dispatchNotification).toHaveBeenCalledTimes(1);
  });

  it('does not reject out of notifyLoyaltyTierUp when the push provider throws', async () => {
    sendPushToCustomer.mockRejectedValue(new Error('push service unreachable'));

    await expect(
      notifyLoyaltyTierUp({ customerId: 'cust_1', newTier: 'SILVER' }),
    ).resolves.toBeUndefined();
    expect(dispatchNotification).toHaveBeenCalledTimes(1);
  });

  it('does not reject when the push lookup itself fails (a database blip)', async () => {
    // The context read is inside the protected region too: a failed
    // device lookup must not turn a committed booking into a 500.
    pushDeviceFindMany.mockRejectedValue(new Error('db down'));

    await expect(notifyBookingConfirmed('bk_1')).resolves.toBeUndefined();
  });
});

describe('the events that push', () => {
  it('pushes a booking confirmation, addressed to the booking', async () => {
    await notifyBookingConfirmed('bk_1');

    expect(sendPushToCustomer).toHaveBeenCalledTimes(1);
    expect(sendPushToCustomer).toHaveBeenCalledWith(
      expect.objectContaining({
        customerId: 'cust_1',
        template: 'booking-confirmed',
        data: expect.objectContaining({ bookingId: 'bk_1' }),
      }),
    );
  });

  it('pushes a pickup reminder', async () => {
    await notifyPickupReminder('bk_1');

    expect(sendPushToCustomer).toHaveBeenCalledWith(
      expect.objectContaining({ template: 'pickup-reminder' }),
    );
  });

  it('pushes a return reminder', async () => {
    await notifyReturnReminder('bk_1');

    expect(sendPushToCustomer).toHaveBeenCalledWith(
      expect.objectContaining({ template: 'return-reminder' }),
    );
  });

  it('pushes a cancellation with the refund amount', async () => {
    await notifyBookingCancelled({
      bookingId: 'bk_1',
      policyTier: 'FREE_24H',
      refundAmountGhs: 150,
    });

    expect(sendPushToCustomer).toHaveBeenCalledWith(
      expect.objectContaining({
        template: 'booking-cancelled',
        data: expect.objectContaining({ refundAmountGhs: 150 }),
      }),
    );
  });

  it('pushes a no-show notice with the fee', async () => {
    await notifyNoShow({ bookingId: 'bk_1', feeGhs: 50 });

    expect(sendPushToCustomer).toHaveBeenCalledWith(
      expect.objectContaining({
        template: 'no-show',
        data: expect.objectContaining({ feeGhs: 50 }),
      }),
    );
  });

  it('pushes a loyalty tier-up', async () => {
    await notifyLoyaltyTierUp({ customerId: 'cust_1', newTier: 'SILVER' });

    expect(sendPushToCustomer).toHaveBeenCalledWith(
      expect.objectContaining({ template: 'loyalty-tier-up' }),
    );
  });

  it('sends the email as well as the push — push never replaces email', async () => {
    await notifyBookingConfirmed('bk_1');

    expect(dispatchNotification).toHaveBeenCalledTimes(1);
    expect(sendPushToCustomer).toHaveBeenCalledTimes(1);
  });
});
