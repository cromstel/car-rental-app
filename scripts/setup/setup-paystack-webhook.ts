/* eslint-disable no-console -- this script IS a console report; its output
   is the deliverable, so per-line disables would outnumber the code. */
import 'dotenv/config';

import { prisma } from '../src/lib/db/prisma';

/**
 * Paystack Webhook Setup — PRD §6.6 / IMPLEMENT.md §6.
 *
 * Without a registered webhook URL + PAYSTACK_WEBHOOK_SECRET:
 * - Payment webhooks are not confirmed, so bookings never transition
 *   from PENDING to CONFIRMED
 * - Card/MoMo charges are taken but bookings stay PENDING forever
 * - Webhook forgery returns 401 instead of 500 (security)
 *
 * This script updates .env with the required variables and provides
 * instructions for registering the webhook in the Paystack dashboard.
 */

const BASE = process.env.VERIFY_BASE_URL ?? 'http://localhost:3005';

let failures = 0;
const check = (label: string, actual: unknown, expected: unknown) => {
  const ok = String(actual) === String(expected);
  if (!ok) failures += 1;
  console.log(
    `${ok ? '  ok  ' : '  FAIL'} ${label}${ok ? '' : ` — expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`}`,
  );
};

const main = async () => {
  console.log('🔐 Paystack Webhook Setup\n');

  // Read current .env values
  const fs = require('fs');
  const path = require('path');
  const envPath = path.resolve(' .env');
  let envContent = '';
  if (fs.existsSync(envPath)) {
    envContent = fs.readFileSync(envPath, 'utf-8');
  }

  const currentWebhookSecret = envContent.match(/PAYSTACK_WEBHOOK_SECRET=([^\n]+)/)?.[1];
  const currentWebhookUrl = envContent.match(/NEXT_PUBLIC_PAYSTACK_WEBHOOK_URL=([^\n]+)/)?.[1];

  console.log('Current .env values:\n');
  console.log(`  PAYSTACK_WEBHOOK_SECRET: ${currentWebhookSecret || 'NOT SET'}`);
  console.log(`  NEXT_PUBLIC_PAYSTACK_WEBHOOK_URL: ${currentWebhookUrl || 'NOT SET'}\n`);

  const readline = require('readline');
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  const ask = (question: string) =>
    new Promise<string>((resolve) => rl.question(question, (ans) => resolve(ans)));

  let webhookSecret = currentWebhookSecret;
  let webhookUrl = currentWebhookUrl;

  if (!webhookSecret) {
    const secret = await ask('Enter Paystack webhook secret: ');
    webhookSecret = secret;
  }

  if (!webhookUrl) {
    const url = await ask('Enter Paystack webhook URL (e.g., https://yourdomain.com/api/payments/paystack/webhook): ');
    webhookUrl = url;
  }

  // Update .env
  if (currentWebhookSecret !== webhookSecret) {
    envContent = envContent.replace(
      /PAYSTACK_WEBHOOK_SE=.*/m,
      `PAYSTACK_WEBHOOK_SECRET=${webhookSecret}`,
    );
  }

  if (currentWebhookUrl !== webhookUrl) {
    envContent = envContent.replace(
      /NEXT_PUBLIC_PAYSTACK_WEBHOOK_URL=.*/m,
      `NEXT_PUBLIC_PAYSTACK_WEBHOOK_URL=${webhookUrl}`,
    );
  }

  fs.writeFileSync(envPath, envContent, 'utf-8');

  console.log('\n✅ .env updated\n');

  console.log('📋 Next steps:\n');
  console.log('1. Register the webhook URL in Paystack dashboard:');
  console.log(`   ${webhookUrl}`);
  console.log('   - Go to: https://dashboard.paystack.co/settings/webhooks');
  console.log('   - Add the URL above as your webhook endpoint');
  console.log('   - Select events: charge.success, charge.refund, transfer.success');
  console.log('2. Ensure the webhook secret matches what Paystack provides');
  console.log('3. Restart your server after making these changes');
  console.log('\n🔒 Security: Never commit the webhook secret to version control.');
  console.log('   Add .env to .gitignore if not already present.\n');

  check('PAYSTACK_WEBHOOK_SECRET is set', !!webhookSecret, 'SET');
  check('NEXT_PUBLIC_PAYSTACK_WEBHOOK_URL is set', !!webhookUrl, 'SET');

  console.log('\n📊 Results: ' + (failures === 0 ? 'ALL PASSED' : `${failures} FAILED`));

  rl.close();
};

main();