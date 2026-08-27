import { z } from 'zod';

/** Tax Configuration — PRD §6.4a, IMPLEMENT.md §14. Finance/Billing Admin
 * self-service only — never a value only engineers can change. */
export const taxRuleUpdateSchema = z.object({
  taxRuleId: z.string().min(1),
  active: z.boolean(),
  ratePct: z.coerce.number().min(0).max(100),
});
export type TaxRuleUpdateInput = z.infer<typeof taxRuleUpdateSchema>;

export const taxRuleCreateSchema = z.object({
  name: z.string().min(1, 'Name the new tax/levy, e.g. "Tourism Levy"'),
  ratePct: z.coerce.number().min(0).max(100),
  active: z.boolean().default(false),
});
export type TaxRuleCreateInput = z.infer<typeof taxRuleCreateSchema>;
