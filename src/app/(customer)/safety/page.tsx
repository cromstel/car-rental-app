import type { Metadata } from 'next';

import { SosPanel } from '@/components/safety/SosPanel';
import { GHANA_EMERGENCY_NUMBER } from '@/lib/gps/safety';

export const metadata: Metadata = { title: 'Emergency help' };

/**
 * Customer safety screen — PRD §6.9.
 */
const SafetyPage = () => (
  <main className="mx-auto flex w-full max-w-[1400px] flex-col gap-8 px-4 sm:px-6 lg:px-8 py-12">
    <header className="max-w-3xl">
      <h1 className="font-display text-3xl md:text-4xl font-bold">Emergency help & Safety</h1>
      <p className="text-muted-foreground text-base mt-2">
        In an emergency, call {GHANA_EMERGENCY_NUMBER} — Ghana&rsquo;s police, fire and ambulance
        number. Alerting CIT is a second step, not a substitute.
      </p>
    </header>

    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
      <SosPanel />

      <section className="flex flex-col gap-4 rounded-2xl border border-border/60 bg-card p-6 sm:p-8 shadow-sm">
        <h2 className="font-display text-xl font-semibold">Breakdown or accident, no injuries</h2>
        <p className="text-muted-foreground leading-relaxed">
          Move the vehicle off the carriageway if it is safe to do so, then send the alert above. A
          member of staff will call you back. Do not attempt roadside repairs on a motorway.
        </p>
        <p className="text-muted-foreground leading-relaxed">
          Every CIT vehicle is GPS-tracked, so staff can find you even if you are unsure where you are
          (PRD §6.8). Tracking is disclosed in your rental agreement.
        </p>
      </section>
    </div>
  </main>
);

export default SafetyPage;
