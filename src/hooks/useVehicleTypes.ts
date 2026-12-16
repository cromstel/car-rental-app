import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { VehicleTypeInput } from '@/types/vehicle';

type DiscountTier = { id: string; minDays: number; discountPct: string };
type VehicleType = VehicleTypeInput & { id: string; discountTiers: DiscountTier[] };

const fetchVehicleTypes = async (): Promise<{ vehicleTypes: VehicleType[]; total: number }> => {
  const response = await fetch('/api/vehicle-types?page=1&pageSize=100');
  if (!response.ok) throw new Error('Failed to load vehicle types');
  return response.json();
};

// Reference data — changes rarely, long staleTime (IMPLEMENT.md §10), same
// treatment as useBranches.
export const useVehicleTypes = () =>
  useQuery({
    queryKey: ['vehicle-types'],
    queryFn: fetchVehicleTypes,
    staleTime: 5 * 60 * 1000,
  });

export const useCreateVehicleType = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: VehicleTypeInput) => {
      const response = await fetch('/api/vehicle-types', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: unknown };
        throw new Error(
          typeof body.error === 'string' ? body.error : 'Failed to create vehicle type',
        );
      }
      return response.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['vehicle-types'] }),
  });
};

export const useUpdateVehicleType = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...input }: Partial<VehicleTypeInput> & { id: string }) => {
      const response = await fetch(`/api/vehicle-types/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: unknown };
        throw new Error(
          typeof body.error === 'string' ? body.error : 'Failed to update vehicle type',
        );
      }
      return response.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['vehicle-types'] }),
  });
};

export const useDeleteVehicleType = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await fetch(`/api/vehicle-types/${id}`, {
        method: 'DELETE',
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: unknown };
        throw new Error(
          typeof body.error === 'string' ? body.error : 'Failed to delete vehicle type',
        );
      }
      return response.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['vehicle-types'] }),
  });
};
