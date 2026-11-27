import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { LogoFull } from '@/components/ui/LogoFull';

/**
 * 404 — page not found. Shown by Next.js App Router when a route does not
 * match any segment. Rendered at the request level, so it can be shown even
 * when the matched layout itself failed to render.
 */
export default function NotFound() {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col items-center justify-center bg-gray-50 px-4">
        <div className="flex flex-col items-center text-center max-w-md">
          <LogoFull className="h-12 w-auto mb-8" />
          <h1 className="font-display text-6xl font-bold text-gray-900">404</h1>
          <h2 className="font-display text-2xl font-semibold text-gray-900 mt-4">Page not found</h2>
          <p className="text-gray-600 mt-2">
            Sorry, we couldn&apos;t find the page you were looking for. It may have been moved,
            deleted, or the link is incorrect.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 mt-8">
            <Button asChild>
              <Link href="/">Go home</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/search">Search for a car</Link>
            </Button>
          </div>
        </div>
      </body>
    </html>
  );
}
