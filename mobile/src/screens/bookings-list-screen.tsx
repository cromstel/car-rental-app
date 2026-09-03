import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';

/** Phase 1 stub — Phase 5 wires GET /api/bookings (existing route). */
export const BookingsListScreen = () => (
  <View style={styles.container}>
    <ThemedText type="title">My bookings</ThemedText>
    <ThemedText>Bookings list — Phase 5</ThemedText>
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
});
