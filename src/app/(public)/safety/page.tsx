import type { Metadata } from 'next';

import { SosPanel } from '@/components/safety/SosPanel';
import { HeroSection } from '@/components/ui/HeroSection';

export const metadata: Metadata = { title: 'Emergency help' };

/**
 * Customer safety screen — PRD §6.9.
 */
function SafetyPage() {
  return <main className="flex flex-col min-h-screen">
    <HeroSection
      backgroundImage="/assets/images/hero-banner.webp"
      backgroundAlt="CIT Car Rentals fleet in Ghana"
      badge="Safety & GPS Tracking"
      title="Emergency Help & Safety"
      description="In an emergency, call 112 — Ghana's police, fire and ambulance number. Alerting CIT is a second step, not a substitute."
      minHeight="py-16 md:py-24"
    />

    <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-8 px-4 sm:px-6 lg:px-8 py-12">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
        <SosPanel />

        <section className="flex flex-col gap-4 rounded-2xl border border-border/60 bg-card p-6 sm:p-8 shadow-sm">
          <h2 className="font-display text-xl font-semibold">Breakdown or accident, no injuries</h2>
          <p className="text-muted-foreground leading-relaxed">
            Move the vehicle off the carriageway if it is safe to do so, then send the alert above.
            A member of staff will call you back. Do not attempt roadside repairs on a motorway.
          </p>
          <p className="text-muted-foreground leading-relaxed">
            Every CIT vehicle is GPS-tracked, so staff can find you even if you are unsure where you
            are (PRD §6.8). Tracking is disclosed in your rental agreement.
          </p>
        </section>
      </div>
    </div>
  </main>
}

export default SafetyPage;
