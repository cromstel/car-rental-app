import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';

import { customerAuthClient } from '@/lib/auth/client';
import { ApiError } from '@/lib/api/client';

/**
 * The app's single QueryClient, configured rather than left on defaults.
 *
 * Two policies, both of which matter more than caching knobs:
 *
 * 1. **Never retry a 4xx.** TanStack Query's default is three retries for
 *    every failure. A 401 from an expired session, a 403 eligibility
 *    refusal, a 409 "this booking isn't ACTIVE" — none of those become true
 *    on the second attempt, and with a tab bar keeping four screens mounted
 *    a single expired session turns into a dozen pointless requests.
 *    `useTracking` already set `retry: false` for exactly this reason; this
 *    generalises it instead of leaving each hook to remember.
 *
 * 2. **A 401 signs the user out.** `SessionProvider` is a read-only view of
 *    Better Auth's stored session, so nothing else notices that the server
 *    has stopped accepting it. Without this the customer sits inside a
 *    logged-in shell where every screen shows an error and no route leads
 *    anywhere useful.
 */

// Better Auth's signOut is itself a network call that can fail, and several
// queries can 401 in the same tick — without this guard a tab bar's worth of
// simultaneous failures fires a sign-out per query.
let signingOut = false;

const handleUnauthorized = (error: unknown) => {
  if (!(error instanceof ApiError) || error.status !== 401) return;
  if (signingOut) return;
  signingOut = true;
  void customerAuthClient
    .signOut()
    .catch(() => {
      // Already signed out server-side, or offline. The local session is
      // cleared either way; nothing useful to show the customer here.
    })
    .finally(() => {
      signingOut = false;
    });
};

export const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError: handleUnauthorized }),
  mutationCache: new MutationCache({ onError: handleUnauthorized }),
  defaultOptions: {
    queries: {
      retry: (failureCount, error) => {
        if (error instanceof ApiError && error.status < 500) return false;
        return failureCount < 2;
      },
      staleTime: 30 * 1000,
    },
    mutations: {
      // A mutation is a write. Retrying one that failed for an unknown
      // reason risks double-booking a vehicle or starting two payments.
      retry: false,
    },
  },
});
