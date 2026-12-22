import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { VehicleInput, VehicleStatus } from '@/types/vehicle';

export type Vehicle = VehicleInput & {
  id: string;
  status: VehicleStatus;
  photos: string[];
  branch: { id: string; name: string };
  vehicleType: { id: string; name: string };
  createdAt: string;
  updatedAt: string;
};

export type VehicleFilters = { branchId?: string; status?: VehicleStatus; vehicleTypeId?: string };

const fetchVehicles = async (
  filters: VehicleFilters,
): Promise<{ vehicles: Vehicle[]; total: number }> => {
  const params = new URLSearchParams({ page: '1', pageSize: '100' });
  if (filters.branchId) params.set('branchId', filters.branchId);
  if (filters.status) params.set('status', filters.status);
  if (filters.vehicleTypeId) params.set('vehicleTypeId', filters.vehicleTypeId);

  const response = await fetch(`/api/vehicles?${params.toString()}`);
  if (!response.ok) throw new Error('Failed to load vehicles');
  return response.json();
};

// Fleet composition/status changes far more often than branches/vehicle
// types — a short staleTime keeps status flips (Available → Maintenance)
// from looking stale across staff sessions (IMPLEMENT.md §10).
export const useVehicles = (filters: VehicleFilters = {}) =>
  useQuery({
    queryKey: ['vehicles', filters],
    queryFn: () => fetchVehicles(filters),
    staleTime: 30 * 1000,
  });

export const useCreateVehicle = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: VehicleInput) => {
      const response = await fetch('/api/vehicles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: unknown };
        throw new Error(typeof body.error === 'string' ? body.error : 'Failed to create vehicle');
      }
      return response.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['vehicles'] }),
  });
};

export const useUpdateVehicle = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      ...input
    }: Partial<VehicleInput> & { id: string; status?: VehicleStatus }) => {
      const response = await fetch(`/api/vehicles/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: unknown };
        throw new Error(typeof body.error === 'string' ? body.error : 'Failed to update vehicle');
      }
      return response.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['vehicles'] }),
  });
};

export const useDeleteVehicle = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await fetch(`/api/vehicles/${id}`, {
        method: 'DELETE',
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: unknown };
        throw new Error(typeof body.error === 'string' ? body.error : 'Failed to delete vehicle');
      }
      return response.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['vehicles'] }),
  });
};
