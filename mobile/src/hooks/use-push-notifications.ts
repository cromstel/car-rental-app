import { useEffect } from 'react';
import { useRouter } from 'expo-router';
import * as Notifications from 'expo-notifications';

import { useSession } from '@/lib/session/session-context';
import { configureNotificationHandler, registerPushToken } from '@/lib/push/notifications';

/**
 * Register for push notifications once the customer is signed in, and
 * deep-link when a notification is tapped.
 *
 * **Registration is tied to the session.** The token belongs to the
 * account that is signed in, so it is registered when a session
 * appears and the app is asked to stop receiving pushes when it goes
 * away. Registering before sign-in would file the device against
 * nobody, and the server derives the customer from the session anyway.
 *
 * **The tap handler is registered once, at the root**, not per screen —
 * a notification can arrive while the app is closed, and the tap must
 * land on the right screen regardless of where the user was.
 *
 * The deep-link payload is the server's contract
 * (`src/lib/notifications/push-templates.ts`): `screen: 'booking'` with a
 * `bookingId`, or `screen: 'loyalty'`. Anything else is ignored rather
 * than guessed at.
 */
export const usePushNotifications = (): void => {
  const { status } = useSession();
  const router = useRouter();

  // The foreground handler must be installed before any notification
  // arrives, and it is process-wide rather than per-component.
  useEffect(() => {
    configureNotificationHandler();
  }, []);

  // Register the device once a session exists.
  useEffect(() => {
    if (status !== 'authenticated') return;
    registerPushToken().catch(() => {
      // Best-effort: email and SMS still reach the customer.
    });
  }, [status]);

  // Handle taps. The subscription is removed on unmount so the root
  // layout does not accumulate listeners across hot reloads.
  useEffect(() => {
    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data as
        { screen?: string; bookingId?: string } | undefined;
      if (!data?.screen) return;

      if (data.screen === 'booking' && data.bookingId) {
        router.push({ pathname: '/(app)/bookings/[id]', params: { id: data.bookingId } });
        return;
      }
      if (data.screen === 'loyalty') {
        router.push('/(app)/loyalty');
      }
    });

    return () => subscription.remove();
  }, [router]);
};
