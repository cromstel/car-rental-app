import type { Metadata } from 'next';

import { SosPanel } from '@/components/safety/SosPanel';
import { GHANA_EMERGENCY_NUMBER } from '@/lib/gps/safety';

export const metadata: Metadata = { title: 'Emergency help' };

/**
 * Customer safety screen — PRD §6.9.
 *
 * Deliberately reachable without an active rental and without a booking
 * id. Someone who needs this page is not going to navigate a booking list
 * to find it, and the 112 number is useful to them whether or not our
 * records think they are currently driving.
 */
const SafetyPage = () => (
  <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-10">
    <header>
      <h1 className="font-display text-3xl font-semibold">Emergency help</h1>
      <p className="text-muted-foreground">
        In an emergency, call {GHANA_EMERGENCY_NUMBER} — Ghana&rsquo;s police, fire and ambulance
        number. Alerting CIT is a second step, not a substitute.
      </p>
    </header>

    <SosPanel />

    <section className="flex flex-col gap-2 rounded-xl border border-border bg-card p-5 text-sm">
      <h2 className="font-display text-base font-semibold">Breakdown or accident, no injuries</h2>
      <p className="text-muted-foreground">
        Move the vehicle off the carriageway if it is safe to do so, then send the alert above. A
        member of staff will call you back. Do not attempt roadside repairs on a motorway.
      </p>
      <p className="text-muted-foreground">
        Every CIT vehicle is GPS-tracked, so staff can find you even if you are unsure where you are
        (PRD §6.8). Tracking is disclosed in your rental agreement.
      </p>
    </section>
  </main>
);

export default SafetyPage;
