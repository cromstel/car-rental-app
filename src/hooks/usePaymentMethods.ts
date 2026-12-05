import { useQuery } from '@tanstack/react-query';

/**
 * Payment method types.
 *
 * There is no SavedCard shape on purpose: CIT has no saved-card feature and
 * must not define a type that implies one. Cards are entered on Paystack's
 * hosted checkout at payment time (TODO-CHECKLIST.md §15.8); the API returns
 * an empty `cards` array until a real, server-side tokenized payment method
 * exists (which would require a schema change owned elsewhere).
 */
export type SavedMomo = {
  id: string;
  provider: 'MTN' | 'AIRTELTIGO' | 'TELECEL';
  number: string;
  isDefault: boolean;
};

export type PaymentMethodsResponse = {
  /** Always empty — CIT stores no card details (see the note above). */
  cards: never[];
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
