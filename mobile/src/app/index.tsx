import { Redirect } from 'expo-router';

import { useSession } from '@/lib/session/session-context';

/** Entry gate — routes to the authenticated tab area or the auth stack
 * depending on session state. Phase 1: session is always 'unauthenticated'
 * (session-context.tsx stub), so this always sends to (auth) for now. */
export default function Index() {
  const { status } = useSession();

  if (status === 'authenticated') return <Redirect href="/(app)/search" />;
  return <Redirect href="/(auth)/login" />;
}
