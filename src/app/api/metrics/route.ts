import { NextResponse } from 'next/server';

import { metrics, updateSystemMetrics } from '@/lib/metrics';

/**
 * Prometheus metrics endpoint — IMPLEMENT.md §4.4
 * Exposes metrics in Prometheus text format for scraping.
 * Protected by requiring internal IP or secret token in production.
 */
export const GET = async (request: Request) => {
  // In production, protect this endpoint
  if (process.env.NODE_ENV === 'production') {
    // Option 1: Check for internal network (e.g., Prometheus scraper IP)
    // Option 2: Require secret token header
    const authHeader = request.headers.get('authorization');
    const expectedToken = process.env.METRICS_TOKEN;
    if (expectedToken && authHeader !== `Bearer ${expectedToken}`) {
      return NextResponse.json(
        {
          code: 'UNAUTHORIZED',
          message: 'Metrics endpoint requires authentication',
          statusCode: 401,
        },
        { status: 401 },
      );
    }
  }

  // Update system metrics before exposing
  await updateSystemMetrics();

  const prometheusOutput = metrics.toPrometheusFormat();

  return new NextResponse(prometheusOutput, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; version=0.0.4; charset=utf-8',
      'Cache-Control': 'no-cache, no-store, must-revalidate',
    },
  });
};
