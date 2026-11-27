/**
 * Email provider exports — Phase 2.2
 *
 * Registers all email providers with the notification factory.
 * Import this module to auto-register all providers.
 */

import { registerEmailProvider } from '@/lib/notifications/factory';
import { sendgridProvider } from './sendgrid';
import { mailgunProvider } from './mailgun';
import { postmarkProvider } from './postmark';
import { smtpProvider } from './smtp';
import { gmailProvider } from './gmail';

// Register all providers with the factory
registerEmailProvider(sendgridProvider);
registerEmailProvider(mailgunProvider);
registerEmailProvider(postmarkProvider);
registerEmailProvider(smtpProvider);
registerEmailProvider(gmailProvider);

export { sendgridProvider, mailgunProvider, postmarkProvider, smtpProvider, gmailProvider };
