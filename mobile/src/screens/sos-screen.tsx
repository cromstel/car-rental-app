import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';

/** Phase 1 stub — Phase 5 wires POST /api/incidents/sos (existing route) +
 * expo-location, with a tap-to-call-112 affordance. Reachable from a
 * global floating action button, not tab-nested — must stay reachable
 * from anywhere in under two taps. */
export const SosScreen = () => (
  <View style={styles.container}>
    <ThemedText type="title">SOS</ThemedText>
    <ThemedText>Emergency alert — Phase 5</ThemedText>
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
});
