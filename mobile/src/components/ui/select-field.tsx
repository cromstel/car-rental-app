import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';

export type SelectOption<T extends string> = {
  value: T;
  label: string;
  /** Optional second line — branch city, MoMo number, vehicle type rate. */
  hint?: string;
};

type SelectFieldProps<T extends string> = {
  label?: string;
  value: T | null;
  options: SelectOption<T>[];
  onChange: (value: T) => void;
  error?: string;
  /** Shown when `options` is empty (still loading, or nothing configured). */
  emptyHint?: string;
  /**
   * Cap the height and scroll instead of growing without bound. Branch lists
   * grow with the business; a chip row that pushes the submit button off
   * screen is worse than one that scrolls.
   */
  maxHeight?: number;
};

/**
 * Single-choice chip picker.
 *
 * Promoted out of register-screen.tsx, which hand-rolled this exact
 * `chipRow`/`chip`/`chipSelected` block with the fill colour hardcoded. The
 * search screen needs it twice (pickup branch, vehicle type) and the payment
 * screen twice more (method, MoMo provider) — four more copies of a
 * hardcoded `#208AEF` was the thing worth avoiding.
 *
 * Deliberately not a native picker/modal: every option is visible and
 * one-tap reachable, which suits short lists (branches, vehicle types,
 * payment methods) far better than a wheel behind a tap.
 */
export const SelectField = <T extends string>({
  label,
  value,
  options,
  onChange,
  error,
  emptyHint,
  maxHeight,
}: SelectFieldProps<T>) => {
  const theme = useTheme();

  const chips = (
    <View style={styles.row}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={option.hint ? `${option.label}, ${option.hint}` : option.label}
            onPress={() => onChange(option.value)}
            style={({ pressed }) => [
              styles.chip,
              {
                borderColor: selected ? theme.primary : theme.border,
                backgroundColor: selected ? theme.primary : 'transparent',
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <ThemedText
              type="small"
              style={{ color: selected ? theme.primaryForeground : theme.text }}
            >
              {option.label}
            </ThemedText>
            {option.hint ? (
              <ThemedText
                type="small"
                style={{ color: selected ? theme.primaryForeground : theme.textSecondary }}
              >
                {option.hint}
              </ThemedText>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <View style={styles.field}>
      {label ? <ThemedText type="small">{label}</ThemedText> : null}

      {options.length === 0 ? (
        <ThemedText type="small" themeColor="textSecondary">
          {emptyHint ?? 'Nothing to choose from yet.'}
        </ThemedText>
      ) : maxHeight ? (
        <ScrollView style={{ maxHeight }} nestedScrollEnabled>
          {chips}
        </ScrollView>
      ) : (
        chips
      )}

      {error ? <ThemedText themeColor="destructive">{error}</ThemedText> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  field: { gap: 6 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    borderWidth: 1,
    borderRadius: 16,
    paddingVertical: 8,
    paddingHorizontal: 14,
    minHeight: 44, // tap target
    justifyContent: 'center',
  },
});
