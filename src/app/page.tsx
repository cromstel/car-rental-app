import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { LogoFull } from '@/components/ui/LogoFull';
import { HeroReveal } from '@/components/layout/HeroReveal';

/**
 * Placeholder home page — BRANDING.md §7 is explicit that "the landing
 * page itself is not built as part of this documentation pass... treat
 * the actual landing-page build as a discrete task once the brand
 * direction is approved" (PRD §12, still an open item). This is a
 * functional placeholder so the root route isn't a 404, not the
 * "world-class" landing page BRANDING.md §7 describes — that's tracked
 * separately (TODO-CHECKLIST.md §16, PRD §13 Phase 2).
 */
const HomePage = () => (
  <main className="flex min-h-screen flex-col items-center justify-center gap-8 px-4 text-center">
    <HeroReveal>
      <LogoFull width={200} className="mx-auto mb-6" />
      <h1 className="font-display max-w-xl text-3xl font-semibold text-foreground sm:text-4xl">
        Verified, GPS-tracked car rentals across Ghana
      </h1>
      <p className="mx-auto mt-4 max-w-md text-muted-foreground">
        Salon cars and SUVs, transparent GHS pricing, and a support team that&apos;s actually
        reachable.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Button asChild size="lg">
          <Link href="/search">Find a car</Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link href="/register">Create an account</Link>
        </Button>
      </div>
    </HeroReveal>
  </main>
);

export default HomePage;
