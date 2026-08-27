import { useMutation } from '@tanstack/react-query';
import type { RegistrationInput } from '@/types/customer';

/**
 * Registration mutation — calls the custom orchestration route (NOT Better
 * Auth's own /sign-up/email directly) because registration also collects
 * KYC/profile fields Better Auth's schema doesn't know about — see
 * app/api/customers/register/route.ts for the full explanation.
 */
const registerCustomer = async (input: RegistrationInput): Promise<{ user: { id: string } }> => {
  const response = await fetch('/api/customers/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { error?: unknown };
    throw new Error(typeof body.error === 'string' ? body.error : 'Registration failed');
  }

  return response.json();
};

export const useRegisterCustomer = () =>
  useMutation({
    mutationFn: registerCustomer,
  });
