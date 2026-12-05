import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';

import { getLogger } from '@/lib/logger';
import { recordWebVital } from '@/lib/metrics';
import { checkRateLimit } from '@/lib/redis';

/**
 * Core Web Vitals intake endpoint — TODO-CHECKLIST.md §15.5 (BRANDING.md §7
 * LCP/INP/CLS budget).
 *
 * HONESTY NOTE (read before trusting any number): the numbers posted here are
 * real browser measurements, but the budget is only MEANINGFUL once these
 * events are collected from a PRODUCTION deployment with real traffic. A
 * local `npm run dev` run proves the wiring only — component mounts, hook
 * fires, payload validates, logger emits — it does NOT prove the budget,
 * because a single local page load is not a production sample. Treat any
 * dashboard fed from a dev origin as a smoke test, not a measurement.
 *
 * What this endpoint does with a valid payload:
 *   1. Emits a structured `web_vital` event through the app's own pino
 *      logger (src/lib/logger) — the durable, queryable record.
 *   2. Records it in the in-process Prometheus-style metrics collector
 *      (src/lib/metrics.ts → recordWebVital) so `GET /api/metrics` exposes
 *      `web_vitals_reported_total` and `web_vital_<name>_value_*` counters.
 * No third-party analytics vendor is involved and no new database model is
 * added — the payload is intentionally small (name/value/delta/rating/id/
 * navigationType/path) and contains no user identifiers.
 *
 * Rate limiting: `src/proxy.ts` already rate-limits every `/api/*` path under
 * the default `api` bucket (100 req/min/IP). Web-vitals reports are far below
 * that per client, but a misbehaving or malicious client could spam the
 * endpoint, so this handler additionally applies its own tighter bucket via
 * `checkRateLimit` (30/min/IP, fail-open when Redis is unavailable — same
 * behaviour as the rest of the app). The proxy bucket is keyed
 * `api:<ip>`; this one is keyed `web-vitals:<ip>` so a flood of vitals cannot
 * exhaust the budget of other API routes.
 */

const webVitalSchema = z.object({
  name: z.enum(['CLS', 'FCP', 'INP', 'LCP', 'TTFB']),
  value: z.number().finite().nonnegative(),
  delta: z.number().finite(),
  rating: z.enum(['good', 'needs-improvement', 'poor']),
  id: z.string().min(1).max(100),
  navigationType: z
    .enum([
      'navigate',
      'reload',
      'back-forward',
      'back-forward-cache',
      'restore',
      'prerender',
      'soft-navigation',
    ])
    .catch('navigate'),
  // Path only (no query string) — the reporter sends window.location.pathname,
  // and we re-assert it here so a crafted payload cannot smuggle PII/tokens
  // into the logs via the URL.
  path: z
    .string()
    .min(1)
    .max(500)
    .regex(/^\/[^?]*$/, 'path must be a pathname without a query string'),
});

const WEB_VITALS_RATE_LIMIT = { limit: 30, window: 60 } as const;

function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return request.headers.get('x-real-ip') ?? 'unknown';
}

export const POST = async (request: NextRequest) => {
  const ip = getClientIp(request);

  // Secondary, tighter bucket on top of the proxy's default `api` bucket —
  // see the header comment. Fail-open matches checkRateLimit's contract.
  const rateLimit = await checkRateLimit(
    `web-vitals:${ip}`,
    WEB_VITALS_RATE_LIMIT.limit,
    WEB_VITALS_RATE_LIMIT.window,
  );
  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        code: 'RATE_LIMITED',
        message: 'Too many web-vitals reports. Please try again later.',
        statusCode: 429,
      },
      {
        status: 429,
        headers: {
          'X-RateLimit-Limit': String(WEB_VITALS_RATE_LIMIT.limit),
          'X-RateLimit-Remaining': '0',
        },
      },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = webVitalSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { name, value, delta, rating, id, navigationType, path } = parsed.data;

  // Durable record: structured log line via the app's own pino logger.
  getLogger().info(
    {
      type: 'web_vital',
      name,
      value,
      delta,
      rating,
      id,
      navigationType,
      path,
    },
    'web_vital',
  );

  // In-process metrics for the /api/metrics exposition.
  recordWebVital(name, value, rating, navigationType);

  return NextResponse.json({ ok: true }, { status: 202 });
};
