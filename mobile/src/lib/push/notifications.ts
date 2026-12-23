import * as Device from 'expo-device';
import { Notifications, AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { apiJson } from '@/lib/api/client';

/**
 * Push notification setup for the app — PRD §6.13 (Android app), §6.15.
 *
 * The server sends through the Expo push service
 * (`POST https://exp.host/--/api/v2/push/send`, see
 * `src/lib/notifications/providers/expo-push.ts` on the web side). The
 * app's half of that contract is:
 *
 *   1. create the Android notification channel (Android 8+ will not
 *      display a notification that names no channel, and the channel
 *      must exist before the permission prompt will appear on Android
 *      13+);
 *   2. ask for permission;
 *   3. fetch the Expo push token and register it with
 *      `POST /api/customers/me/push-token`;
 *   4. show notifications that arrive while the app is open;
 *   5. deep-link on tap (see `usePushTapNavigation`).
 *
 * Everything here is best-effort: a customer who denies permission, or
 * who is running in Expo Go where remote push is unavailable, still has
 * email and SMS, so none of these failures is surfaced to the user.
 */

/** The channel the server addresses on Android — must match
 *  `PUSH_ANDROID_CHANNEL_ID` in src/lib/notifications/push.ts. */
export const ANDROID_CHANNEL_ID = 'bookings';

/**
 * Configure how a notification is presented while the app is in the
 * foreground. Without a handler nothing is shown at all — the
 * notification is dropped into the tray silently.
 */
export const configureNotificationHandler = (): void => {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
};

/**
 * Create the Android notification channel, if we are on Android.
 * `IMPORTANCE_HIGH` because the pushes this app sends are time-boxed
 * reminders and confirmations, not marketing.
 */
export const ensureAndroidChannel = async (): Promise<void> => {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
    name: 'Bookings',
    importance: AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: '#208AEF',
  });
};

/**
 * Ask for permission and return the Expo push token, or null when it is
 * unavailable (permission denied, not a physical device, Expo Go).
 */
export const getPushToken = async (): Promise<string | null> => {
  if (!Device.isDevice) {
    // Push only works on a physical device; the emulator/simulator and
    // web builds get email/SMS only.
    return null;
  }

  const current = await Notifications.getPermissionsAsync();
  let status = current.status;
  if (status !== 'granted') {
    const requested = await Notifications.requestPermissionsAsync();
    status = requested.status;
  }
  if (status !== 'granted') return null;

  try {
    const token = await Notifications.getExpoPushTokenAsync();
    return token.data;
  } catch {
    // No EAS project id configured, or offline — the token simply cannot
    // be fetched right now. Not an error the user can act on.
    return null;
  }
};

/**
 * Register the device with the server so it can receive pushes.
 *
 * Called after sign-in (and on app start when already signed in). The
 * customer id is taken from the session server-side, never sent.
 */
export const registerPushToken = async (): Promise<void> => {
  await ensureAndroidChannel();
  const token = await getPushToken();
  if (!token) return;

  await apiJson<{ device: { id: string } }>('/api/customers/me/push-token', {
    method: 'POST',
    body: JSON.stringify({
      token,
      platform: Platform.OS === 'ios' ? 'IOS' : 'ANDROID',
    }),
  });
};

/**
 * Remove the device from the server — called on sign-out, so a phone
 * that changes hands does not keep receiving the previous owner's
 * booking notifications.
 */
export const unregisterPushToken = async (): Promise<void> => {
  const token = await getPushToken();
  if (!token) return;
  try {
    await apiJson<{ removed: number }>('/api/customers/me/push-token', {
      method: 'DELETE',
      body: JSON.stringify({ token }),
    });
  } catch {
    // Sign-out must not fail because the push token could not be removed;
    // the server also drops tokens Expo reports as unregistered.
  }
};