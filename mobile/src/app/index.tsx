import { Redirect } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

import { useSession } from '@/lib/session/session-context';

/** Entry gate — routes to the authenticated tab area or the auth stack
 * depending on session state, once Better Auth's own session check
 * resolves (its own network round-trip on cold start, hence 'loading'). */
export default function Index() {
  const { status } = useSession();

  if (status === 'loading') {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator />
      </View>
    );
  }

  if (status === 'authenticated') return <Redirect href="/(app)/search" />;
  return <Redirect href="/(auth)/login" />;
}
