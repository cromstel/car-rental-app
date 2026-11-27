/**
 * Root loading UI. Next.js App Router renders this while the page is
 * being server-rendered or statically generated. It is a plain component
 * (no hooks) so it can be prerendered itself.
 */
export default function Loading() {
  return (
    <div className="min-h-screen flex flex-col">
      {/* Skeleton header */}
      <header className="sticky top-0 z-50 w-full border-b border-border/40 bg-background/95 backdrop-blur">
        <div className="container mx-auto flex h-16 items-center justify-between px-4">
          <div className="h-7 w-40 animate-pulse rounded bg-gray-200" />
          <div className="flex items-center gap-3">
            <div className="h-9 w-24 animate-pulse rounded bg-gray-200" />
            <div className="h-9 w-28 animate-pulse rounded bg-gray-200" />
          </div>
        </div>
      </header>

      {/* Skeleton hero */}
      <section className="relative w-full bg-gray-900 py-16 md:py-24 lg:py-32">
        <div className="container mx-auto px-4">
          <div className="max-w-3xl space-y-4">
            <div className="h-12 w-3/4 animate-pulse rounded bg-gray-700" />
            <div className="h-6 w-full animate-pulse rounded bg-gray-700" />
            <div className="h-6 w-2/3 animate-pulse rounded bg-gray-700" />
            <div className="flex flex-col sm:flex-row gap-4 pt-4">
              <div className="h-12 w-40 animate-pulse rounded bg-gray-700" />
              <div className="h-12 w-40 animate-pulse rounded bg-gray-700" />
            </div>
          </div>
        </div>
      </section>

      {/* Skeleton body sections */}
      <div className="space-y-16 bg-white py-16">
        <div className="container mx-auto px-4 space-y-6">
          <div className="h-8 w-48 mx-auto animate-pulse rounded bg-gray-200" />
          <div className="h-4 w-96 mx-auto animate-pulse rounded bg-gray-200" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-8">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-40 animate-pulse rounded-lg bg-gray-100" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
