import { z } from 'zod';
import { userRoleSchema, departmentSchema } from '@/types/user';

export const updateStaffUserSchema = z
  .object({
    firstName: z.string().min(2, 'First name is required').optional(),
    lastName: z.string().min(2, 'Last name is required').optional(),
    email: z.string().email().optional(),
    role: userRoleSchema.optional(),
    department: departmentSchema.optional(),
    branchId: z.string().nullable().optional(),
    active: z.boolean().optional(),
  })
  .refine(
    (data) => {
      if (data.role && ['STAFF', 'BRANCH_MANAGER', 'BRANCH_ADMIN'].includes(data.role)) {
        return data.branchId !== null && data.branchId !== undefined && data.branchId !== '';
      }
      return true;
    },
    {
      message: 'Branch-scoped roles (Staff, Branch Manager, Branch Admin) require a branch',
      path: ['branchId'],
    },
  );

export type UpdateStaffUserInput = z.infer<typeof updateStaffUserSchema>;
