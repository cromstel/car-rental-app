import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * A failed notification is logged — except under test, where the same
 * failure is silent.
 *
 * **The rule.** `lib/notifications/events.ts` swallows every
 * notification failure; that never changes. What changes with the
 * environment is whether the failure is *logged*. In production a
 * provider outage must be loud, because nobody is watching a test run
 * to notice that pushes have stopped working. Under test it must be
 * silent, because a test that makes a provider fail does so on purpose,
 * and six lines of red output per run are noise that teaches a reader
 * to ignore red output.
 *
 * **Why the failure is still observable under test.** The swallow
 * itself is asserted directly — the promise resolves, and the email
 * still goes out alongside the failed push. That is the behaviour that
 * matters, and it is checked by `push-event-wiring.test.ts`. This file
 * checks the other half: that the log line is gone under test, and
 * that it comes back the moment the environment says it should.
 */

const {
  loggerError,
  dispatchNotification,
  sendPushToCustomer,
  bookingFindUnique,
  branchFindUnique,
} = vi.hoisted(() => ({
  loggerError: vi.fn(),
  dispatchNotification: vi.fn(),
  sendPushToCustomer: vi.fn(),
  bookingFindUnique: vi.fn(),
  branchFindUnique: vi.fn(),
}));

vi.mock('@/lib/logger', () => ({
  getLogger: () => ({
    error: loggerError,
    warn: vi.fn(),
    info: vi.fn(),
    debug: vi.fn(),
  }),
}));

vi.mock('@/lib/db/prisma', () => ({
  prisma: {
    booking: { findUnique: bookingFindUnique },
    branch: { findUnique: branchFindUnique },
    customer: { findUnique: vi.fn() },
    pushDevice: { findMany: vi.fn().mockResolvedValue([]), deleteMany: vi.fn() },
    user: { findMany: vi.fn().mockResolvedValue([]) },
    invoice: { findUnique: vi.fn().mockResolvedValue(null) },
  },
}));

vi.mock('@/lib/notifications/dispatcher', () => ({
  dispatchNotification: (...args: unknown[]) => dispatchNotification(...args),
}));

vi.mock('@/lib/notifications/sms', () => ({
  sendSms: vi.fn().mockResolvedValue({ id: null }),
}));

vi.mock('@/lib/notifications/push', () => ({
  sendPushToCustomer: (...args: unknown[]) => sendPushToCustomer(...args),
}));

import { notifyBookingConfirmed } from '@/lib/notifications/events';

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

beforeEach(() => {
  vi.clearAllMocks();
  bookingFindUnique.mockResolvedValue({ ...BOOKING, customer: CUSTOMER, vehicle: VEHICLE });
  branchFindUnique.mockResolvedValue({
    id: 'branch_1',
    name: 'Accra Main Branch',
    contactPhone: '+233302000000',
  });
  dispatchNotification.mockResolvedValue(undefined);
  sendPushToCustomer.mockRejectedValue(new Error('push service unreachable'));
});

/**
 * `vi.stubEnv` rather than assigning `process.env.NODE_ENV` directly:
 * Next.js types `NODE_ENV` as a read-only literal union, and these tests
 * need values both inside and outside it.
 */
afterEach(() => {
  vi.unstubAllEnvs();
});

describe('a failed notification under test', () => {
  it('still swallows the failure — the email still goes out', () => {
    // The guarantee itself, which must not depend on the environment.
    return expect(notifyBookingConfirmed('bk_1'))
      .resolves.toBeUndefined()
      .then(() => {
        expect(dispatchNotification).toHaveBeenCalledTimes(1);
      });
  });

  it('does not print the failure to the log', async () => {
    // This is the noise the whole change is about. The push provider
    // fails on purpose in this test; the reader of the test output
    // should not have to scroll past six ERROR lines to find out
    // whether the suite passed.
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('VITEST', 'true');

    await notifyBookingConfirmed('bk_1');

    expect(loggerError).not.toHaveBeenCalled();
  });
});

describe('a failed notification in production', () => {
  it('logs the failure, with the notification label and the reason', async () => {
    // The other half of the rule, and the half that matters more: a
    // real provider outage must be visible in the logs.
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('VITEST', 'true');

    await notifyBookingConfirmed('bk_1');

    expect(loggerError).toHaveBeenCalledTimes(1);
    const [context, message] = loggerError.mock.calls[0] as [Record<string, unknown>, string];
    expect(context).toMatchObject({
      notification: 'booking-confirmation-push',
      bookingId: 'bk_1',
      errorName: 'Error',
      errorMessage: 'push service unreachable',
    });
    expect(message).toBe('Notification failed: booking-confirmation-push');
  });
});
