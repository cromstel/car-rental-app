import { z } from 'zod';

/**
 * Shared primitive schemas reused across the customer, corporate, branch,
 * vehicle, and booking schemas. Business rules here trace back to
 * CIT_Car_Rentals_PRD.md §4 (Ghana Post GPS code format) and §6.1 (minimum
 * driver age). Keep these in one place — every other schema in /types
 * imports from here rather than re-declaring the same regex/refinement.
 */

// Ghana Post GPS digital address code, e.g. "GA-183-9092" (PRD §4).
export const ghanaPostGpsCodeSchema = z
  .string()
  .regex(/^[A-Z]{2}-\d{2,4}-\d{3,4}$/, 'Enter a valid Ghana Post GPS code (e.g. GA-183-9092)');

// Ghanaian phone numbers: accept local (0XXXXXXXXX) and E.164 (+233XXXXXXXXX).
export const ghanaPhoneSchema = z
  .string()
  .regex(
    /^(\+233\d{9}|0\d{9})$/,
    'Enter a valid Ghana phone number (e.g. 024XXXXXXX or +233XXXXXXXXX)',
  );

export const MINIMUM_DRIVER_AGE = 20;

export const dateOfBirthSchema = z.coerce.date().refine(
  (dob) => {
    const today = new Date();
    let age = today.getFullYear() - dob.getFullYear();
    const monthDiff = today.getMonth() - dob.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
      age -= 1;
    }
    return age >= MINIMUM_DRIVER_AGE;
  },
  { message: `You must be at least ${MINIMUM_DRIVER_AGE} years old to register` },
);

export const idTypeSchema = z.enum(['GHANA_CARD', 'PASSPORT', 'VOTERS_ID']);

// Minimal blocklist seed — lib/auth checks against a larger maintained list
// server-side; this is the client-side first pass only (IMPLEMENT.md §12).
export const COMMON_PASSWORDS = new Set([
  'password123',
  '123456789012',
  'qwertyuiop12',
  'letmein12345',
  'password1234',
]);

export const passwordSchema = z
  .string()
  .min(12, 'Password must be at least 12 characters')
  .refine((val) => /[A-Z]/.test(val), {
    message: 'Password must contain at least one uppercase letter',
  })
  .refine((val) => /[a-z]/.test(val), {
    message: 'Password must contain at least one lowercase letter',
  })
  .refine((val) => /[0-9]/.test(val), {
    message: 'Password must contain at least one number',
  })
  .refine((val) => /[^A-Za-z0-9]/.test(val), {
    message: 'Password must contain at least one special character',
  })
  .refine((val) => !COMMON_PASSWORDS.has(val.toLowerCase()), {
    message: 'This password is too common — choose something harder to guess',
  });

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export type PaginationQuery = z.infer<typeof paginationQuerySchema>;
