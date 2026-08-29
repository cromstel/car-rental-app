'use client';

import { toast } from 'sonner';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useIncidents, useUpdateIncident, type Incident } from '@/hooks/useIncidents';

const SEVERITY_VARIANT: Record<Incident['severity'], 'destructive' | 'warning' | 'secondary'> = {
  CRITICAL: 'destructive',
  HIGH: 'warning',
  MEDIUM: 'secondary',
};

const age = (minutes: number) => {
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? `${hours}h ago` : `${Math.floor(hours / 24)}d ago`;
};

/**
 * Incident queue — PRD §6.9.
 *
 * Sorted server-side by severity then age, so an SOS that has been waiting
 * twenty minutes sits above a geofence breach that just landed. Newest-
 * first would bury exactly the thing this screen exists to surface.
 *
 * Each incident shows the one action it actually needs rather than a row
 * of generic buttons: an SOS shows the customer's phone number, a theft
 * shows the police details, a geofence breach shows where the vehicle
 * went. Deliberately no motion anywhere — an alert list that animates is
 * an alert list people stop reading.
 */
const IncidentCard = ({ incident }: { incident: Incident }) => {
  const update = useUpdateIncident();

  const act = (action: Parameters<typeof update.mutate>[0], success: string) =>
    update.mutate(action, {
      onError: (error) =>
        toast.error(error instanceof Error ? error.message : 'Could not update the incident'),
      onSuccess: (result) => {
        if (result.immobilization?.error) {
          // Never let a failed Start Prevent read as a success. Staff must
          // know the car was not stopped.
          toast.error(`Immobilization did NOT go through: ${result.immobilization.error}`, {
            duration: 15000,
          });
          return;
        }
        toast.success(success);
      },
    });

  const mapUrl =
    incident.lat !== null && incident.lng !== null
      ? `https://maps.google.com/?q=${incident.lat},${incident.lng}`
      : null;

  return (
    <article className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <Badge variant={SEVERITY_VARIANT[incident.severity]}>{incident.type}</Badge>
            {incident.policeNotified && <Badge variant="outline">Police notified</Badge>}
            <span className="text-xs text-muted-foreground">{age(incident.ageMinutes)}</span>
          </div>
          <p className="mt-1 font-medium">{incident.headline}</p>
        </div>
        <span className="font-mono text-xs text-muted-foreground">
          {incident.id.slice(-8).toUpperCase()}
        </span>
      </div>

      <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
        {incident.vehicle && (
          <div className="flex gap-2">
            <dt className="text-muted-foreground">Vehicle</dt>
            <dd>
              {incident.vehicle.make} {incident.vehicle.model} · {incident.vehicle.plateNumber}
            </dd>
          </div>
        )}
        {incident.booking && (
          <div className="flex gap-2">
            <dt className="text-muted-foreground">Customer</dt>
            <dd>
              {incident.booking.customer.fullName} ·{' '}
              <a className="underline" href={`tel:${incident.booking.customer.phone}`}>
                {incident.booking.customer.phone}
              </a>
            </dd>
          </div>
        )}
        <div className="flex gap-2">
          <dt className="text-muted-foreground">Location</dt>
          <dd>
            {mapUrl ? (
              <a className="underline" href={mapUrl} target="_blank" rel="noreferrer">
                View on map
              </a>
            ) : (
              // Said plainly rather than rendered as 0, 0.
              'No GPS fix'
            )}
          </dd>
        </div>
      </dl>

      {incident.type === 'SOS' && (
        <p className="rounded-md border border-destructive/40 bg-destructive/10 p-2 text-sm">
          Call the customer first. If they do not answer and you believe they are in danger, call{' '}
          <span className="font-medium">112</span> yourself and give their last known location.
        </p>
      )}

      {incident.policeStep && !incident.policeNotified && (
        <p className="rounded-md border border-warning/40 bg-warning/10 p-2 text-sm">
          Report to the Ghana Police Service on{' '}
          <a className="font-medium underline" href={`tel:${incident.emergencyNumber}`}>
            {incident.emergencyNumber}
          </a>
          , quoting reference{' '}
          <span className="font-mono">CIT-{incident.id.slice(-8).toUpperCase()}</span>. Mark it
          below once you have made the call.
        </p>
      )}

      <div className="flex flex-wrap gap-2 border-t border-border pt-3">
        {incident.policeStep && !incident.policeNotified && (
          <Button
            variant="ghost"
            size="sm"
            disabled={update.isPending}
            onClick={() =>
              act({ id: incident.id, policeNotified: true }, 'Recorded as reported to the police')
            }
          >
            I have called the police
          </Button>
        )}
        {incident.vehicle && (
          <Button
            variant="ghost"
            size="sm"
            disabled={update.isPending}
            onClick={() =>
              act({ id: incident.id, immobilize: true }, 'Start Prevent sent — vehicle immobilized')
            }
          >
            Immobilize (Start Prevent)
          </Button>
        )}
        <Button
          variant="ghost"
          size="sm"
          disabled={update.isPending}
          onClick={() => act({ id: incident.id, resolve: true }, 'Incident closed')}
        >
          Resolve
        </Button>
      </div>
    </article>
  );
};

export const IncidentsPanel = () => {
  const { data, isLoading } = useIncidents();

  if (isLoading) return <p className="text-sm text-muted-foreground">Loading…</p>;

  if (!data || data.incidents.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border p-8 text-center">
        <p className="font-medium">No open incidents.</p>
        <p className="mt-1 text-sm text-muted-foreground">
          SOS alerts, geofence breaches and theft reports appear here the moment they are raised.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {data.incidents.map((incident) => (
        <IncidentCard key={incident.id} incident={incident} />
      ))}
    </div>
  );
};
