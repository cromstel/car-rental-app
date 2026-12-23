import { View, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';

type DetailLineProps = {
  label: string;
  value: string;
  bold?: boolean;
};

/**
 * Reusable detail line component showing a justified label and value.
 */
export function DetailLine({ label, value, bold = false }: DetailLineProps) {
  return <View style={styles.line}>
    <ThemedText type={bold ? 'smallBold' : 'small'} themeColor={bold ? 'text' : 'textSecondary'}>
      {label}
    </ThemedText>
    <ThemedText type={bold ? 'smallBold' : 'small'}>{value}</ThemedText>
  </View>
}

const styles = StyleSheet.create({
  line: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
});
