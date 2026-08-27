import { z } from 'zod';
import { ghanaPhoneSchema, ghanaPostGpsCodeSchema } from './common';

/** Branch CRUD — PRD §6.2. No fixed branch count anywhere: this schema
 * validates one branch record, never an enum of allowed branches. */
export const branchSchema = z.object({
  name: z.string().min(2, 'Enter the branch name'),
  city: z.string().min(2, 'Enter the city'),
  address: z.string().min(5, 'Enter the full address'),
  ghanaPostGpsCode: ghanaPostGpsCodeSchema,
  contactPhone: ghanaPhoneSchema.optional(),
  operatingHours: z.string().min(3, 'Enter operating hours, e.g. 06:00–22:00 daily'),
  active: z.boolean().default(true),
});
export type BranchInput = z.infer<typeof branchSchema>;
// `active` has a `.default(true)`, so the schema's input shape (`active`
// optional — what a form's raw field values look like before submission)
// differs from its output shape (`active` required — what `BranchInput`
// above is and what the API/hooks layer expects). `useForm`'s field-values
// generic needs the input shape; see BranchForm.tsx.
export type BranchFormInput = z.input<typeof branchSchema>;
