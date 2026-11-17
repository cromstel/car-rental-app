import pino, { type Level } from 'pino';

/**
 * Structured logger configuration — production-ready with error-level filtering,
 * request ID propagation, and contextual data. Replaces console.log in production.
 * Follows Pino best practices: structured JSON, serialization, no console.log in production.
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

export function logError(error: Error, context?: Record<string, unknown>): void {
  const log = getLogger();
  const errorContext = {
    errorName: error.name,
    errorMessage: error.message,
    // Stack traces are intentionally excluded from structured logs to
    // prevent leaking internal architecture details and potential secrets.
    // Detailed errors are logged internally; clients receive generic messages.
  };

  log.error(errorContext, error.message);
}

function getLogLevel(durationMs: number): 'warn' | 'info' | 'debug' {
  if (durationMs > 5000) return 'warn';
  if (durationMs > 1000) return 'info';
  return 'debug';
}

export function logPerformance(
  operation: string,
  durationMs: number,
  context?: Record<string, unknown>,
): void {
  const level = getLogLevel(durationMs);
  getLogger()[level](
    {
      operation,
      durationMs,
      ...context,
    },
    `Performance: ${operation} took ${durationMs}ms`,
  );
}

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

export function logPayment(
  provider: string,
  amount: number,
  reference: string,
  success: boolean,
  error?: string,
): void {
  const log = getLogger();
  const level = success ? 'info' : 'error';
  log[level](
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

export function logVerification(
  provider: string,
  customerId: string,
  documentType: string,
  status: string,
  success: boolean,
  error?: string,
): void {
  const log = getLogger();
  const level = success ? 'info' : 'error';
  log[level](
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

export function logGps(
  vehicleId: string,
  provider: string,
  location: { lat: number; lng: number } | null,
  status: 'INGESTED' | 'FAILED',
  error?: string,
): void {
  const log = getLogger();
  const level = status === 'FAILED' ? 'error' : 'info';
  log[level](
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

export function logSupportAgent(
  model: string,
  customerId: string,
  messageCount: number,
  responseTimeMs: number,
  escalation: boolean,
): void {
  const log = getLogger();
  log.info(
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

export function logGeofenceBreach(
  vehicleId: string,
  fenceId: string,
  location: { lat: number; lng: number },
  breachType: string,
): void {
  const log = getLogger();
  log.warn(
    {
      vehicleId,
      fenceId,
      location,
      breachType,
    },
    `Geofence breach: ${breachType} vehicle ${vehicleId} at (${location.lat}, ${location.lng})`,
  );
}

export function logLoyalty(
  customerId: string,
  tier: string,
  points: number,
  action: 'EARN' | 'REDEEM',
): void {
  const log = getLogger();
  log.info(
    {
      customerId,
      tier,
      points,
      action,
    },
    `Loyalty ${action}: customer ${customerId} tier ${tier} points ${points}`,
  );
}

export function logCorporateApproval(
  corporateId: string,
  approverId: string,
  status: 'APPROVED' | 'REJECTED',
  creditLimit?: number,
): void {
  const log = getLogger();
  log.info(
    {
      corporateId,
      approverId,
      status,
      creditLimit,
    },
    `Corporate approval ${status}: ${corporateId} by ${approverId}${creditLimit ? ` credit limit ${creditLimit}` : ''}`,
  );
}

export function logHandover(
  bookingId: string,
  staffId: string,
  status: 'COMPLETED' | 'CANCELLED',
  damage?: boolean,
): void {
  const log = getLogger();
  log.info(
    {
      bookingId,
      staffId,
      status,
      damage,
    },
    `Handover ${status}: booking ${bookingId} by ${staffId}${damage ? ' (damage reported)' : ''}`,
  );
}

export function logNoShow(bookingId: string, customerId: string, reason: string): void {
  const log = getLogger();
  log.warn(
    {
      bookingId,
      customerId,
      reason,
    },
    `No-show: booking ${bookingId} customer ${customerId} reason: ${reason}`,
  );
}
