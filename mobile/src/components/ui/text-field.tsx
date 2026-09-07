import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';

type TextFieldProps = TextInputProps & {
  label?: string;
  error?: string;
};

/** Labelled text input with inline error text — one definition, themed. */
export const TextField = ({ label, error, style, ...rest }: TextFieldProps) => {
  const theme = useTheme();

  return (
    <View style={styles.field}>
      {label ? <ThemedText type="small">{label}</ThemedText> : null}
      <TextInput
        placeholderTextColor={theme.textSecondary}
        style={[
          styles.input,
          {
            borderColor: error ? theme.destructive : theme.border,
            color: theme.text,
            backgroundColor: theme.background,
          },
          style,
        ]}
        {...rest}
      />
      {error ? <ThemedText themeColor="destructive">{error}</ThemedText> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  field: { gap: 4 },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    minHeight: 48,
  },
});
