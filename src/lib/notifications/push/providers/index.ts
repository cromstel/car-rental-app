/**
 * Push provider exports — Phase 2.4
 *
 * Registers all push providers with the notification factory.
 * Import this module to auto-register all providers.
 */

import { registerPushProvider } from '@/lib/notifications/factory';
import { firebasePushProvider } from './firebase';
import { onesignalProvider } from './onesignal';

// Register all providers with the factory
registerPushProvider(firebasePushProvider);
registerPushProvider(onesignalProvider);

export { firebasePushProvider, onesignalProvider };
