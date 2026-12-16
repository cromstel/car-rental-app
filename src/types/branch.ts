import { z } from 'zod';
import { ghanaPhoneSchema, ghanaPostGpsCodeSchema } from './common';

export const branchSchema = z.object({
  name: z.string().min(2, 'Enter the branch name'),
  city: z.string().min(2, 'Enter the city'),
  address: z.string().min(5, 'Enter the full address'),
  streetAddress: z.string().optional(),
  postalCode: z.string().optional(),
  region: z.string().optional(),
  country: z.string().default('Ghana'),
  ghanaPostGpsCode: ghanaPostGpsCodeSchema,
  contactPhone: ghanaPhoneSchema.optional(),
  operatingHours: z.string().min(3, 'Enter operating hours, e.g. 06:00–22:00 daily'),
  active: z.boolean().default(true),
  managerId: z.string().optional().nullable(),
});

export type BranchInput = z.infer<typeof branchSchema>;
export type BranchFormInput = z.input<typeof branchSchema>;

export const departmentSchema = z.object({
  name: z.string().min(2, 'Enter department name'),
  code: z.string().min(2, 'Enter department code'),
  description: z.string().optional(),
  branchId: z.string().min(1, 'Branch assignment is required'),
  managerId: z.string().optional().nullable(),
  active: z.boolean().default(true),
});

export type DepartmentInput = z.infer<typeof departmentSchema>;
export type DepartmentFormInput = z.input<typeof departmentSchema>;
