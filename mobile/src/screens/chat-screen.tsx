import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';

/** Phase 1 stub — Phase 5 wires GET /api/support/conversations (new route,
 * Phase 4), GET /api/support/conversations/[id], POST /api/support/chat
 * (all existing except the list route). */
export const ChatScreen = () => (
  <View style={styles.container}>
    <ThemedText type="title">Support</ThemedText>
    <ThemedText>AI support chat — Phase 5</ThemedText>
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
});
