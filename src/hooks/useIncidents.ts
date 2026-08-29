import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

export type Incident = {
  id: string;
  type: 'SOS' | 'THEFT' | 'GEOFENCE';
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM';
  status: string;
  headline: string;
  policeStep: boolean;
  policeNotified: boolean;
  emergencyNumber: string | null;
  ageMinutes: number;
  lat: number | null;
  lng: number | null;
  createdAt: string;
  resolutionNotes: string | null;
  vehicle: {
    id: string;
    make: string;
    model: string;
    plateNumber: string;
    gpsProvider: string;
  } | null;
  booking: {
    id: string;
    customer: { fullName: string; phone: string; emergencyContactPhone: string | null };
  } | null;
};

const readError = async (response: Response, fallback: string): Promise<never> => {
  const body = (await response.json().catch(() => ({}))) as { error?: unknown };
  throw new Error(typeof body.error === 'string' ? body.error : fallback);
};

/** Open incidents, refetched on a short interval — this is a queue people
 * watch, and a stale SOS is the one thing it must never show. */
export const useIncidents = () =>
  useQuery({
    queryKey: ['incidents'],
    refetchInterval: 20_000,
    queryFn: async (): Promise<{ incidents: Incident[] }> => {
      const response = await fetch('/api/incidents');
      if (!response.ok) await readError(response, 'Could not load incidents');
      return response.json();
    },
  });

export type IncidentAction = {
  id: string;
  policeNotified?: boolean;
  immobilize?: boolean;
  resolve?: boolean;
  notes?: string;
};

export const useUpdateIncident = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      ...action
    }: IncidentAction): Promise<{
      incident: Incident;
      immobilization: { success?: boolean; error?: string } | null;
    }> => {
      const response = await fetch(`/api/incidents/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(action),
      });
      if (!response.ok) await readError(response, 'Could not update the incident');
      return response.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incidents'] }),
  });
};
