import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

/**
 * One line of an invoice's breakdown — TODO-CHECKLIST.md §4.
 * `amountGhs` is a Prisma Decimal, so it arrives as a string.
 */
export type InvoiceLineItem = {
  id: string;
  description: string;
  lineType: string;
  quantity: string;
  unitAmountGhs: string;
  amountGhs: string;
  countsTowardsTotal: boolean;
  position: number;
};

export type Invoice = {
  id: string;
  amountGhs: string;
  dueDate: string;
  status: string;
  overdue: boolean;
  createdAt: string;
  lineItems?: InvoiceLineItem[];
  corporateProfile: { id: string; companyName: string; invoiceSuspended: boolean };
};

const fetchInvoices = async (status?: string): Promise<{ invoices: Invoice[]; total: number }> => {
  const params = new URLSearchParams({ page: '1', pageSize: '50' });
  if (status) params.set('status', status);
  const response = await fetch(`/api/invoices?${params.toString()}`);
  if (!response.ok) throw new Error('Could not load invoices');
  return response.json();
};

export const useInvoices = (status?: string) =>
  useQuery({ queryKey: ['invoices', status ?? 'all'], queryFn: () => fetchInvoices(status) });

export type InvoiceUpdateResult = {
  paidOnTime?: boolean;
  onTimePaymentStreak?: number;
  flaggedForCreditReview?: boolean;
  invoiceSuspended?: boolean;
  escalationReason?: string;
  suspensionCleared?: boolean;
};

export const useUpdateInvoice = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      ...input
    }: {
      id: string;
      markPaid?: boolean;
      clearSuspension?: boolean;
    }): Promise<InvoiceUpdateResult> => {
      const response = await fetch(`/api/invoices/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: unknown };
        throw new Error(typeof body.error === 'string' ? body.error : 'Could not update invoice');
      }
      return response.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['invoices'] }),
  });
};
