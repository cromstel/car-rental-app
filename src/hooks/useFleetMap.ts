import { useQuery } from '@tanstack/react-query';
import type { Geofence } from '@/hooks/useGeofences';

export type FleetVehicle = {
  id: string;
  make: string;
  model: string;
  plateNumber: string;
  status: string;
  branchId: string;
  gpsProvider: 'CARTRACK' | 'TRAMIGO';
  lastFix: {
    lat: number;
    lng: number;
    speedKph: number | null;
    timestamp: string;
    geofenceBreach: boolean;
  } | null;
};

export type IncidentMarker = {
  id: string;
  type: 'SOS' | 'THEFT';
  lat: number;
  lng: number;
  createdAt: string;
};

const fetchFleetMap = async (): Promise<{
  fleet: FleetVehicle[];
  geofences: Geofence[];
  incidents: IncidentMarker[];
}> => {
  const response = await fetch('/api/gps/fleet');
  if (!response.ok) throw new Error('Failed to load fleet positions');
  return response.json();
};

// A map is exactly the "live" data IMPLEMENT.md §10 contrasts with
// reference data — short staleTime and an active refetch interval so
// staff watching it see fixes as they arrive (matches useIncidents'
// 20s poll for the same "this is a queue/board people watch" reason).
export const useFleetMap = () =>
  useQuery({
    queryKey: ['gps', 'fleet'],
    queryFn: fetchFleetMap,
    staleTime: 15_000,
    refetchInterval: 20_000,
  });
