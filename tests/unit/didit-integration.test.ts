import { describe, it, expect, vi } from 'vitest';
import { verifyDiditWebhookSignature } from '@/lib/didit';

describe('Didit Integration Unit Tests', () => {
  it('should validate webhook signature correctly', () => {
    process.env.DIDIT_WEBHOOK_SECRET = 'test_secret';
    const body = JSON.stringify({ event_id: '123', session_id: 'sess_1', status: 'Approved' });
    const timestamp = Math.floor(Date.now() / 1000).toString();

    const crypto = require('crypto');
    const signature = crypto.createHmac('sha256', 'test_secret').update(body).digest('hex');

    const isValid = verifyDiditWebhookSignature(body, signature, timestamp);
    expect(isValid).toBe(true);
  });

  it('should reject expired timestamps', () => {
    process.env.DIDIT_WEBHOOK_SECRET = 'test_secret';
    const body = JSON.stringify({ event_id: '123' });
    const oldTimestamp = (Math.floor(Date.now() / 1000) - 400).toString();

    const crypto = require('crypto');
    const signature = crypto.createHmac('sha256', 'test_secret').update(body).digest('hex');

    const isValid = verifyDiditWebhookSignature(body, signature, oldTimestamp);
    expect(isValid).toBe(false);
  });
});
