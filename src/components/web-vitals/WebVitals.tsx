'use client';

import { useReportWebVitals } from 'next/web-vitals';

/**
 * Core Web Vitals reporter — TODO-CHECKLIST.md §15.5 (BRANDING.md §7
 * LCP/INP/CLS budget).
 *
 * HONESTY NOTE (read before trusting any number): the metrics posted here are
 * real browser measurements, but they are only meaningful once collected from
 * a PRODUCTION deployment with real traffic. A local `npm run dev` run proves
 * the wiring (component mounts → hook fires → endpoint validates → logger
 * emits) and nothing more — it cannot prove the budget, because a single local
 * page load is not a production sample. The budget in BRANDING.md §7 is
 * therefore only "measured in production" once these events are flowing from
 * the production origin; until then they are infrastructure, not evidence.
 *
 * How it works: `next/web-vitals` (Next.js's bundled web-vitals v4, no extra
 * npm dependency) calls the callback for each of TTFB, FCP, LCP, INP, CLS as
 * they are observed in the browser. Each metric is posted to this app's own
 * endpoint `/api/metrics/web-vitals` via `navigator.sendBeacon` (survives page
 * unload) with a `fetch(..., { keepalive: true })` fallback. No third-party
 * analytics vendor is involved — see src/app/api/metrics/web-vitals/route.ts
 * for where the numbers land (the app's own pino logger + the in-process
 * Prometheus-style metrics collector in src/lib/metrics.ts).
 */

// `next/web-vitals` re-exports `useReportWebVitals`, whose callback receives
// the web-vitals `Metric`. The bundled `next/dist/compiled/web-vitals` package
// ships no .d.ts, so `Metric` resolves to `any` under `skipLibCheck`; we assert
// the exact shape we use here instead of widening to any.
type WebVitalsMetric = {
  name: 'CLS' | 'FCP' | 'INP' | 'LCP' | 'TTFB' | (string & {});
  value: number;
  delta: number;
  rating: 'good' | 'needs-improvement' | 'poor';
  id: string;
  navigationType:
    | 'navigate'
    | 'reload'
    | 'back-forward'
    | 'back-forward-cache'
    | 'restore'
    | 'prerender'
    | 'soft-navigation'
    | (string & {});
  entries: unknown[];
};

/** Payload shape sent to /api/metrics/web-vitals (mirrors the route's Zod schema). */
type WebVitalsPayload = {
  name: WebVitalsMetric['name'];
  value: number;
  delta: number;
  rating: WebVitalsMetric['rating'];
  id: string;
  navigationType: WebVitalsMetric['navigationType'];
  path: string;
};

const postWebVital = (metric: WebVitalsPayload): void => {
  const body = JSON.stringify(metric);
  const url = '/api/metrics/web-vitals';
  if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
    // sendBeacon only accepts a Blob/string and must not throw on quota errors.
    try {
      if (navigator.sendBeacon(url, new Blob([body], { type: 'application/json' }))) return;
    } catch {
      // fall through to fetch
    }
  }
  // Fallback for browsers without sendBeacon (or when the beacon was refused).
  fetch(url, {
    method: 'POST',
    body,
    headers: { 'Content-Type': 'application/json' },
    keepalive: true,
  }).catch(() => {
    // Metrics are best-effort: never let a reporting failure break the page.
  });
};

/**
 * Stable module-level callback — the hook re-subscribes whenever the function
 * reference changes, which would double-report metrics, so this must not be
 * recreated per render.
 */
const handleWebVitals: (metric: WebVitalsMetric) => void = (metric) => {
  postWebVital({
    name: metric.name,
    value: metric.value,
    delta: metric.delta,
    rating: metric.rating,
    id: metric.id,
    navigationType: metric.navigationType,
    // pathname (not href) so the metrics endpoint never stores query strings,
    // which can carry tokens/PII.
    path: typeof window !== 'undefined' ? window.location.pathname : '/',
  });
};

export const WebVitals = () => {
  // Inline function expression required by react-hooks/use-memo: the callback
  // identity must be stable across renders (the hook re-subscribes on every
  // change), and `handleWebVitals` is a module-level constant so the inline
  // arrow is also stable.
  useReportWebVitals(() => handleWebVitals);
  return null;
};
