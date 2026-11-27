/**
 * SMS provider exports — Phase 2.3
 *
 * Registers all SMS providers with the notification factory.
 * Import this module to auto-register all providers.
 */

import { registerSmsProvider } from '@/lib/notifications/factory';
import { twilioProvider } from './twilio';
import { vonageProvider } from './vonage';
import { africaTalkingProvider } from './africa-talking';

// Register all providers with the factory
registerSmsProvider(twilioProvider);
registerSmsProvider(vonageProvider);
registerSmsProvider(africaTalkingProvider);

export { twilioProvider, vonageProvider, africaTalkingProvider };
