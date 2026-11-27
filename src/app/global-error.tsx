'use client';

import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { LogoFull } from '@/components/ui/LogoFull';

/**
 * Global error boundary. Rendered by Next.js App Router when an error
 * occurs in the `html` or `body` tags themselves — the last line of
 * defense before the framework gives up entirely. Unlike `error.tsx`,
 * this file is always rendered (it replaces the whole document), so it
 * must include its own `<html>` and `<body>` tags.
 */
export default function GlobalError() {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col items-center justify-center bg-gray-900 text-white px-4">
        <div className="flex flex-col items-center text-center max-w-md">
          <LogoFull className="h-12 w-auto mb-8 brightness-0 invert" />
          <h1 className="font-display text-6xl font-bold">!</h1>
          <h2 className="font-display text-2xl font-semibold mt-4">Critical error</h2>
          <p className="text-gray-300 mt-2">
            The application encountered a critical error and cannot continue. Please refresh the
            page or contact support if the problem persists.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 mt-8">
            <Button asChild>
              <Link href="/">Reload app</Link>
            </Button>
            <Button
              variant="outline"
              asChild
              className="border-white text-white hover:bg-white hover:text-gray-900"
            >
              <Link href="/support">Contact support</Link>
            </Button>
          </div>
        </div>
      </body>
    </html>
  );
}
