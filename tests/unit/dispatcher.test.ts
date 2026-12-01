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
    });

    expect(consoleSpy).toHaveBeenCalled();
    consoleSpy.mockRestore();
  });
});
