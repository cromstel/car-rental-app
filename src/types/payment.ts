import { z } from 'zod';

/** Payments — PRD §6.6. Invoice is gated server-side (IMPLEMENT.md §5, §12)
 * — this schema only describes the shape; eligibility is re-checked in the
 * route handler regardless of what the client submits. */
export const paymentMethodSchema = z.enum(['CARD', 'CASH', 'MOMO', 'INVOICE', 'BANK_TRANSFER']);
export type PaymentMethodName = z.infer<typeof paymentMethodSchema>;

export const momoProviderSchema = z.enum(['MTN', 'AIRTELTIGO', 'TELECEL']);
export type MomoProviderName = z.infer<typeof momoProviderSchema>;

export const initiatePaymentSchema = z
  .object({
    bookingId: z.string().min(1),
    method: paymentMethodSchema,
    momoProvider: momoProviderSchema.optional(),
    momoNumber: z.string().optional(),
  })
  .refine((data) => data.method !== 'MOMO' || (data.momoProvider && data.momoNumber), {
    message: 'Select a Mobile Money provider and enter the MoMo number',
    path: ['momoProvider'],
  });
export type InitiatePaymentInput = z.infer<typeof initiatePaymentSchema>;

/** Corporate account approval — PRD §6.6, manual Finance/Billing Admin
 * decision by design (IMPLEMENT.md §11 — never automate this). */
export const corporateApprovalSchema = z.object({
  corporateProfileId: z.string().min(1),
  creditLimitGhs: z.coerce.number().positive().default(20000),
  paymentTermsDays: z.coerce.number().int().positive().default(5),
  approve: z.boolean(),
});
export type CorporateApprovalInput = z.infer<typeof corporateApprovalSchema>;

export const creditLimitIncreaseSchema = z.object({
  corporateProfileId: z.string().min(1),
  newCreditLimitGhs: z.coerce.number().positive(),
});
export type CreditLimitIncreaseInput = z.infer<typeof creditLimitIncreaseSchema>;
