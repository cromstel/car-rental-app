import { useLocalSearchParams, useRouter } from 'expo-router';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { ErrorState, LoadingState } from '@/components/ui/screen-state';
import { useTheme } from '@/hooks/use-theme';
import { parseAddOns, useBooking } from '@/hooks/use-api';
import { dateTime, ghs, humanizeStatus, shortDate } from '@/lib/format';

/**
 * One booking in full — PRD §6.6.
 *
 * The price breakdown is reconstructed from the booking's own columns rather
 * than from a quote. `GET /api/bookings/[id]` spreads the whole Prisma row,
 * so `baseAmountGhs`, `discountGhs`, `oneWayFeeGhs`, `vatGhs`, `nhilGhs` and
 * `getfundGhs` all arrive as scale-padded Decimal STRINGS ("1234.5600") —
 * the same figures the availability quote gave as plain numbers. Everything
 * goes through `ghs()` so the two representations render identically.
 */
export const BookingDetailScreen = () => {
  const theme = useTheme();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const booking = useBooking(id);

  if (booking.isLoading) return <LoadingState label="Loading booking…" />;
  if (booking.isError) {
    return (
      <ErrorState message={(booking.error as Error).message} onRetry={() => booking.refetch()} />
    );
  }
  if (!booking.data) return <ErrorState message="Booking not found." />;

  const b = booking.data;
  const addOns = parseAddOns(b.addOns);
  const extras = [
    addOns.childSeat ? 'Child seat' : null,
    addOns.additionalDriver ? 'Additional driver' : null,
    addOns.insuranceUpgrade ? 'Insurance upgrade' : null,
  ].filter(Boolean) as string[];

  const paid = b.payments.some((p) => p.status === 'PAID');
  const awaitingPayment = b.status === 'PENDING' && !paid;

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl refreshing={booking.isRefetching} onRefresh={() => booking.refetch()} />
      }
    >
      <View>
        <ThemedText type="title">
          {b.vehicle ? `${b.vehicle.make} ${b.vehicle.model}` : 'Booking'}
        </ThemedText>
        <ThemedText themeColor="textSecondary">
          {b.vehicle?.plateNumber} · {humanizeStatus(b.status)}
        </ThemedText>
      </View>

      <View style={[styles.card, { borderColor: theme.border }]}>
        <Line label="Pick-up" value={`${shortDate(b.startDate)} · ${b.pickupBranch?.name ?? '—'}`} />
        <Line label="Return" value={`${shortDate(b.endDate)} · ${b.dropoffBranch?.name ?? '—'}`} />
        {b.pickupBranch?.ghanaPostGpsCode ? (
          <Line label="Pick-up GPS code" value={b.pickupBranch.ghanaPostGpsCode} />
        ) : null}
      </View>

      <ThemedText type="subtitle">Price</ThemedText>
      <View style={[styles.card, { borderColor: theme.border }]}>
        <Line label="Rental" value={ghs(b.baseAmountGhs)} />
        {Number(b.discountGhs) > 0 ? (
          <Line label="Discount" value={`− ${ghs(b.discountGhs)}`} />
        ) : null}
        {Number(b.oneWayFeeGhs) > 0 ? (
          <Line label="One-way transfer fee" value={ghs(b.oneWayFeeGhs)} />
        ) : null}
        {Number(b.vatGhs) > 0 ? <Line label="VAT" value={ghs(b.vatGhs)} /> : null}
        {Number(b.nhilGhs) > 0 ? <Line label="NHIL" value={ghs(b.nhilGhs)} /> : null}
        {Number(b.getfundGhs) > 0 ? <Line label="GETFund" value={ghs(b.getfundGhs)} /> : null}
        <View style={[styles.total, { borderTopColor: theme.border }]}>
          <Line label="Total" value={ghs(b.totalGhs)} bold />
          <Line label="Refundable deposit" value={ghs(b.depositGhs)} />
        </View>
      </View>

      {extras.length > 0 ? (
        <>
          <ThemedText type="subtitle">Extras</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {extras.join(' · ')}
          </ThemedText>
        </>
      ) : null}

      <ThemedText type="subtitle">Payments</ThemedText>
      {b.payments.length === 0 ? (
        <ThemedText type="small" themeColor="textSecondary">
          Nothing recorded against this booking yet.
        </ThemedText>
      ) : (
        b.payments.map((payment) => (
          <View key={payment.id} style={[styles.card, { borderColor: theme.border }]}>
            <Line label={payment.method} value={ghs(payment.amountGhs)} />
            <Line
              label={humanizeStatus(payment.status)}
              value={dateTime(payment.createdAt)}
            />
          </View>
        ))
      )}

      {awaitingPayment ? (
        <Button
          label="Pay for this booking"
          onPress={() => router.push({ pathname: '/(app)/bookings/[id]/payment', params: { id } })}
        />
      ) : null}

      {b.status === 'ACTIVE' ? (
        <Button
          label="Track this vehicle"
          variant="secondary"
          onPress={() => router.push({ pathname: '/(app)/bookings/[id]/tracking', params: { id } })}
        />
      ) : null}
    </ScrollView>
  );
};

const Line = ({ label, value, bold = false }: { label: string; value: string; bold?: boolean }) => (
  <View style={styles.line}>
    <ThemedText type={bold ? 'smallBold' : 'small'} themeColor={bold ? 'text' : 'textSecondary'}>
      {label}
    </ThemedText>
    <ThemedText type={bold ? 'smallBold' : 'small'}>{value}</ThemedText>
  </View>
);

const styles = StyleSheet.create({
  container: { padding: 24, gap: 12, paddingBottom: 140 },
  card: { borderWidth: 1, borderRadius: 8, padding: 12, gap: 6 },
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  total: { borderTopWidth: 1, paddingTop: 8, marginTop: 4, gap: 6 },
});
