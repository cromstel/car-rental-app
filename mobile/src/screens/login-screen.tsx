import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';

/** Phase 1 stub — Phase 2 fills in password sign-in + the MFA challenge step. */
export const LoginScreen = () => (
  <View style={styles.container}>
    <ThemedText type="title">Log in</ThemedText>
    <ThemedText>Login form — Phase 2</ThemedText>
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
});
