import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';

import { ThemedText } from '@/components/themed-text';

/** Phase 1 stub — Phase 5 wires vehicle detail + POST /api/bookings creation. */
export const VehicleDetailScreen = () => {
  const { vehicleId } = useLocalSearchParams<{ vehicleId: string }>();
  return (
    <View style={styles.container}>
      <ThemedText type="title">Vehicle {vehicleId}</ThemedText>
      <ThemedText>Vehicle detail + booking — Phase 5</ThemedText>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
});
