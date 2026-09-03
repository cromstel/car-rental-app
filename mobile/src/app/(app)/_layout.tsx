import { Redirect, Tabs } from 'expo-router';

import { useSession } from '@/lib/session/session-context';

/** Session-guarded tab area. Phase 1: session is always 'unauthenticated'
 * (stub), so this always redirects out — verified reachable once Phase 2
 * wires a real session. */
export default function AppLayout() {
  const { status } = useSession();

  if (status !== 'authenticated') return <Redirect href="/(auth)/login" />;

  return (
    <Tabs screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="search" options={{ title: 'Search' }} />
      <Tabs.Screen name="bookings" options={{ title: 'Bookings' }} />
      <Tabs.Screen name="loyalty" options={{ title: 'Loyalty' }} />
      <Tabs.Screen name="chat" options={{ title: 'Support' }} />
    </Tabs>
  );
}
