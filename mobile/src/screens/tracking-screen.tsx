import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';

import { ThemedText } from '@/components/themed-text';

/** Phase 1 stub — Phase 5 wires react-native-maps + polls the new
 * GET /api/bookings/[id]/tracking route (Phase 4), surfacing the
 * `degraded` flag as a visible banner, never a silently-stale pin. */
export const TrackingScreen = () => {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <View style={styles.container}>
      <ThemedText type="title">Track booking {id}</ThemedText>
      <ThemedText>Live tracking — Phase 5</ThemedText>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
});
