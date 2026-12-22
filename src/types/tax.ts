import { z } from 'zod';

/**
 * Tax rule update schema — used in PATCH /api/tax-rules/[id].
 * Tax rule ID is in the URL path, so omitted from the request body.
 */
export const taxRuleUpdateSchema = z.object({
  taxRuleId: z.string().min(1),
  active: z.boolean(),
  ratePct: z.number().min(0).max(100),
});
export type TaxRuleUpdateInput = z.infer<typeof taxRuleUpdateSchema>;

/**
 * Tax rule creation schema — PRD §6.4a. Managed by Finance/Billing Admin.
 * A tax rule has a name and percentage rate applied during booking calculation.
 */
export const taxRuleCreateSchema = z.object({
  name: z.string().min(1, 'Name the new tax/levy, e.g. "Tourism Levy"'),
  ratePct: z.number().min(0).max(100),
  active: z.boolean().optional().default(false),
});
export type TaxRuleCreateInput = z.infer<typeof taxRuleCreateSchema>;

/**
 * Form input type for create/update tax rule forms.
 * Uses `z.input` to capture the raw input shape (strings from form fields, optional active).
 */
export type TaxRuleFormInput = z.input<typeof taxRuleCreateSchema>;
