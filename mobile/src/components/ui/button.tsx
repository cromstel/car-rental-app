import { ActivityIndicator, Pressable, StyleSheet, type PressableProps } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';

type ButtonProps = Omit<PressableProps, 'children' | 'style'> & {
  label: string;
  /** Shows a spinner and blocks presses. */
  loading?: boolean;
  variant?: 'primary' | 'secondary' | 'destructive';
};

/**
 * The app's only button. Exists because the same
 * `Pressable` + `StyleSheet` + white-label block was being copy-pasted into
 * every screen, with the fill colour hardcoded each time.
 */
export const Button = ({
  label,
  loading = false,
  variant = 'primary',
  disabled,
  ...rest
}: ButtonProps) => {
  const theme = useTheme();

  const background =
    variant === 'secondary'
      ? theme.backgroundElement
      : variant === 'destructive'
        ? theme.destructive
        : theme.primary;
  const labelColor = variant === 'secondary' ? theme.text : theme.primaryForeground;
  const isDisabled = Boolean(disabled) || loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: background, opacity: isDisabled ? 0.5 : pressed ? 0.85 : 1 },
      ]}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={labelColor} />
      ) : (
        <ThemedText style={{ color: labelColor }}>{label}</ThemedText>
      )}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  button: {
    borderRadius: 8,
    paddingVertical: 14,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48, // comfortable tap target
  },
});
