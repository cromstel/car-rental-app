import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';

/** Phase 1 stub — Phase 5 wires branch/vehicle-type pickers (now-public
 * GET /api/branches, /api/vehicle-types from Phase 4) and GET /api/availability. */
export const SearchScreen = () => (
  <View style={styles.container}>
    <ThemedText type="title">Search</ThemedText>
    <ThemedText>Vehicle search — Phase 5</ThemedText>
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
});
