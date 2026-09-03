import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';

import { ThemedText } from '@/components/themed-text';

/** Phase 1 stub — Phase 5 wires GET /api/bookings/[id] (new route, Phase 4). */
export const BookingDetailScreen = () => {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <View style={styles.container}>
      <ThemedText type="title">Booking {id}</ThemedText>
      <ThemedText>Booking detail — Phase 5</ThemedText>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
});
