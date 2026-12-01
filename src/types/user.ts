import { z } from 'zod';

/** Internal staff/admin accounts — PRD §5. Role controls permissions;
 * department is organizational only (IMPLEMENT.md §3, never used for
 * access control). */
export const userRoleSchema = z.enum([
  'STAFF',
  'BRANCH_MANAGER',
  'FLEET_MANAGER',
  'FINANCE_ADMIN',
  'ADMIN',
  'CUSTOMER_SUPPORT',
]);
export type UserRole = z.infer<typeof userRoleSchema>;

export const departmentSchema = z.enum([
  'OPERATIONS',
  'FLEET_MAINTENANCE',
  'FINANCE_BILLING',
  'CUSTOMER_SUPPORT',
  'IT_ENGINEERING',
  'EXECUTIVE',
]);
export type Department = z.infer<typeof departmentSchema>;

const BRANCH_SCOPED_ROLES: UserRole[] = ['STAFF', 'BRANCH_MANAGER'];

export const createStaffUserSchema = z
  .object({
    fullName: z.string().min(2),
    email: z.string().email(),
    role: userRoleSchema,
    department: departmentSchema,
    branchId: z.string().optional(),
  })
  .refine((data) => !BRANCH_SCOPED_ROLES.includes(data.role) || Boolean(data.branchId), {
    message: 'Branch-scoped roles (Staff, Branch Manager) require a branch',
    path: ['branchId'],
  });
export type CreateStaffUserInput = z.infer<typeof createStaffUserSchema>;
