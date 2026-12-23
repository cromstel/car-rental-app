import { ActivityIndicator, StyleSheet, View, type ViewProps } from 'react-native';

import { Button } from '@/components/ui/button';
import { ThemedText } from '@/components/themed-text';

/** Centred page container — the `flex:1 / padding / gap` block every screen repeated. */
export function Screen({ style, ...rest }: ViewProps) {
  return <View style={[styles.screen, style]} {...rest} />
}

/** Centred variant, for loading/empty/error states that should sit mid-screen. */
export function CenteredScreen({ style, ...rest }: ViewProps) {
  return <View style={[styles.screen, styles.centered, style]} {...rest} />
}

export function LoadingState({ label }: { label?: string }) {
  return <CenteredScreen>
    <ActivityIndicator />
    {label ? <ThemedText type="small">{label}</ThemedText> : null}
  </CenteredScreen>
}

/**
 * Error state that shows the SERVER'S message rather than a generic
 * "something went wrong" — the project's stated UX bar is that a refusal
 * explains itself (see the SOS route's own comment about not dropping the
 * 112 instruction).
 */
export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return <CenteredScreen>
    <ThemedText type="subtitle">Something went wrong</ThemedText>
    <ThemedText themeColor="destructive" style={styles.centeredText}>
      {message}
    </ThemedText>
    {onRetry ? <Button label="Try again" variant="secondary" onPress={onRetry} /> : null}
  </CenteredScreen>
}

export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return <CenteredScreen>
    <ThemedText type="subtitle">{title}</ThemedText>
    {hint ? (
      <ThemedText themeColor="textSecondary" style={styles.centeredText}>
        {hint}
      </ThemedText>
    ) : null}
  </CenteredScreen>
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: 24, gap: 12 },
  centered: { alignItems: 'center', justifyContent: 'center' },
  centeredText: { textAlign: 'center' },
});
