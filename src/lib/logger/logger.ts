/**
 * Structured logger configuration — production-ready with error-level filtering,
 * request ID propagation, and contextual data. Replaces console.log in production.
 * Follows Pino best practices: structured JSON, serialization, no console.log in production.
 */

import pino, { type Level } from 'pino';

/**
 * Logger instance factory that respects development vs production environments.
 * In development: pretty transport with colors for better readability.
 * In production: structured JSON, error-level filtering only.
 */
let logger: pino.Logger;

function isDevelopment(): boolean {
  return process.env.NODE_ENV === 'development';
}

function createLogger(): pino.Logger {
  const isDev = isDevelopment();
  const baseConfig = {
    level: (process.env.LOG_LEVEL || (isDev ? 'debug' : 'info')) as Level,
    formatters: {
      level: (label: string) => ({ level: label.toUpperCase() }),
      log: (object: Record<string, unknown>) => {
        if (object.requestId) {
          return {
            ...object,
            requestId: object.requestId,
          };
        }
        return object;
      },
    },
  };

  if (isDev) {
    return pino({
      ...baseConfig,
      transport: {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'yyyy-mm-dd HH:MM:ss',
          ignore: 'pid,hostname',
        },
      },
    });
  }

  return pino(baseConfig);
}

export function getLogger(): pino.Logger {
  if (!logger) {
    logger = createLogger();
  }
  return logger;
}

/**
 * Create a contextual logger with predefined metadata — useful for feature-
 * specific modules (e.g., `lib/payment`, `lib/gps`) where every log should
 * include operation, provider, customer, or entity ID.
 */
export function createLoggerContext(
  context: Record<string, unknown>,
): (message: string, ...args: unknown[]) => void {
  const log = getLogger();

  return (message: string, ...args: unknown[]) => {
    if (isDevelopment()) {
      log.info({ message, ...args });
    }
    log.info({ ...context, message, ...args });
  };
}

/**
 * HTTP request/response logging — attaches requestId to all associated logs.
 * Works with the request ID propagation middleware in src/proxy.ts.
 */
export function logRequest({
  requestId,
  method,
  url,
  ip,
  userAgent,
}: {
  requestId: string;
  method: string;
  url: string;
  ip: string;
  userAgent: string;
}): void {
  getLogger().info(
    {
      requestId,
      method,
      url,
      ip,
      userAgent,
    },
    'Request received',
  );
}

function getResponseLevel(statusCode: number): 'error' | 'warn' | 'info' {
  if (statusCode >= 500) return 'error';
  if (statusCode >= 400) return 'warn';
  return 'info';
}

export function logResponse({
  requestId,
  statusCode,
  durationMs,
}: {
  requestId: string;
  statusCode: number;
  durationMs: number;
}): void {
  const log = getLogger();
  const level = getResponseLevel(statusCode);
  log[level](
    {
      requestId,
      statusCode,
      durationMs,
    },
    'Response sent',
  );
}

/**
 * Application error logging — captures stack traces, error names, and custom
 * context. Use instead of console.error in production for structured analysis.
 */
export function logError(error: Error, context?: Record<string, unknown>): void {
  const log = getLogger();
  const errorContext: Record<string, unknown> = {
    errorName: error.name,
    errorMessage: error.message,
    stack: error.stack,
  };
  if (context) {
    Object.assign(errorContext, context);
  }

  log.error(errorContext, error.message);
}

/**
 * Performance logging — tracks expensive operations. Warns when > 5s, info at > 1s.
 * Helps identify bottlenecks during load testing or production monitoring.
 */
function getPerformanceLevel(durationMs: number): 'warn' | 'info' | 'debug' {
  if (durationMs > 5000) return 'warn';
  if (durationMs > 1000) return 'info';
  return 'debug';
}

export function logPerformance(
  operation: string,
  durationMs: number,
  context?: Record<string, unknown>,
): void {
  const log = getLogger();
  const level = getPerformanceLevel(durationMs);
  log[level](
    {
      operation,
      durationMs,
      ...context,
    },
    `Performance: ${operation} took ${durationMs}ms`,
  );
}

/**
 * Database query logging — records query text (truncated), duration, and param count.
 * Critical for query performance analysis and finding N+1 patterns.
 */
export function logDatabase(query: string, durationMs: number, params?: unknown): void {
  const log = getLogger();
  let paramCount = 0;
  if (params) {
    if (Array.isArray(params)) {
      paramCount = params.length;
    } else if (typeof params === 'object') {
      paramCount = Object.keys(params).length;
    }
  }
  const context: Record<string, unknown> = {
    query: query.length > 200 ? `${query.substring(0, 200)}...` : query,
    durationMs,
  };
  if (paramCount > 0) {
    context.paramCount = paramCount;
  }

  log.debug(context, 'Database query');
}

/**
 * Cache operation logging — tracks hits, misses, and provider-specific metrics.
 * Enables cache effectiveness monitoring and TTL analysis.
 */
export function logCache(operation: string, key: string, hit: boolean, durationMs: number): void {
  const log = getLogger();
  log.debug(
    {
      operation,
      key,
      hit,
      durationMs,
    },
    `Cache ${hit ? 'hit' : 'miss'}: ${operation}`,
  );
}

/**
 * Payment processing logging — integrates with Paystack webhook verification
 * and transaction monitoring for fraud detection and audit trails.
 */
export function logPayment(
  provider: string,
  amount: number,
  reference: string,
  success: boolean,
  error?: string,
): void {
  const level = success ? 'info' : 'error';
  getLogger()[level](
    {
      provider,
      amount,
      reference,
      success,
      error,
    },
    `Payment ${success ? 'succeeded' : 'failed'}: ${provider}`,
  );
}

/**
 * Identity verification logging — tracks Smile ID KYC flows, including fraud
 * detection, manual reviews, and customer progression through verification
 * states (PENDING, VERIFIED, REJECTED).
 */
export function logVerification(
  provider: string,
  customerId: string,
  documentType: string,
  status: string,
  success: boolean,
  error?: string,
): void {
  const level = success ? 'info' : 'error';
  getLogger()[level](
    {
      provider,
      customerId,
      documentType,
      status,
      success,
      error,
    },
    `Verification ${success ? 'succeeded' : 'failed'}: ${provider}`,
  );
}

/**
 * GPS tracking logging — integrates with Cartrack/Tramigo webhook ingestion,
 * geofence breach detection, and provider health monitoring.
 */
export function logGps(
  vehicleId: string,
  provider: string,
  location: { lat: number; lng: number } | null,
  status: 'INGESTED' | 'FAILED',
  error?: string,
): void {
  const level = status === 'FAILED' ? 'error' : 'info';
  getLogger()[level](
    {
      vehicleId,
      provider,
      location,
      status,
      error,
    },
    `GPS ${status.toLowerCase()}: ${provider}`,
  );
}

/**
 * Support agent logging — tracks Claude API calls, response times, escalation
 * patterns, and customer satisfaction where available.
 */
export function logSupportAgent(
  model: string,
  customerId: string,
  messageCount: number,
  responseTimeMs: number,
  escalation: boolean,
): void {
  getLogger().info(
    {
      model,
      customerId,
      messageCount,
      responseTimeMs,
      escalation,
    },
    `Support agent response: ${model}, escalation: ${escalation}, response time: ${responseTimeMs}ms`,
  );
}

/**
 * Geofence breach logging — records vehicle boundary violations with precise
 * location for incident response and audit compliance.
 */
export function logGeofenceBreach(
  vehicleId: string,
  fenceId: string,
  location: { lat: number; lng: number },
  breachType: string,
): void {
  getLogger().warn(
    {
      vehicleId,
      fenceId,
      location,
      breachType,
    },
    `Geofence breach: ${breachType} vehicle ${vehicleId} at (${location.lat}, ${location.lng})`,
  );
}

/**
 * Loyalty program logging — tracks points earning, redemption, and tier upgrades
 * for customer behavior analysis and promotion effectiveness.
 */
export function logLoyalty(
  customerId: string,
  tier: string,
  points: number,
  action: 'EARN' | 'REDEEM',
): void {
  getLogger().info(
    {
      customerId,
      tier,
      points,
      action,
    },
    `Loyalty ${action}: customer ${customerId} tier ${tier} points ${points}`,
  );
}

/**
 * Corporate account approval logging — tracks credit limit assignments, manual
 * reviews, and compliance with financial controls.
 */
export function logCorporateApproval(
  corporateId: string,
  approverId: string,
  status: 'APPROVED' | 'REJECTED',
  creditLimit?: number,
): void {
  getLogger().info(
    {
      corporateId,
      approverId,
      status,
      creditLimit,
    },
    `Corporate approval ${status}: ${corporateId} by ${approverId}${creditLimit ? ` credit limit ${creditLimit}` : ''}`,
  );
}

/**
 * Handover process logging — records vehicle pickup/return inspections,
 * damage reports, and staff assignment for accountability tracking.
 */
export function logHandover(
  bookingId: string,
  staffId: string,
  status: 'COMPLETED' | 'CANCELLED',
  damage?: boolean,
): void {
  getLogger().info(
    {
      bookingId,
      staffId,
      status,
      damage,
    },
    `Handover ${status}: booking ${bookingId} by ${staffId}${damage ? ' (damage reported)' : ''}`,
  );
}

/**
 * No-show logging — captures missed bookings with reasons for service recovery
 * and customer communication optimization.
 */
export function logNoShow(bookingId: string, customerId: string, reason: string): void {
  getLogger().warn(
    {
      bookingId,
      customerId,
      reason,
    },
    `No-show: booking ${bookingId} customer ${customerId} reason: ${reason}`,
  );
}
