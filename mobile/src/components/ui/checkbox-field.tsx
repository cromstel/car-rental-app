import { StyleSheet, View } from 'react-native';
import { Checkbox } from '@react-native-community/checkbox';
import { ThemedText } from '../themed-text';
import { useTheme } from '@/hooks/use-theme';

type CheckboxFieldProps = {
  label: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
  error?: string;
};

export const CheckboxField = ({
  label,
  value,
  onValueChange,
  disabled = false,
  error,
}: CheckboxFieldProps) => {
  const theme = useTheme();

  return (
    <View style={styles.container}>
      <View style={styles.checkboxWrapper}>
        <Checkbox
          value={value}
          onValueChange={onValueChange}
          disabled={disabled}
          tintColors={{
            true: theme.primary,
            false: theme.border,
          }}
        />
        <ThemedText type="small" style={[styles.label, disabled && styles.labelDisabled]}>
          {label}
        </ThemedText>
      </View>
      {error && <ThemedText type="small" style={styles.error}>{error}</ThemedText>}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { gap: 4 },
  checkboxWrapper: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  label: { flex: 1 },
  labelDisabled: { opacity: 0.5 },
  error: { color: 'red' },
});