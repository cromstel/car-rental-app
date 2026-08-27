import { useQuery } from '@tanstack/react-query';

export type PricingAuditEntry = {
  id: string;
  entity: string;
  entityId: string;
  entityLabel: string;
  field: string;
  oldValue: string;
  newValue: string;
  changedAt: string;
  changedBy: { id: string; fullName: string };
};

const fetchPricingAudit = async (
  entity?: string,
): Promise<{ entries: PricingAuditEntry[]; total: number }> => {
  const params = new URLSearchParams({ page: '1', pageSize: '50' });
  if (entity) params.set('entity', entity);
  const response = await fetch(`/api/pricing-audit?${params.toString()}`);
  if (!response.ok) throw new Error('Failed to load price history');
  return response.json();
};

/** Price history — PRD §6.4. Finance/Billing Admin and Administrator only;
 * a non-permitted staff session gets a redirect from the API, so this is
 * only mounted on screens those roles reach. */
export const usePricingAudit = (entity?: string) =>
  useQuery({
    queryKey: ['pricing-audit', entity ?? 'all'],
    queryFn: () => fetchPricingAudit(entity),
  });
