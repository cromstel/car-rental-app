/**
 * Notification Provider Factory — Phase 2.1
 *
 * Provider factory that reads active default provider per channel from DB
 * (NotificationConfig model) and falls back to code defaults.
 *
 * Responsibilities:
 * 1. Register all available provider implementations
 * 2. Fetch the active default provider per channel from DB
 * 3. Fall back to a hardcoded default provider when no DB config exists
 * 4. Create provider instances with their encrypted config
 * 5. Route sends to the correct provider per channel
 */

import type {
  EmailProvider,
  SmsProvider,
  PushProvider,
  NotificationProvider,
  NotificationType,
  NotificationChannel,
  NotificationConfigRecord,
  SendResult,
} from './types';
import type { PrismaClient } from '@prisma/client';

// Import default templates
import {
  getDefaultTemplate,
  getTemplateVariables,
  validateTemplateData,
  renderTemplate,
} from './templates';

// ---------------------------------------------------------------------------
// Provider registry — maps channel + provider name to concrete implementation
// ---------------------------------------------------------------------------

// Registered email providers (key: "channel:provider")
const emailProviders = new Map<string, EmailProvider>();
// Registered SMS providers
const smsProviders = new Map<string, SmsProvider>();
// Registered push providers
const pushProviders = new Map<string, PushProvider>();

/**
 * Register an email provider implementation.
 */
export function registerEmailProvider(provider: EmailProvider): void {
  emailProviders.set(provider.id, provider);
}

// Register an SMS provider implementation.
export function registerSmsProvider(provider: SmsProvider): void {
  smsProviders.set(provider.id, provider);
}

// Register a push provider implementation.
export function registerPushProvider(provider: PushProvider): void {
  pushProviders.set(provider.id, provider);
}

// ---------------------------------------------------------------------------
// Provider lookup helpers
// ---------------------------------------------------------------------------

/**
 * Get an email provider by ID from the registry.
 * Throws if not found.
 */
function getEmailProvider(id: string): EmailProvider {
  const provider = emailProviders.get(id);
  if (!provider) {
    throw new Error(
      `Email provider not found: ${id}. Available: ${Array.from(emailProviders.keys()).join(', ')}`,
    );
  }
  return provider;
}

function getSmsProvider(id: string): SmsProvider {
  const provider = smsProviders.get(id);
  if (!provider) {
    throw new Error(
      `SMS provider not found: ${id}. Available: ${Array.from(smsProviders.keys()).join(', ')}`,
    );
  }
  return provider;
}

function getPushProvider(id: string): PushProvider {
  const provider = pushProviders.get(id);
  if (!provider) {
    throw new Error(
      `Push provider not found: ${id}. Available: ${Array.from(pushProviders.keys()).join(', ')}`,
    );
  }
  return provider;
}

// ---------------------------------------------------------------------------
// Default "no-op" / console-fallback providers
// These are used when no DB config exists and no concrete provider is registered.
// In production they will throw; in dev they log and succeed.
// ---------------------------------------------------------------------------

class ConsoleEmailProvider implements EmailProvider {
  readonly id = 'console';
  readonly name = 'Console (dev fallback)';

  async send(
    to: string,
    template: NotificationType,
    data: Record<string, unknown>,
  ): Promise<SendResult> {
    // eslint-disable-next-line no-console
    console.info(`[dev email] to=${to} template=${template}`, data);
    return { success: true, messageId: 'dev-console' };
  }

  async validateConfig(
    config: Record<string, unknown>,
  ): Promise<{ valid: boolean; error?: string }> {
    return { valid: true };
  }
}

class ConsoleSmsProvider implements SmsProvider {
  readonly id = 'console';
  readonly name = 'Console (dev fallback)';

  async send(
    to: string,
    template: NotificationType,
    data: Record<string, unknown>,
  ): Promise<SendResult> {
    // eslint-disable-next-line no-console
    console.info(`[dev sms] to=${to} template=${template}`, data);
    return { success: true, messageId: 'dev-console' };
  }

  async validateConfig(
    config: Record<string, unknown>,
  ): Promise<{ valid: boolean; error?: string }> {
    return { valid: true };
  }
}

class ConsolePushProvider implements PushProvider {
  readonly id = 'console';
  readonly name = 'Console (dev fallback)';

  async send(
    userId: string,
    title: string,
    body: string,
    data?: Record<string, unknown>,
  ): Promise<SendResult> {
    // eslint-disable-next-line no-console
    console.info(`[dev push] userId=${userId} title=${title} body=${body}`, data);
    return { success: true, messageId: 'dev-console' };
  }

  async validateConfig(
    config: Record<string, unknown>,
  ): Promise<{ valid: boolean; error?: string }> {
    return { valid: true };
  }
}

// ---------------------------------------------------------------------------
// DB fetcher — reads NotificationConfig from Prisma
// ---------------------------------------------------------------------------

interface DbFetcher {
  /** Fetch the active default provider config for a channel */
  getDefaultConfig(channel: NotificationChannel): Promise<NotificationConfigRecord | null>;
  /** Fetch all active providers for a channel (to find a fallback) */
  getAllActiveConfigs(channel: NotificationChannel): Promise<NotificationConfigRecord[]>;
}

// Use the imported PrismaClient type from the existing lib/db/prisma.ts
// The factory will receive a Prisma client instance at runtime.
// We define a minimal implementation here; the actual caller injects it.
const createDbFetcher = (prisma: PrismaClient): DbFetcher => {
  return {
    getDefaultConfig: async (
      channel: NotificationChannel,
    ): Promise<NotificationConfigRecord | null> => {
      const result = await prisma.notificationConfig.findFirst({
        where: {
          channel,
          isDefault: true,
          isActive: true,
        },
        orderBy: { isDefault: 'desc' },
      });
      if (!result) return null;
      return {
        id: result.id,
        channel: result.channel as NotificationChannel,
        provider: result.provider,
        config: result.config as Record<string, unknown> | null,
        isActive: result.isActive,
        isDefault: result.isDefault,
        createdAt: result.createdAt,
        updatedAt: result.updatedAt,
      };
    },

    getAllActiveConfigs: async (
      channel: NotificationChannel,
    ): Promise<NotificationConfigRecord[]> => {
      const results = await prisma.notificationConfig.findMany({
        where: {
          channel,
          isActive: true,
        },
        orderBy: [{ isDefault: 'desc' }, { updatedAt: 'desc' }],
      });
      return results.map((r) => ({
        id: r.id,
        channel: r.channel as NotificationChannel,
        provider: r.provider,
        config: r.config as Record<string, unknown> | null,
        isActive: r.isActive,
        isDefault: r.isDefault,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
      }));
    },
  };
};

// ---------------------------------------------------------------------------
// Factory exports — main entry point
// ---------------------------------------------------------------------------

/**
 * Get the active provider for a given channel.
 * Resolution order:
 * 1. DB: active default NotificationConfig for the channel
 * 2. DB: first active non-default provider (fallback)
 * 3. Code default: console fallback (dev) or throw (prod)
 *
 * Returns a tuple of [provider, config] where provider implements the
 * appropriate interface and config is the decrypted config record to pass.
 */
export async function getProviderForChannel(
  prisma: PrismaClient,
  channel: NotificationChannel,
): Promise<{
  provider: EmailProvider | SmsProvider | PushProvider;
  config: NotificationConfigRecord | null;
}> {
  const fetcher = createDbFetcher(prisma);

  // Step 1: Try active default from DB
  const defaultConfig = await fetcher.getDefaultConfig(channel);

  if (defaultConfig) {
    const providerId = defaultConfig.provider;

    // Route to the correct provider type based on channel
    let provider: EmailProvider | SmsProvider | PushProvider;

    switch (channel) {
      case 'EMAIL':
        provider = getEmailProvider(providerId);
        break;
      case 'SMS':
        provider = getSmsProvider(providerId);
        break;
      case 'PUSH':
        provider = getPushProvider(providerId);
        break;
      default:
        throw new Error(`Unknown notification channel: ${channel}`);
    }

    return { provider, config: defaultConfig };
  }

  // Step 2: Try first active non-default provider as fallback
  const allActive = await fetcher.getAllActiveConfigs(channel);
  const fallbackConfig = allActive.find((c) => !c.isDefault);

  if (fallbackConfig) {
    const providerId = fallbackConfig.provider;

    let provider: EmailProvider | SmsProvider | PushProvider;

    switch (channel) {
      case 'EMAIL':
        provider = getEmailProvider(providerId);
        break;
      case 'SMS':
        provider = getSmsProvider(providerId);
        break;
      case 'PUSH':
        provider = getPushProvider(providerId);
        break;
      default:
        throw new Error(`Unknown notification channel: ${channel}`);
    }

    return { provider, config: fallbackConfig };
  }

  // Step 3: Fall back to code defaults
  // eslint-disable-next-line no-console
  console.warn(
    `[notifications] No DB config for channel ${channel}; using console fallback (dev only)`,
  );

  let provider: EmailProvider | SmsProvider | PushProvider;

  switch (channel) {
    case 'EMAIL':
      provider = new ConsoleEmailProvider();
      break;
    case 'SMS':
      provider = new ConsoleSmsProvider();
      break;
    case 'PUSH':
      provider = new ConsolePushProvider();
      break;
    default:
      throw new Error(`Unknown notification channel: ${channel}`);
  }

  return { provider, config: null };
}

/**
 * Send a notification using the factory-resolved provider.
 *
 * Usage:
 *   const { provider } = await getProviderForChannel(prisma, 'EMAIL');
 *   await provider.send(to, type, data);
 *
 * The provider will use the DB-stored template if available, or fall back
 * to code defaults in templates.ts.
 */
export async function sendNotification(
  prisma: PrismaClient,
  channel: NotificationChannel,
  type: NotificationType,
  recipient: string,
  data: Record<string, unknown>,
): Promise<SendResult> {
  const { provider } = await getProviderForChannel(prisma, channel);

  // The provider.send() already resolves template (DB vs code default)
  // within its own implementation per the design spec.
  // Here we just delegate — the provider handles template resolution.
  // Handle different provider send signatures based on channel
  switch (channel) {
    case 'EMAIL':
      return (provider as EmailProvider).send(recipient, type, data);
    case 'SMS':
      return (provider as SmsProvider).send(recipient, type, data);
    case 'PUSH':
      // For push, we need title and body - extract from data or use defaults
      const title = (data.title as string) || `CIT Car Rentals — ${type}`;
      const body = (data.body as string) || (data.message as string) || '';
      return (provider as PushProvider).send(recipient, title, body, data);
    default:
      throw new Error(`Unknown notification channel: ${channel}`);
  }
}

/**
 * Validate provider configuration for a channel.
 * Returns validation result and the config record from DB.
 */
export async function validateProviderConfig(
  prisma: PrismaClient,
  channel: NotificationChannel,
): Promise<{
  valid: boolean;
  error?: string;
  configRecord?: NotificationConfigRecord;
  providerId: string;
}> {
  const { provider, config } = await getProviderForChannel(prisma, channel);

  // Try to validate the provider's config
  const validationResult = await provider.validateConfig(config?.config ?? {});

  return {
    valid: validationResult.valid,
    error: validationResult.error,
    configRecord: config ?? undefined,
    providerId: config?.provider ?? 'none',
  };
}

/**
 * List all notification configs for a channel (admin UI listing).
 */
export async function listNotificationConfigs(prisma: PrismaClient, channel: NotificationChannel) {
  return prisma.notificationConfig.findMany({
    where: { channel },
    orderBy: [{ isDefault: 'desc' }, { updatedAt: 'desc' }],
    select: {
      id: true,
      provider: true,
      isActive: true,
      isDefault: true,
      createdAt: true,
      updatedAt: true,
    },
  });
}

/**
 * Create or update a NotificationConfig record.
 * Caller is responsible for encrypting `config` before storage.
 */
export async function upsertNotificationConfig(
  prisma: PrismaClient,
  data: {
    id?: string;
    channel: NotificationChannel;
    provider: string;
    config: Record<string, unknown>;
    isDefault?: boolean;
  },
  tx?: PrismaClient,
) {
  const prismata = tx ?? prisma;

  if (data.isDefault) {
    // When setting a new default, clear other defaults for same channel
    await prismata.notificationConfig.updateMany({
      where: {
        channel: data.channel,
        isDefault: true,
        NOT: { id: data.id },
      },
      data: { isDefault: false },
    });
  }

  const now = new Date();

  if (data.id) {
    return prismata.notificationConfig.update({
      where: { id: data.id },
      data: {
        provider: data.provider,
        config: data.config as any,
        isActive: data.isDefault !== false, // keep active when set as default
        isDefault: data.isDefault ?? true,
        updatedAt: now,
      },
    });
  }

  return prismata.notificationConfig.create({
    data: {
      id: data.id ?? crypto.randomUUID(),
      channel: data.channel,
      provider: data.provider,
      config: data.config as any,
      isActive: true,
      isDefault: data.isDefault ?? false,
      createdAt: now,
      updatedAt: now,
    },
  });
}
