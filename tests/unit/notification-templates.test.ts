import { describe, expect, it } from 'vitest';
import {
  renderTemplate,
  getDefaultTemplate,
  validateTemplateData,
} from '@/lib/notifications/templates';

describe('Notification Templates & Rendering — PRD §6.15', () => {
  describe('renderTemplate', () => {
    it('replaces double-curly placeholders with data values', () => {
      const templateStr =
        'Hello {{customerName}}, your booking {{bookingReference}} is confirmed for {{startDate}}.';

      const result = renderTemplate(templateStr, {
        customerName: 'Kwame Mensah',
        bookingReference: 'CIT-2026-9999',
        startDate: '2026-12-01',
      });

      expect(result).toBe(
        'Hello Kwame Mensah, your booking CIT-2026-9999 is confirmed for 2026-12-01.',
      );
    });

    it('leaves unprovided variables as placeholder gracefully', () => {
      const templateStr = 'Hello {{customerName}}, ref {{bookingReference}}.';

      const result = renderTemplate(templateStr, {
        customerName: 'Ama Serwaa',
      });

      expect(result).toBe('Hello Ama Serwaa, ref {{bookingReference}}.');
    });
  });

  describe('getDefaultTemplate', () => {
    it('returns default template for booking_confirmation email', () => {
      const t = getDefaultTemplate('booking_confirmation', 'email');
      expect(t).toBeDefined();
      expect(t?.subject).toContain('Booking Confirmation');
      expect(t?.body).toContain('{{bookingReference}}');
    });

    it('returns default template for otp_sms', () => {
      const t = getDefaultTemplate('otp_sms', 'sms');
      expect(t).toBeDefined();
      expect(t?.body).toContain('{{code}}');
    });
  });

  describe('validateTemplateData', () => {
    it('returns empty array when all required variables are present', () => {
      const missing = validateTemplateData('otp_email', { code: '123456', expiresInMinutes: 10 });
      expect(missing).toHaveLength(0);
    });

    it('reports missing variables when required data is absent', () => {
      const missing = validateTemplateData('otp_email', { code: '123456' });
      expect(missing).toEqual(['expiresInMinutes']);
    });
  });
});
