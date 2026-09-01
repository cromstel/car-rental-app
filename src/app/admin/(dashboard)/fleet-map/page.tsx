'use client';

import dynamic from 'next/dynamic';

import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useFleetMap } from '@/hooks/useFleetMap';

// Leaflet touches `window` at import time — never render it server-side
// (TODO-CHECKLIST.md §15 already anticipates a lazy-loaded map via
// dynamic import for exactly this reason).
const FleetMapView = dynamic(
  () => import('@/components/gps/FleetMapView').then((mod) => mod.FleetMapView),
  {
    ssr: false,
    loading: () => <div className="h-[600px] w-full animate-pulse rounded-lg bg-muted" />,
  },
);

/**
 * Live fleet map — PRD §6.8. "Live" means the most recent GPSTrackingLog
 * row per vehicle (see api/gps/fleet/route.ts's comment) — until a vendor
 * webhook actually delivers fixes, every vehicle shows "No signal", which
 * is the honest state of GPS in this build (TODO-CHECKLIST.md §8: Cartrack
 * and Tramigo remain stubs, no docs/credentials reachable yet).
 */
const FleetMapPage = () => {
  const { data, isLoading } = useFleetMap();

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-xl font-semibold">Live fleet map</h1>
        <p className="text-sm text-muted-foreground">
          Positions refresh every 20 seconds. Red markers are outside a permitted area; orange marks
          SOS alerts, purple marks theft alerts.
        </p>
      </div>

      {isLoading && <div className="h-[600px] w-full animate-pulse rounded-lg bg-muted" />}
      {data && (
        <FleetMapView fleet={data.fleet} geofences={data.geofences} incidents={data.incidents} />
      )}

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Plate</TableHead>
            <TableHead>Vehicle</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Provider</TableHead>
            <TableHead>Last fix</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data?.fleet.map((vehicle) => (
            <TableRow key={vehicle.id}>
              <TableCell className="font-medium">{vehicle.plateNumber}</TableCell>
              <TableCell>
                {vehicle.make} {vehicle.model}
              </TableCell>
              <TableCell>{vehicle.status}</TableCell>
              <TableCell>{vehicle.gpsProvider}</TableCell>
              <TableCell>
                {vehicle.lastFix ? (
                  <span className={vehicle.lastFix.geofenceBreach ? 'text-destructive' : undefined}>
                    {new Date(vehicle.lastFix.timestamp).toLocaleString()}
                    {vehicle.lastFix.geofenceBreach && ' · outside area'}
                  </span>
                ) : (
                  <Badge variant="outline">No signal</Badge>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
};

export default FleetMapPage;
