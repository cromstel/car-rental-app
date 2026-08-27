'use client';

import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import type { BookingAddOns } from '@/types/booking';

/**
 * BookingContext — IMPLEMENT.md §2. Holds in-progress, not-yet-submitted
 * booking-flow state (search → select vehicle → add-ons → payment method)
 * across the multi-step customer booking flow (PRD §6.5, key flow #1).
 * Nothing here is authoritative — the server recomputes price, taxes, and
 * eligibility (verification status, credit limit) independently at
 * submission time (IMPLEMENT.md §12).
 */

export type InProgressBooking = {
  branchId: string | null;
  dropoffBranchId: string | null;
  vehicleTypeId: string | null;
  vehicleId: string | null;
  startDate: Date | null;
  endDate: Date | null;
  addOns: BookingAddOns;
};

const emptyBooking: InProgressBooking = {
  branchId: null,
  dropoffBranchId: null,
  vehicleTypeId: null,
  vehicleId: null,
  startDate: null,
  endDate: null,
  addOns: { childSeat: false, additionalDriver: false, insuranceUpgrade: false },
};

type BookingContextValue = {
  booking: InProgressBooking;
  updateBooking: (patch: Partial<InProgressBooking>) => void;
  resetBooking: () => void;
};

const BookingContext = createContext<BookingContextValue | undefined>(undefined);

export const BookingProvider = ({ children }: { children: ReactNode }) => {
  const [booking, setBooking] = useState<InProgressBooking>(emptyBooking);

  const value = useMemo<BookingContextValue>(
    () => ({
      booking,
      updateBooking: (patch) => setBooking((prev) => ({ ...prev, ...patch })),
      resetBooking: () => setBooking(emptyBooking),
    }),
    [booking],
  );

  return <BookingContext.Provider value={value}>{children}</BookingContext.Provider>;
};

export const useBooking = (): BookingContextValue => {
  const ctx = useContext(BookingContext);
  if (!ctx) {
    throw new Error('useBooking must be used within a BookingProvider');
  }
  return ctx;
};
