import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

/**
 * Payment method types
 */
export type SavedCard = {
  id: string;
  brand: string;
  last4: string;
  expMonth: number;
  expYear: number;
  name: string | null;
  isDefault: boolean;
};

export type SavedMomo = {
  id: string;
  provider: 'MTN' | 'AIRTELTIGO' | 'TELECEL';
  number: string;
  isDefault: boolean;
};

export type PaymentMethodsResponse = {
  cards: SavedCard[];
  momo: SavedMomo[];
};

const fetchPaymentMethods = async (): Promise<PaymentMethodsResponse> => {
  const response = await fetch('/api/payment-methods');
  if (!response.ok) {
    if (response.status === 401) throw new Error('Please sign in to see payment methods.');
    throw new Error('Could not load payment methods');
  }
  return response.json();
};

/**
 * A customer's saved payment methods
 */
export const usePaymentMethods = () =>
  useQuery({
    queryKey: ['payment-methods'],
    queryFn: fetchPaymentMethods,
    staleTime: 5 * 60 * 1000,
  });
