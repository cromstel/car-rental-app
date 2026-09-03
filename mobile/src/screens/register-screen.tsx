import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';

/** Phase 1 stub — Phase 2 fills in the real registration form (react-hook-form
 * + @shared/types' registrationSchema, Turnstile via WebView). */
export const RegisterScreen = () => (
  <View style={styles.container}>
    <ThemedText type="title">Register</ThemedText>
    <ThemedText>Registration form — Phase 2</ThemedText>
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
});
