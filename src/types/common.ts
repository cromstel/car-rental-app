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

/**
 * Structured address — PRD §6.1 / the address form card.
 *
 * One shared shape for every address the app collects (customer
 * residential, staff profile, corporate billing, branch premises), so the
 * field set, the labels, the icons and the server-side validation cannot
 * drift apart between forms. Each part is optional individually because
 * the completeness requirements differ per realm (a staff profile address
 * is optional; a customer residential address is not), but every form
 * using this shape renders the same five parts.
 *
 * `ghanaPostGpsCode` is the Ghana-specific postal/GPS code and keeps the
 * PRD §4 format rule; `postalCode` is the generic fallback for
 * non-Ghanaian addresses.
 */
export const addressSchema = z.object({
  /** Street name, house/building number, landmark — the "Street Name" row. */
  streetAddress: z.string().min(2, 'Enter the street name').optional().or(z.literal('')),
  /** Postal / GPS code — Ghana Post GPS code for Ghanaian addresses. */
  postalCode: z.string().optional().or(z.literal('')),
  /** Region / State. */
  region: z.string().min(2, 'Enter the region or state').optional().or(z.literal('')),
  /** City / town. */
  city: z.string().min(2, 'Enter the city').optional().or(z.literal('')),
  /** Country. */
  country: z.string().min(2, 'Select a country').optional().or(z.literal('')),
});
export type AddressInput = z.infer<typeof addressSchema>;

/**
 * The Ghana Post GPS code, validated separately from the generic
 * `postalCode` because PRD §4 mandates its exact format — but only when
 * the address is actually in Ghana (a non-Ghanaian address has no Ghana
 * Post GPS code, and forcing one there would be wrong).
 */
export const ghanaPostGpsCodeForCountry = (country?: string) =>
  country?.trim().toLowerCase() === 'ghana'
    ? ghanaPostGpsCodeSchema
    : z.string().optional().or(z.literal(''));

/**
 * Flatten a structured address into the one-line form the DB columns and
 * the print/display surfaces use. Empty parts are dropped rather than
 * leaving stray separators behind, and the order is the postal
 * convention: street, then city, then region, then postal code, then
 * country.
 */
export const formatAddress = (address: {
  streetAddress?: string | null;
  city?: string | null;
  region?: string | null;
  postalCode?: string | null;
  country?: string | null;
}): string =>
  [
    address.streetAddress,
    address.city,
    address.region,
    address.postalCode,
    address.country,
  ]
    .map((part) => part?.trim())
    .filter((part): part is string => Boolean(part))
    .join(', ');
