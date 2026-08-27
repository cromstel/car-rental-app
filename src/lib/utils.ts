import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** Standard shadcn/ui class-merging helper. */
export const cn = (...inputs: ClassValue[]): string => twMerge(clsx(inputs));

/**
 * React Hook Form types a `z.coerce.number()` field's value as `unknown` —
 * that's the schema's *input* shape (pre-parse, before Zod coerces it to a
 * real number), which is what the field-values generic has to use (see
 * e.g. VehicleFormInput's comment in src/types/vehicle.ts). An
 * `<input type="number">` needs `string | number`, so every numeric
 * Zod-coerced form field narrows through this helper rather than passing
 * `field.value` straight through.
 */
export const numericFieldValue = (value: unknown): string | number =>
  typeof value === 'number' || typeof value === 'string' ? value : '';
