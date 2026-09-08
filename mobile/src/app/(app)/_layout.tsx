import { Redirect, Tabs, useRouter } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { useSession } from '@/lib/session/session-context';

/**
 * Emergency shortcut, floating above the tab bar on every signed-in screen.
 *
 * Deliberately not a tab: PRD §6.9 requires the panic control to be reachable
 * from anywhere in under two taps, and a tab is only "one tap" from the four
 * screens that happen to be siblings — from a booking detail or a payment
 * screen it is a back-navigation away. This sits above the whole stack, so
 * the count is one tap from everywhere.
 *
 * No entrance animation and no pressed-state flourish beyond a slight
 * opacity change, matching the web SosPanel's reasoning: a control someone
 * reaches for in a crisis should be instantly present and completely still.
 */
const SosFab = () => {
  const theme = useTheme();
  const router = useRouter();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Emergency help"
      accessibilityHint="Opens emergency options, including calling Ghana emergency services"
      onPress={() => router.push('/sos')}
      style={({ pressed }) => [
        styles.fab,
        { backgroundColor: theme.destructive, opacity: pressed ? 0.85 : 1 },
      ]}
    >
      <ThemedText style={[styles.fabLabel, { color: '#FFFFFF' }]}>SOS</ThemedText>
    </Pressable>
  );
};

/** Session-guarded tab area. */
export default function AppLayout() {
  const { status } = useSession();

  if (status === 'loading') {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator />
      </View>
    );
  }

  if (status !== 'authenticated') return <Redirect href="/(auth)/login" />;

  return (
    <View style={styles.root}>
      <Tabs screenOptions={{ headerShown: false }}>
        <Tabs.Screen name="search" options={{ title: 'Search' }} />
        <Tabs.Screen name="bookings" options={{ title: 'Bookings' }} />
        <Tabs.Screen name="loyalty" options={{ title: 'Loyalty' }} />
        <Tabs.Screen name="chat" options={{ title: 'Support' }} />
        <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
      </Tabs>
      <SosFab />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  fab: {
    position: 'absolute',
    right: 16,
    // Clear of the tab bar on both platforms.
    bottom: 96,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  fabLabel: { fontWeight: '700' },
});
