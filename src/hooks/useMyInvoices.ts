import { useQuery } from '@tanstack/react-query';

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

/**
 * Invoice types mirroring the API response from /api/invoices
 */
export type Invoice = {
  id: string;
  bookingId: string;
  corporateProfileId: string | null;
  amountGhs: string;
  dueDate: string;
  status: string;
  createdAt: string;
  lineItems?: InvoiceLineItem[];
  corporateProfile?: {
    id: string;
    companyName: string;
    tin: string | null;
    invoiceSuspended: boolean;
  } | null;
};

export type MyInvoicesResponse = {
  invoices: Invoice[];
  total: number;
  page: number;
  pageSize: number;
};

const fetchMyInvoices = async (params?: {
  page?: number;
  pageSize?: number;
}): Promise<MyInvoicesResponse> => {
  const search = new URLSearchParams();
  if (params?.page) search.set('page', String(params.page));
  if (params?.pageSize) search.set('pageSize', String(params.pageSize));
  search.set('page', String(params?.page ?? 1));
  search.set('pageSize', String(params?.pageSize ?? 20));

  // Customer-scoped endpoint — /api/invoices requires FINANCE_ADMIN/ADMIN
  // and would 403 for the signed-in customer this hook serves.
  const response = await fetch(`/api/customers/me/invoices?${search.toString()}`);
  if (!response.ok) {
    if (response.status === 401) throw new Error('Please sign in to see your invoices.');
    if (response.status === 403) throw new Error('You do not have permission to view invoices.');
    throw new Error('Could not load your invoices');
  }
  return response.json();
};

/**
 * A customer's own invoices — the API scopes this to the session's
 * customer id via corporate profile linkage.
 * Requires FINANCE_ADMIN or ADMIN role per the API route.
 */
export const useMyInvoices = (params?: { page?: number; pageSize?: number }) =>
  useQuery({
    queryKey: ['my-invoices', params?.page, params?.pageSize],
    queryFn: () => fetchMyInvoices(params),
    staleTime: 30 * 1000,
  });
