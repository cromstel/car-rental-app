import { describe, it, expect, vi } from 'vitest';
import { dispatchNotification } from '@/lib/notifications/dispatcher';

describe('Automated Notification & Reminder Dispatcher', () => {
  it('should dispatch email and sms successfully', async () => {
    const consoleSpy = vi.spyOn(console, 'info').mockImplementation(() => {});

    await dispatchNotification({
      recipientEmail: 'test@example.com',
      recipientPhone: '+233200000000',
      template: 'booking-confirmation',
      smsTemplate: 'phone-verification-otp',
      data: {
        bookingId: 'bk_123',
        startDate: '2026-01-01',
        endDate: '2026-01-05',
      },
      smsData: { otp: '123456' },
    });

    expect(consoleSpy).toHaveBeenCalled();
    consoleSpy.mockRestore();
  });

  it('should send only the email when no sms template is given', async () => {
    const consoleSpy = vi.spyOn(console, 'info').mockImplementation(() => {});

    await dispatchNotification({
      recipientEmail: 'test@example.com',
      recipientPhone: '+233200000000',
      template: 'booking-confirmation',
      data: {
        bookingId: 'bk_123',
        startDate: '2026-01-01',
        endDate: '2026-01-05',
      },
    });

    // Exactly one dev-stub line: the email. The phone number is present
    // but there is no SMS template, so no SMS may be sent.
    expect(consoleSpy).toHaveBeenCalledTimes(1);
    expect(consoleSpy.mock.calls[0][0]).toContain('[dev email]');
    consoleSpy.mockRestore();
  });

  it('should refuse to send an sms without its own payload', async () => {
    const consoleSpy = vi.spyOn(console, 'info').mockImplementation(() => {});

    await expect(
      dispatchNotification({
        recipientEmail: 'test@example.com',
        recipientPhone: '+233200000000',
        template: 'booking-confirmation',
        smsTemplate: 'phone-verification-otp',
        data: {
          bookingId: 'bk_123',
          startDate: '2026-01-01',
          endDate: '2026-01-05',
        },
        // @ts-expect-error — the guard below is the point of this test.
        smsData: undefined,
      }),
    ).rejects.toThrow(/without smsData/);

    consoleSpy.mockRestore();
  });
});
