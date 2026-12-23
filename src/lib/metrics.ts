// redis is imported lazily to avoid circular deps in metrics init
const getRedis = () => import('@/lib/redis').then((m) => m.getRedis());

/**
 * Metrics collector for Prometheus-format exposition.
 * Follows Prometheus text-based exposition format.
 * See: https://prometheus.io/docs/instrumenting/exposition_formats/
 */

type MetricType = 'counter' | 'gauge' | 'histogram' | 'summary';

interface Metric {
  name: string;
  type: MetricType;
  help: string;
  value: number;
  labels?: Record<string, string>;
  timestamp?: number;
}

class MetricsCollector {
  private metrics: Map<string, Metric> = new Map();

  private readonly MAX_METRICS = 10000; // Prevent unbounded growth

  /**
   * Increment a counter metric
   */
  increment(name: string, labels?: Record<string, string>, value = 1): void {
    const key = MetricsCollector.makeKey(name, labels);
    const existing = this.metrics.get(key);
    const newValue = (existing?.value ?? 0) + value;
    this.metrics.set(key, {
      name,
      type: 'counter',
      help: existing?.help ?? '',
      value: newValue,
      labels,
      timestamp: Date.now(),
    });
    this.prune();
  }

  /**
   * Set a gauge metric to a specific value
   */
  gauge(name: string, value: number, labels?: Record<string, string>, help = ''): void {
    const key = MetricsCollector.makeKey(name, labels);
    this.metrics.set(key, {
      name,
      type: 'gauge',
      help,
      value,
      labels,
      timestamp: Date.now(),
    });
    this.prune();
  }

  /**
   * Observe a value for histogram (bucket-based)
   */
  histogram(name: string, value: number, labels?: Record<string, string>, help = ''): void {
    // For simplicity, track sum, count, and max as separate metrics
    // In production, use proper histogram buckets
    this.increment(`${name}_sum`, labels, value);
    this.increment(`${name}_count`, labels, 1);
    this.gauge(`${name}_max`, value, labels, help);
  }

  /**
   * Remove oldest metrics when count exceeds the maximum to prevent
   * unbounded memory growth in long-running processes.
   */
  private prune(): void {
    if (this.metrics.size <= this.MAX_METRICS) return;
    const entries = Array.from(this.metrics.entries());
    // Keep the most recent metrics (remove oldest first)
    this.metrics.clear();
    // Keep only the newest entries (skip the first third which are oldest)
    const keep = entries.slice(entries.length / 3);
    keep.forEach(([key, metric]) => {
      this.metrics.set(key, metric);
    });
  }

  /**
   * Record timing in milliseconds
   */
  timing(name: string, durationMs: number, labels?: Record<string, string>): void {
    this.histogram(name, durationMs, labels);
  }

  /**
   * Generate Prometheus-formatted metrics output
   */
  toPrometheusFormat(): string {
    const lines: string[] = [];
    const seenTypes = new Set<string>();

    Array.from(this.metrics.entries()).forEach(([key, metric]) => {
      if (!seenTypes.has(key)) {
        lines.push(`# TYPE ${metric.name} ${metric.type}`);
        if (metric.help) {
          lines.push(`# HELP ${metric.name} ${metric.help}`);
        }
        seenTypes.add(key);
      }

      const labelsStr = metric.labels
        ? `{${Object.entries(metric.labels)
            .map(([k, v]) => `${k}="${v}"`)
            .join(',')}}`
        : '';

      lines.push(`${metric.name}${labelsStr} ${metric.value} ${metric.timestamp ?? Date.now()}`);
    });

    return `${lines.join('\n')}\n`;
  }

  /**
   * Get metrics as JSON for debugging
   */
  toJSON(): Metric[] {
    return Array.from(this.metrics.values());
  }

  /**
   * Clear all metrics (useful for testing)
   */
  clear(): void {
    this.metrics.clear();
  }

  static makeKey(name: string, labels?: Record<string, string>): string {
    if (!labels) return name;
    const labelStr = Object.entries(labels)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}=${v}`)
      .join(',');
    return `${name}{${labelStr}}`;
  }
}

// Singleton instance
export const metrics = new MetricsCollector();

/**
 * Middleware helper to track HTTP request metrics
 */
export function recordHttpMetrics(
  method: string,
  path: string,
  statusCode: number,
  durationMs: number,
): void {
  const labels = { method, path, status: String(statusCode) };
  metrics.increment('http_requests_total', labels);
  metrics.timing('http_request_duration_ms', durationMs, labels);
  if (statusCode >= 400) {
    metrics.increment('http_errors_total', labels);
  }
}

/**
 * Track database query metrics
 */
export function recordDbMetrics(operation: string, durationMs: number, success: boolean): void {
  const labels = { operation, success: String(success) };
  metrics.increment('db_queries_total', labels);
  metrics.timing('db_query_duration_ms', durationMs, labels);
}

/**
 * Track cache operation metrics
 */
export function recordCacheMetrics(operation: 'get' | 'set' | 'del', hit: boolean): void {
  const labels = { operation, hit: String(hit) };
  metrics.increment('cache_operations_total', labels);
}

/**
 * Track business metrics
 */
export function recordBookingCreated(): void {
  metrics.increment('bookings_created_total');
}

export function recordBookingCancelled(reason: string): void {
  metrics.increment('bookings_cancelled_total', { reason });
}

export function recordPaymentProcessed(amount: number, method: string, success: boolean): void {
  const labels = { method, success: String(success) };
  metrics.increment('payments_processed_total', labels);
  if (success) {
    metrics.increment('revenue_total_ghs', { method }, amount);
  }
}

export function recordGpsFixIngested(provider: string, success: boolean): void {
  const labels = { provider, success: String(success) };
  metrics.increment('gps_fixes_ingested_total', labels);
}

export function recordGeofenceBreach(breachType: string): void {
  metrics.increment('geofence_breaches_total', { type: breachType });
}

export function recordActiveSessions(count: number): void {
  metrics.gauge('active_sessions', count);
}

export function recordRedisConnected(connected: boolean): void {
  metrics.gauge('redis_connected', connected ? 1 : 0);
}

/**
 * Core Web Vitals reported by the browser (TODO-CHECKLIST.md §15.5,
 * BRANDING.md §7). Recorded as counters per metric name + rating, plus a
 * histogram of the raw values so the p75/p95 budget check can be computed
 * from the /api/metrics exposition.
 *
 * NOTE: the in-process collector is per-server-instance and resets on
 * deploy/restart, so it shows "is this metric being reported and how bad is
 * it right now", not a durable history. The durable record is the structured
 * log line emitted by the route handler (see src/app/api/metrics/web-vitals).
 */
export function recordWebVital(
  name: string,
  value: number,
  rating: string,
  navigationType: string,
): void {
  const labels = { name, rating, navigation_type: navigationType };
  metrics.increment('web_vitals_reported_total', labels);
  metrics.histogram(`web_vital_${name.toLowerCase()}_value`, value, labels);
}

export function recordDbConnected(connected: boolean): void {
  metrics.gauge('db_connected', connected ? 1 : 0);
}

/**
 * Update system metrics (call periodically)
 */
export async function updateSystemMetrics(): Promise<void> {
  try {
    // Redis connection status only — no process internals exposed
    // via metrics to avoid information disclosure through the /metrics endpoint
    const client = await getRedis();
    if (client) {
      try {
        await client.ping();
        recordRedisConnected(true);
      } catch {
        recordRedisConnected(false);
      }
    } else {
      recordRedisConnected(false);
    }
  } catch {
    // Ignore errors in metrics collection
  }
}

// Initialize system metrics update interval (every 30 seconds in production)
if (typeof process !== 'undefined' && process.env.NODE_ENV === 'production') {
  setInterval(updateSystemMetrics, 30_000);
}
