import { describe, it, expect, vi } from 'vitest';
import { verifyDiditWebhookSignature } from '@/lib/didit';
import * as didit from '@/lib/didit';

describe('Didit Standalone APIs & Integration Unit Tests', () => {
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

  it('should export all standalone verification functions', () => {
    expect(typeof didit.verifyIdDocument).toBe('function');
    expect(typeof didit.verifyProofOfAddress).toBe('function');
    expect(typeof didit.verifyDatabaseValidation).toBe('function');
    expect(typeof didit.verifyDocumentAI).toBe('function');
    expect(typeof didit.verifyPassiveLiveness).toBe('function');
    expect(typeof didit.verifyFaceMatch).toBe('function');
    expect(typeof didit.verifyFaceSearch).toBe('function');
    expect(typeof didit.verifyAgeEstimation).toBe('function');
    expect(typeof didit.verifyAML).toBe('function');
    expect(typeof didit.kybSearch).toBe('function');
    expect(typeof didit.kybSelect).toBe('function');
    expect(typeof didit.kybShareholders).toBe('function');
    expect(typeof didit.kybUbo).toBe('function');
    expect(typeof didit.sendEmailOtp).toBe('function');
    expect(typeof didit.checkEmailOtp).toBe('function');
    expect(typeof didit.sendPhoneOtp).toBe('function');
    expect(typeof didit.checkPhoneOtp).toBe('function');
    expect(typeof didit.checkBankAccount).toBe('function');
    expect(typeof didit.getMessagesConversations).toBe('function');
    expect(typeof didit.updateMessageConversation).toBe('function');
  });
});
