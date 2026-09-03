import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';

/** Phase 1 stub — Phase 3 wires the real Smile ID (@smileid/usesmileid)
 * capture flow: consent → document (both sides) → selfie/liveness →
 * submit, using the existing web-shared token/webhook backend. */
export const KycScreen = () => (
  <View style={styles.container}>
    <ThemedText type="title">Identity verification</ThemedText>
    <ThemedText>Smile ID capture flow — Phase 3</ThemedText>
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
});
