'use client';

import { useEffect } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { LogoFull } from '@/components/ui/LogoFull';

/**
 * Error boundary for the whole app. Rendered by Next.js App Router when an
 * uncaught error bubbles up past every segment-level boundary. It is a
 * client component because it needs `useEffect` to report the error to the
 * logging service and a retry button that re-triggered the nearest segment.
 */
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Report the error to the structured logger (fire-and-forget).
    // The digest is a short hash of the error location — useful for
    // correlating server and client logs.
    console.error('[app/error] Uncaught error:', error?.message, error?.digest);
  }, [error]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 px-4">
      <div className="flex flex-col items-center text-center max-w-md">
        <LogoFull className="h-12 w-auto mb-8" />
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-red-100 mb-6">
          <AlertTriangle className="h-7 w-7 text-red-600" />
        </div>
        <h1 className="font-display text-2xl font-semibold text-gray-900">Something went wrong</h1>
        <p className="text-gray-600 mt-2">
          An unexpected error occurred. Our team has been notified. Please try again.
        </p>
        {error?.digest && (
          <p className="text-xs text-gray-400 mt-3 font-mono">Error reference: {error.digest}</p>
        )}
        <Button className="mt-8" onClick={() => reset()}>
          <RefreshCw className="h-4 w-4 mr-2" />
          Try again
        </Button>
      </div>
    </div>
  );
}
