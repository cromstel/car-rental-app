import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';

/**
 * Web fallback — the Smile ID mobile SDK (@smileid/usesmileid) is native-
 * only (VisionCamera frame processors, native ML analyzers, native
 * request signing). Metro picks this file over kyc-screen.tsx for the web
 * build target automatically (platform-extension resolution), so the real
 * screen's native-only imports never reach the web bundle at all.
 */
export function KycScreen() {
  return <View style={styles.container}>
    <ThemedText type="title">Identity verification</ThemedText>
    <ThemedText>
      Identity verification requires a camera and is only available in the CIT Car Rentals mobile
      app on iOS or Android.
    </ThemedText>
  </View>
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
});
