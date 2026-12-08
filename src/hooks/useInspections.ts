import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

export interface HandoverBooking {
  id: string;
  startDate: string;
  endDate: string;
  status: string;
  customer: { id: string; fullName: string; phone: string };
  vehicle: {
    id: string;
    make: string;
    model: string;
    plateNumber: string;
    mileage: number;
    fuelType?: string | null;
    fuelTankCapacityLitres?: number | null;
  };
  /** The PICKUP inspection, for returns — the fuel baseline the return
   * measurement is made against. */
  inspectionReports?: {
    id: string;
    mileage: number | null;
    fuelLevel?: string | null;
    fuelLitres?: number | null;
  }[];
}

export interface HandoverList {
  readyForPickup: HandoverBooking[];
  readyForReturn: HandoverBooking[];
}

export function useHandoverList() {
  return useQuery({
    queryKey: ['handover'],
    queryFn: async () => {
      const response = await fetch('/api/bookings/handover');
      if (!response.ok) throw new Error('Failed to fetch handover list');
      return response.json() as Promise<HandoverList>;
    },
    staleTime: 15 * 1000,
    refetchInterval: 30 * 1000,
  });
}

export interface PickupInput {
  bookingId: string;
  mileage: number;
  fuelLevel: string;
  /** Litres measured in the tank at handover, if taken. */
  fuelLitres?: number | null;
  /** Litres the branch put in before handing over. */
  refuelledLitres?: number | null;
  /** What that refuelling cost, in GHS. */
  refuelledCostGhs?: number | null;
  notes: string;
  photos: string[];
}

export function usePickupInspection() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ bookingId, ...body }: PickupInput) => {
      const response = await fetch(`/api/bookings/${bookingId}/inspections/pickup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to record pickup inspection');
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['handover'] });
    },
  });
}

export interface ReturnInput {
  bookingId: string;
  mileage: number;
  fuelLevel: string;
  /** Litres measured in the tank at return, if taken. */
  fuelLitres?: number | null;
  /** Litres the branch put in to bring the tank back up. */
  refuelledLitres?: number | null;
  /** What that refuelling cost, in GHS. */
  refuelledCostGhs?: number | null;
  notes: string;
  photos: string[];
  needsCleaning: boolean;
  /** Used only when the pickup→return drop could not be measured. */
  fuelShortfallLitres: number;
}

export interface ReturnOutcome {
  bookingId: string;
  inspectionReportId: string;
  extraFees: {
    lines: {
      code: string;
      label: string;
      quantity: number;
      unitRateGhs: number;
      amountGhs: number;
    }[];
    totalGhs: number;
  };
  depositSettlement: { refundGhs: number; stillOwedGhs: number };
  billingRoute: 'INVOICE_ADJUSTMENT' | 'PAYSTACK_REFUND' | 'CASH_COUNTER' | 'NONE';
  refundStatus: 'PENDING' | 'COMPLETED' | 'NOT_APPLICABLE';
  refundError?: string;
  /** What the two handovers showed about fuel, when measurable. */
  fuel?: {
    pickupLitres: number | null;
    returnLitres: number | null;
    consumedLitres: number | null;
    shortfallLitres: number | null;
    litresPer100Km: number | null;
    measured: boolean;
  };
}

export function useReturnInspection() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ bookingId, ...body }: ReturnInput) => {
      const response = await fetch(`/api/bookings/${bookingId}/inspections/return`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to record return inspection');
      }
      const data = await response.json();
      return data.outcome as ReturnOutcome;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['handover'] });
    },
  });
}

export function useUploadInspectionPhoto() {
  return useMutation({
    mutationFn: async ({ bookingId, file }: { bookingId: string; file: File }) => {
      const formData = new FormData();
      formData.append('photo', file);
      const response = await fetch(`/api/bookings/${bookingId}/inspections/photos`, {
        method: 'POST',
        body: formData,
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to upload photo');
      }
      return response.json() as Promise<{ fullUrl: string; thumbnailUrl: string }>;
    },
  });
}
