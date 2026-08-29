'use client';

import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { GHANA_EMERGENCY_NUMBER } from '@/lib/gps/safety';

type SosResult = {
  incidentId: string;
  emergencyNumber: string | null;
  headline: string;
  locationCaptured: boolean;
  emergencyContactAlerted: boolean;
};

/**
 * The SOS button — PRD §6.9, IMPLEMENT.md §5.
 *
 * **112 is displayed before the button is ever pressed, not after.** The
 * requirement is that the in-app alert supplements calling Ghana's
 * emergency number and never implies it replaces it, and a number that
 * only appears on the confirmation screen fails that: someone in trouble
 * reads the big red button, presses it, and waits. So the call link is the
 * primary action here and the alert is secondary — visually and in the
 * DOM order, which is also the order a screen reader announces them.
 *
 * Two smaller decisions in the same spirit:
 *
 *  - Location is requested with a short timeout and the alert is sent
 *    either way. Blocking a panic button on a GPS fix that may never
 *    arrive would be indefensible.
 *  - A failed request still shows the 112 instruction rather than a bare
 *    error, because the useful thing to tell someone whose alert did not
 *    send is not "something went wrong".
 *
 * Deliberately no entrance animation or hover flourish, against the
 * general project preference for motion (BRANDING.md §7 already warns
 * against scattering these): a control someone reaches for in a crisis
 * should be instantly present and completely still.
 */
const GEO_TIMEOUT_MS = 4000;

const currentPosition = (): Promise<{ lat: number; lng: number } | null> =>
  new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      resolve(null);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => resolve({ lat: position.coords.latitude, lng: position.coords.longitude }),
      // Denied, unavailable or timed out — all the same to us: send the
      // alert without a location rather than not sending it.
      () => resolve(null),
      { enableHighAccuracy: true, timeout: GEO_TIMEOUT_MS, maximumAge: 30_000 },
    );
  });

export const SosPanel = ({ bookingId }: { bookingId?: string }) => {
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<SosResult | null>(null);
  const [failed, setFailed] = useState(false);

  const raise = async () => {
    setSending(true);
    setFailed(false);
    const position = await currentPosition();
    try {
      const response = await fetch('/api/incidents/sos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookingId, ...(position ?? {}) }),
      });
      if (!response.ok) throw new Error('Alert failed');
      setResult((await response.json()) as SosResult);
    } catch {
      setFailed(true);
    } finally {
      setSending(false);
    }
  };

  return (
    <section
      aria-labelledby="sos-heading"
      className="flex flex-col gap-4 rounded-xl border border-destructive/40 bg-destructive/5 p-5"
    >
      <div>
        <h2 id="sos-heading" className="font-display text-lg font-semibold">
          Emergency help
        </h2>
        <p className="text-sm text-muted-foreground">
          If you are in danger, call the emergency services first. Alerting CIT does not bring
          police, fire or an ambulance.
        </p>
      </div>

      {/* Primary action, first in the DOM so a screen reader reaches it first. */}
      <a
        href={`tel:${GHANA_EMERGENCY_NUMBER}`}
        className="flex flex-col items-center justify-center rounded-lg bg-destructive px-6 py-5 text-destructive-foreground"
      >
        <span className="text-sm uppercase tracking-wide opacity-90">Ghana emergency services</span>
        <span className="font-display text-4xl font-bold tabular-nums">
          {GHANA_EMERGENCY_NUMBER}
        </span>
        <span className="text-sm opacity-90">Tap to call</span>
      </a>

      <div className="flex flex-col gap-2 border-t border-destructive/20 pt-4">
        <p className="text-sm">
          <span className="font-medium">Then let CIT know.</span> We will alert the branch, an
          administrator{result?.emergencyContactAlerted ? ' and your emergency contact' : ''}, with
          your location if we can get it.
        </p>

        {!result && (
          <Button variant="destructive" onClick={raise} disabled={sending} className="self-start">
            {sending ? 'Sending alert…' : 'Send alert to CIT'}
          </Button>
        )}

        {result && (
          <div className="rounded-md border border-border bg-card p-3 text-sm">
            <p className="font-medium">{result.headline}</p>
            <p className="text-muted-foreground">
              Reference {result.incidentId.slice(-8).toUpperCase()}.{' '}
              {result.locationCaptured
                ? 'Staff can see where you are.'
                : 'We could not get your location — tell the operator where you are.'}
            </p>
            <p className="mt-2 text-muted-foreground">
              Still in danger? Call {GHANA_EMERGENCY_NUMBER}.
            </p>
          </div>
        )}

        {failed && (
          // Not a bare error: the useful thing to tell someone whose alert
          // did not send is the number, not "something went wrong".
          <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm">
            <p className="font-medium">Your alert could not be sent.</p>
            <p>
              Call {GHANA_EMERGENCY_NUMBER} for emergency services, and phone your pickup branch to
              reach CIT.
            </p>
            <Button variant="ghost" size="sm" onClick={raise} className="mt-2 px-0">
              Try the alert again
            </Button>
          </div>
        )}
      </div>
    </section>
  );
};
