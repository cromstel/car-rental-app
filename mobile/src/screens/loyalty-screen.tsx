import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';

/** Phase 1 stub — Phase 5 wires GET /api/customers/me/loyalty (new route,
 * Phase 4 — nothing customer-facing exists for loyalty today). */
export const LoyaltyScreen = () => (
  <View style={styles.container}>
    <ThemedText type="title">Loyalty</ThemedText>
    <ThemedText>Points & tier — Phase 5</ThemedText>
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
});
