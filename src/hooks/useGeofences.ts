import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { GeofenceInput } from '@/types/geofence';

export type Geofence = GeofenceInput & {
  id: string;
  createdAt: string;
  updatedAt: string;
};

const fetchGeofences = async (): Promise<{ geofences: Geofence[]; total: number }> => {
  const response = await fetch('/api/geofences?page=1&pageSize=100');
  if (!response.ok) throw new Error('Failed to load geofences');
  return response.json();
};

// Fence definitions change about as rarely as branches do — same
// staleTime rationale as useBranches.
export const useGeofences = () =>
  useQuery({
    queryKey: ['geofences'],
    queryFn: fetchGeofences,
    staleTime: 5 * 60 * 1000,
  });

export const useCreateGeofence = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: GeofenceInput) => {
      const response = await fetch('/api/geofences', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: unknown };
        throw new Error(typeof body.error === 'string' ? body.error : 'Failed to create geofence');
      }
      return response.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['geofences'] }),
  });
};

export const useUpdateGeofence = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...input }: Partial<GeofenceInput> & { id: string }) => {
      const response = await fetch(`/api/geofences/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: unknown };
        throw new Error(typeof body.error === 'string' ? body.error : 'Failed to update geofence');
      }
      return response.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['geofences'] }),
  });
};
