import { useQuery } from '@tanstack/react-query';

export type TripBookingSummary = {
  id: string;
  startDate: string;
  endDate: string;
  status: string;
  customer: { fullName: string };
  vehicle: { make: string; model: string; plateNumber: string };
};

export type TripPoint = { lat: number; lng: number; speedKph: number | null; timestamp: string };

export type TripDetail = {
  booking: TripBookingSummary & {
    vehicle: TripBookingSummary['vehicle'] & { id: string; branchId: string };
  };
  summary: {
    distanceKm: number;
    durationMinutes: number;
    startedAt: string | null;
    endedAt: string | null;
    maxSpeedKph: number | null;
    averageSpeedKph: number | null;
    pointCount: number;
  };
  points: TripPoint[];
};

const fetchTripBookings = async (): Promise<{ bookings: TripBookingSummary[] }> => {
  const response = await fetch('/api/gps/trips');
  if (!response.ok) throw new Error('Failed to load bookings');
  return response.json();
};

export const useTripBookings = () =>
  useQuery({ queryKey: ['gps', 'trips'], queryFn: fetchTripBookings, staleTime: 60_000 });

const fetchTripDetail = async (bookingId: string): Promise<TripDetail> => {
  const response = await fetch(`/api/gps/trips/${bookingId}`);
  if (!response.ok) throw new Error('Failed to load trip');
  return response.json();
};

export const useTripDetail = (bookingId: string | null) =>
  useQuery({
    queryKey: ['gps', 'trips', bookingId],
    queryFn: () => fetchTripDetail(bookingId as string),
    enabled: Boolean(bookingId),
  });
