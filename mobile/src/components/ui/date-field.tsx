import { useState } from 'react';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { useTheme } from '@/hooks/use-theme';
import { shortDate } from '@/lib/format';

type DateFieldProps = {
  label: string;
  value: Date;
  onChange: (date: Date) => void;
  minimumDate?: Date;
  maximumDate?: Date;
  error?: string;
};

/**
 * Tap-to-open date field.
 *
 * The platforms behave differently and the difference has to be handled
 * rather than papered over: on Android the picker is a system dialog that
 * dismisses itself once a date is chosen, while on iOS it renders inline and
 * stays until something closes it — hence the explicit Done button on iOS
 * only. Rendering the picker unconditionally would pop the Android dialog
 * open the moment the screen mounts.
 */
export const DateField = ({
  label,
  value,
  onChange,
  minimumDate,
  maximumDate,
  error,
}: DateFieldProps) => {
  const theme = useTheme();
  const [open, setOpen] = useState(false);

  return (
    <View style={styles.field}>
      <ThemedText type="small">{label}</ThemedText>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${shortDate(value.toISOString())}. Tap to change.`}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [
          styles.input,
          {
            borderColor: error ? theme.destructive : theme.border,
            backgroundColor: theme.background,
            opacity: pressed ? 0.85 : 1,
          },
        ]}
      >
        <ThemedText>{shortDate(value.toISOString())}</ThemedText>
      </Pressable>

      {open ? (
        <>
          <DateTimePicker
            value={value}
            mode="date"
            display="default"
            minimumDate={minimumDate}
            maximumDate={maximumDate}
            onChange={(event, date) => {
              // Android fires once and closes itself; iOS keeps emitting as
              // the wheel turns, so it stays open until Done.
              if (Platform.OS !== 'ios') setOpen(false);
              if (event.type === 'set' && date) onChange(date);
            }}
          />
          {Platform.OS === 'ios' ? (
            <Button label="Done" variant="secondary" onPress={() => setOpen(false)} />
          ) : null}
        </>
      ) : null}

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
    minHeight: 48,
    justifyContent: 'center',
  },
});
