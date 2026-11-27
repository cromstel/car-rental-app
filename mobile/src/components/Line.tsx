import { View, StyleSheet } from 'react-native';
import { ThemedText } from '@/components/ThemedText';

interface LineProps {
  label: string;
  value: string;
  bold?: boolean;
}

export const Line = ({ label, value, bold = false }: LineProps) => (
  <View style={styles.line}>
    <ThemedText type={bold ? 'smallBold' : 'small'} themeColor={bold ? 'text' : 'textSecondary'}>
      {label}
    </ThemedText>
    <ThemedText type={bold ? 'smallBold' : 'small'}>{value}</ThemedText>
  </View>
);

const styles = StyleSheet.create({
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
});
