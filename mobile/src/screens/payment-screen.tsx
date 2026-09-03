import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';

import { ThemedText } from '@/components/themed-text';

/** Phase 1 stub — Phase 5 wires POST /api/payments (existing) + opens the
 * Paystack-hosted checkout via expo-web-browser; webhook remains sole
 * source of truth, same as web. */
export const PaymentScreen = () => {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <View style={styles.container}>
      <ThemedText type="title">Pay for booking {id}</ThemedText>
      <ThemedText>Payment — Phase 5</ThemedText>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
});
