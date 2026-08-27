import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** Standard shadcn/ui class-merging helper. */
export const cn = (...inputs: ClassValue[]): string => twMerge(clsx(inputs));
