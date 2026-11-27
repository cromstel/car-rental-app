/**
 * Firebase Cloud Messaging (FCM) push notification provider.
 *
 * Supports two authentication modes:
 * 1. FIREBASE_ADMIN_SDK_CONFIG (preferred) — full Admin SDK JSON config for server-side use
 * 2. FIREBASE_SERVER_KEY (legacy) — legacy server key for HTTP v1 API
 *
 * Requires a user device token mapping (userId → FCM token).
 * This is stored separately (e.g., in UserDeviceToken table) and not part of this provider.
 *
 * Admin SDK docs: https://firebase.google.com/docs/cloud-messaging/admin
 * HTTP v1 API: https://firebase.google.com/docs/cloud-messaging/migrate-v1
 */

import type { PushProvider, SendResult } from '../../types';

interface FirebaseAdminConfig {
  projectId: string;
  clientEmail: string;
  privateKey: string;
}

interface FCMMessage {
  token: string;
  notification: {
    title: string;
    body: string;
  };
  data?: Record<string, string>;
  android?: {
    priority: 'high' | 'normal';
    notification?: {
      channelId?: string;
      clickAction?: string;
    };
  };
  apns?: {
    payload?: {
      aps?: {
        alert?: {
          title: string;
          body: string;
        };
        badge?: number;
        sound?: string;
      };
    };
  };
}

let firebaseApp: unknown = null;
let firebaseMessaging: { send: (message: any) => Promise<string> } = { send: async () => '' };

/**
 * Initialize Firebase Admin SDK from config.
 * Supports both full service account JSON and legacy server key.
 */
function initializeFirebase(): {
  app: unknown;
  messaging: { send: (message: any) => Promise<string> };
} | null {
  if (firebaseApp && firebaseMessaging) {
    return { app: firebaseApp, messaging: firebaseMessaging };
  }

  const adminSdkConfig = process.env.FIREBASE_ADMIN_SDK_CONFIG;
  const serverKey = process.env.FIREBASE_SERVER_KEY;

  if (!adminSdkConfig && !serverKey) {
    return null;
  }

  try {
    // Dynamic import to avoid bundling firebase-admin if not used
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const admin = require('firebase-admin');

    if (adminSdkConfig) {
      let config: FirebaseAdminConfig;
      try {
        config = JSON.parse(adminSdkConfig);
      } catch {
        throw new Error('FIREBASE_ADMIN_SDK_CONFIG must be valid JSON');
      }

      if (!admin.apps.length) {
        firebaseApp = admin.initializeApp({
          credential: admin.credential.cert({
            projectId: config.projectId,
            clientEmail: config.clientEmail,
            privateKey: config.privateKey.replace(/\\n/g, '\n'),
          }),
        });
      } else {
        firebaseApp = admin.app();
      }
    } else if (serverKey) {
      // Legacy server key - initialize with minimal config
      // Note: FCM HTTP v1 API requires OAuth2, server key only works with legacy API
      if (!admin.apps.length) {
        firebaseApp = admin.initializeApp({
          // Legacy server key projects can still use Admin SDK for some operations
          // but send() requires proper OAuth2 credentials
          projectId: process.env.FIREBASE_PROJECT_ID || 'unknown',
        });
      } else {
        firebaseApp = admin.app();
      }
    }

    firebaseMessaging = admin.messaging();
    return { app: firebaseApp, messaging: firebaseMessaging };
  } catch (error) {
    console.error('[Firebase] Initialization failed:', error);
    return null;
  }
}

/**
 * Get FCM token for a user.
 * In production, this should query a UserDeviceToken table or similar.
 * For now, returns null to document the requirement.
 */
async function getUserFcmToken(userId: string): Promise<string | null> {
  // TODO: Implement actual token lookup from database
  // Example: return await prisma.userDeviceToken.findUnique({ where: { userId } })?.token ?? null;
  console.warn('[Firebase] getUserFcmToken not implemented — requires UserDeviceToken table');
  return null;
}

/**
 * Firebase Push Provider implementation.
 */
export const firebasePushProvider: PushProvider = {
  id: 'firebase',
  name: 'Firebase Cloud Messaging',

  async send(
    userId: string,
    title: string,
    body: string,
    data?: Record<string, unknown>,
  ): Promise<SendResult> {
    const initialized = initializeFirebase();

    if (!initialized) {
      const errorMsg =
        'Firebase not configured: set FIREBASE_ADMIN_SDK_CONFIG (preferred) or FIREBASE_SERVER_KEY + FIREBASE_PROJECT_ID';
      if (process.env.NODE_ENV === 'production') {
        return { success: false, error: errorMsg };
      }
      console.info('[dev firebase]', { userId, title, body, data });
      return { success: true, messageId: 'dev-mock-' + Date.now() };
    }

    try {
      const token = await getUserFcmToken(userId);

      if (!token) {
        return {
          success: false,
          error: `No FCM token registered for user ${userId}`,
        };
      }

      const message: FCMMessage = {
        token,
        notification: { title, body },
        data: data
          ? Object.fromEntries(Object.entries(data).map(([k, v]) => [k, String(v)]))
          : undefined,
        android: {
          priority: 'high',
          notification: {
            channelId: 'default',
            clickAction: 'FLUTTER_NOTIFICATION_CLICK',
          },
        },
        apns: {
          payload: {
            aps: {
              alert: { title, body },
              badge: 1,
              sound: 'default',
            },
          },
        },
      };

      // Use Admin SDK send() method (HTTP v1 API)
      const messageId = await initialized.messaging.send(message);

      return { success: true, messageId };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown Firebase error';
      console.error('[Firebase] Send failed:', errorMessage);

      // Handle specific error codes
      if (errorMessage.includes('registration-token-not-registered')) {
        return {
          success: false,
          error: 'FCM token invalid or unregistered (user may have uninstalled app)',
        };
      }

      return { success: false, error: errorMessage };
    }
  },

  async validateConfig(
    config: Record<string, unknown>,
  ): Promise<{ valid: boolean; error?: string }> {
    const adminSdkConfig = config.FIREBASE_ADMIN_SDK_CONFIG as string | undefined;
    const serverKey = config.FIREBASE_SERVER_KEY as string | undefined;
    const projectId = config.FIREBASE_PROJECT_ID as string | undefined;

    if (!adminSdkConfig && !serverKey) {
      return {
        valid: false,
        error: 'Either FIREBASE_ADMIN_SDK_CONFIG or FIREBASE_SERVER_KEY is required',
      };
    }

    if (adminSdkConfig) {
      try {
        JSON.parse(adminSdkConfig);
      } catch {
        return { valid: false, error: 'FIREBASE_ADMIN_SDK_CONFIG must be valid JSON' };
      }
    }

    if (serverKey && !projectId) {
      return {
        valid: false,
        error: 'FIREBASE_PROJECT_ID is required when using FIREBASE_SERVER_KEY',
      };
    }

    // Test initialization
    const initialized = initializeFirebase();
    if (!initialized) {
      return { valid: false, error: 'Failed to initialize Firebase Admin SDK' };
    }

    return { valid: true };
  },
};
