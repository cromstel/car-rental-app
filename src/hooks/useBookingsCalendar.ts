import { useQuery } from '@tanstack/react-query';

export interface CalendarBooking {
  id: string;
  startDate: string;
  endDate: string;
  status: string;
  pickupBranchId: string;
  totalGhs: number;
  customer: { id: string; fullName: string; phone: string };
  vehicle: { id: string; make: string; model: string; plateNumber: string };
}

export function useBookingsCalendar(params: {
  branchId?: string;
  status?: string;
  vehicleId?: string;
}) {
  return useQuery({
    queryKey: ['bookingsCalendar', params],
    queryFn: async () => {
      const search = new URLSearchParams();
      if (params.branchId) search.set('branchId', params.branchId);
      if (params.status) search.set('status', params.status);
      if (params.vehicleId) search.set('vehicleId', params.vehicleId);

      const response = await fetch(`/api/bookings/calendar?${search}`);
      if (!response.ok) throw new Error('Failed to fetch bookings calendar');
      return response.json() as Promise<{ bookings: CalendarBooking[]; from: string; to: string }>;
    },
    staleTime: 30 * 1000,
  });
}
