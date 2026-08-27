import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { MaintenanceLogInput } from '@/types/vehicle';

type MaintenanceLog = MaintenanceLogInput & { id: string; performedAt: string };

const fetchMaintenanceLogs = async (
  vehicleId: string,
): Promise<{ maintenanceLogs: MaintenanceLog[] }> => {
  const response = await fetch(`/api/vehicles/${vehicleId}/maintenance`);
  if (!response.ok) throw new Error('Failed to load maintenance history');
  return response.json();
};

export const useMaintenanceLogs = (vehicleId: string) =>
  useQuery({
    queryKey: ['maintenance-logs', vehicleId],
    queryFn: () => fetchMaintenanceLogs(vehicleId),
    enabled: Boolean(vehicleId),
  });

export const useCreateMaintenanceLog = (vehicleId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: Omit<MaintenanceLogInput, 'vehicleId'>) => {
      const response = await fetch(`/api/vehicles/${vehicleId}/maintenance`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: unknown };
        throw new Error(typeof body.error === 'string' ? body.error : 'Failed to log maintenance');
      }
      return response.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['maintenance-logs', vehicleId] }),
  });
};
