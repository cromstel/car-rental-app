import { useRouter } from 'expo-router';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/screen-state';
import { useTheme } from '@/hooks/use-theme';
import { useMyBookings } from '@/hooks/use-api';
import { ghs, humanizeStatus, shortDate } from '@/lib/format';

/**
 * My bookings — PRD §6.6.
 *
 * Note what this list deliberately does NOT claim. `GET /api/bookings`
 * includes the vehicle but not the payments, so a `PENDING` booking whose
 * card payment failed is indistinguishable here from one created a moment
 * ago. Labelling either "unpaid" would be a guess, so the status is shown as
 * the server reports it and the payment position is left to the detail
 * screen, which does load payments.
 */

const statusColor = (status: string, theme: ReturnType<typeof useTheme>): string => {
  switch (status) {
    case 'ACTIVE':
    case 'CONFIRMED':
    case 'COMPLETED':
      return theme.success;
    case 'CANCELLED':
    case 'NO_SHOW':
      return theme.destructive;
    default:
      return theme.textSecondary;
  }
};

export const BookingsListScreen = () => {
  const theme = useTheme();
  const router = useRouter();
  const bookings = useMyBookings();

  if (bookings.isLoading) return <LoadingState label="Loading your bookings…" />;
  if (bookings.isError) {
    return (
      <ErrorState message={(bookings.error as Error).message} onRetry={() => bookings.refetch()} />
    );
  }

  return (
    <FlatList
      contentContainerStyle={styles.container}
      data={bookings.data ?? []}
      keyExtractor={(item) => item.id}
      refreshControl={
        <RefreshControl
          refreshing={bookings.isRefetching}
          onRefresh={async () => {
            await bookings.refetch();
          }}
        />
      }
      ListHeaderComponent={<ThemedText type="title">My bookings</ThemedText>}
      renderItem={({ item }) => (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/(app)/bookings/[id]', params: { id: item.id } })}
          style={({ pressed }) => [
            styles.card,
            { borderColor: theme.border, opacity: pressed ? 0.85 : 1 },
          ]}
        >
          <View style={styles.row}>
            <ThemedText type="smallBold">
              {item.vehicle ? `${item.vehicle.make} ${item.vehicle.model}` : 'Vehicle'}
            </ThemedText>
            <ThemedText type="small" style={{ color: statusColor(item.status, theme) }}>
              {humanizeStatus(item.status)}
            </ThemedText>
          </View>
          <ThemedText type="small" themeColor="textSecondary">
            {shortDate(item.startDate)} → {shortDate(item.endDate)}
            {item.vehicle ? ` · ${item.vehicle.plateNumber}` : ''}
          </ThemedText>
          <ThemedText type="small">{ghs(item.totalGhs)}</ThemedText>
        </Pressable>
      )}
      ListEmptyComponent={
        <EmptyState
          title="No bookings yet"
          hint="Search for a vehicle to make your first booking."
        />
      }
    />
  );
};

const styles = StyleSheet.create({
  container: { padding: 24, gap: 12, paddingBottom: 140 },
  card: { borderWidth: 1, borderRadius: 8, padding: 12, gap: 4, marginTop: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
});
