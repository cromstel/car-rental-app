import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ErrorState, LoadingState } from '@/components/ui/screen-state';
import { useTheme } from '@/hooks/use-theme';
import { useLoyalty } from '@/hooks/use-api';
import { shortDate } from '@/lib/format';

/**
 * Loyalty points and tier — PRD §6.11.
 *
 * `GET /api/customers/me/loyalty` provisions the account on first read, so a
 * brand-new customer legitimately gets `{ pointsBalance: 0, history: [] }`.
 * That is a real, successful, empty account — not a failure and not a
 * "nothing here" dead end — so the balance card always renders and only the
 * ledger below it gets an empty state explaining how points are earned.
 */
export const LoyaltyScreen = () => {
  const theme = useTheme();
  const loyalty = useLoyalty();

  if (loyalty.isLoading) return <LoadingState label="Loading your points…" />;
  if (loyalty.isError) {
    return (
      <ErrorState message={(loyalty.error as Error).message} onRetry={() => loyalty.refetch()} />
    );
  }
  if (!loyalty.data) return <ErrorState message="Your loyalty account could not be loaded." />;

  const { loyalty: account, history } = loyalty.data;

  return (
    <FlatList
      contentContainerStyle={styles.container}
      data={history}
      keyExtractor={(entry) => entry.id}
      refreshControl={
        <RefreshControl
          refreshing={loyalty.isRefetching}
          onRefresh={async () => {
            await loyalty.refetch();
          }}
        />
      }
      ListHeaderComponent={
        <View style={styles.header}>
          <ThemedText type="title">Loyalty</ThemedText>

          <View style={[styles.balance, { borderColor: theme.border }]}>
            <ThemedText type="small" themeColor="textSecondary">
              Points balance
            </ThemedText>
            <ThemedText style={styles.points}>{account.pointsBalance.toLocaleString()}</ThemedText>
            <ThemedText type="smallBold" style={{ color: theme.primary }}>
              {account.tier} member
            </ThemedText>
          </View>

          <ThemedText type="subtitle">Activity</ThemedText>
        </View>
      }
      renderItem={({ item }) => (
        <View style={[styles.entry, { borderBottomColor: theme.border }]}>
          <View style={styles.entryText}>
            <ThemedText type="small">{item.reason}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {shortDate(item.createdAt)}
            </ThemedText>
          </View>
          <ThemedText
            type="smallBold"
            style={{ color: item.points >= 0 ? theme.success : theme.destructive }}
          >
            {item.points >= 0 ? '+' : ''}
            {item.points}
          </ThemedText>
        </View>
      )}
      ListEmptyComponent={
        <ThemedText type="small" themeColor="textSecondary">
          No activity yet. You earn points when a rental is completed and the vehicle is checked
          back in.
        </ThemedText>
      }
    />
  );
};

const styles = StyleSheet.create({
  container: { padding: 24, paddingBottom: 140 },
  header: { gap: 12, marginBottom: 8 },
  balance: { borderWidth: 1, borderRadius: 12, padding: 20, alignItems: 'center', gap: 4 },
  points: { fontSize: 44, fontWeight: '700', lineHeight: 52 },
  entry: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  entryText: { gap: 2, flex: 1 },
});
