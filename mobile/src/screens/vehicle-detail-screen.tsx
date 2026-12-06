import { useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Switch, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { DetailLine } from '@/components/ui/detail-line';
import { Button } from '@/components/ui/button';
import { ErrorState, LoadingState } from '@/components/ui/screen-state';
import { SelectField } from '@/components/ui/select-field';
import { TextField } from '@/components/ui/text-field';
import { useTheme } from '@/hooks/use-theme';
import {
  useAvailability,
  useCreateBooking,
  useLoyalty,
  type AvailabilityParams,
} from '@/hooks/use-api';
import { BookingRefusedError } from '@/lib/api/client';
import { ghs, shortDate } from '@/lib/format';
import { calculateRedemptionDiscountGhs, validatePointsRedemption } from '@shared/loyalty';

/**
 * Vehicle detail + booking confirmation.
 *
 * **There is no customer-facing `GET /api/vehicles/[id]`** — `/api/vehicles`
 * is staff CRUD. The only route that returns a vehicle together with a price
 * for specific dates is `/api/availability`, and a quote without dates is
 * meaningless anyway. So this screen re-runs the same availability query from
 * its route params and picks its vehicle out of the result. That also makes
 * it work on a cold start or a deep link, where nothing is in the cache.
 */

type Params = AvailabilityParams & { vehicleId: string };

const PAYMENT_METHODS = [
  { value: 'CARD' as const, label: 'Card', hint: 'Pay now' },
  { value: 'MOMO' as const, label: 'Mobile Money', hint: 'Pay now' },
  { value: 'CASH' as const, label: 'Cash', hint: 'Pay staff at pick-up' },
];

export const VehicleDetailScreen = () => {
  const theme = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<Params>();

  const search: AvailabilityParams | null = params.branchId
    ? {
        branchId: params.branchId,
        startDate: params.startDate,
        endDate: params.endDate,
        ...(params.dropoffBranchId ? { dropoffBranchId: params.dropoffBranchId } : {}),
        ...(params.vehicleTypeId ? { vehicleTypeId: params.vehicleTypeId } : {}),
      }
    : null;

  const availability = useAvailability(search);
  const createBooking = useCreateBooking();
  const loyaltyQuery = useLoyalty();

  const [childSeat, setChildSeat] = useState(false);
  const [additionalDriver, setAdditionalDriver] = useState(false);
  const [insuranceUpgrade, setInsuranceUpgrade] = useState(false);
  const [gpsConsent, setGpsConsent] = useState(false);
  const [pointsInput, setPointsInput] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState<'CARD' | 'MOMO' | 'CASH'>('CARD');

  const pointsBalance = loyaltyQuery.data?.loyalty.pointsBalance ?? 0;
  const parsedPoints = parseInt(pointsInput, 10) || 0;
  const match = availability.data?.results.find((r) => r.vehicle.id === params.vehicleId);
  const subtotal = match?.quote.subtotalGhs ?? 0;

  const redemptionValidation = validatePointsRedemption(parsedPoints, pointsBalance, subtotal);
  const loyaltyDiscount = redemptionValidation.valid ? redemptionValidation.discountGhs : 0;

  if (!search) {
    return (
      <ErrorState message="Open this vehicle from a search so we know your dates and branch." />
    );
  }
  if (availability.isLoading) return <LoadingState label="Loading vehicle…" />;
  if (availability.isError) {
    return (
      <ErrorState
        message={(availability.error as Error).message}
        onRetry={() => availability.refetch()}
      />
    );
  }

  if (!match) {
    return (
      <ErrorState
        message="This vehicle is no longer available for those dates."
        onRetry={() => availability.refetch()}
      />
    );
  }

  const { vehicle, quote } = match;
  const refusal = createBooking.error instanceof BookingRefusedError ? createBooking.error : null;

  const confirm = () => {
    createBooking.mutate(
      {
        vehicleId: vehicle.id,
        pickupBranchId: search.branchId,
        // dropoffBranchId is REQUIRED by createBookingSchema even for a
        // same-branch return, unlike the availability search where it is
        // optional and only signals a one-way rental.
        dropoffBranchId: search.dropoffBranchId ?? search.branchId,
        startDate: new Date(search.startDate),
        endDate: new Date(search.endDate),
        addOns: { childSeat, additionalDriver, insuranceUpgrade },
        paymentMethod,
        pointsToRedeem: redemptionValidation.valid ? parsedPoints : 0,
        gpsTrackingConsent: gpsConsent,
      },
      {
        onSuccess: ({ booking }) => {
          if (paymentMethod === 'CASH') {
            router.replace({ pathname: '/(app)/bookings/[id]', params: { id: booking.id } });
          } else {
            router.replace({
              pathname: '/(app)/bookings/[id]/payment',
              params: { id: booking.id },
            });
          }
        },
      },
    );
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View>
        <ThemedText type="title">
          {vehicle.make} {vehicle.model}
        </ThemedText>
        <ThemedText themeColor="textSecondary">
          {vehicle.year} · {vehicle.vehicleType.name} · {vehicle.branch.name}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {[
            vehicle.transmission?.toLowerCase(),
            vehicle.fuelType?.toLowerCase(),
            vehicle.seatingCapacity ? `${vehicle.seatingCapacity} seats` : null,
          ]
            .filter(Boolean)
            .join(' · ')}
        </ThemedText>
      </View>

      <View style={[styles.card, { borderColor: theme.border }]}>
        <ThemedText type="smallBold">
          {shortDate(search.startDate)} → {shortDate(search.endDate)} · {quote.days}{' '}
          {quote.days === 1 ? 'day' : 'days'}
        </ThemedText>

        <DetailLine label="Rental subtotal" value={ghs(quote.subtotalGhs)} />
        {quote.appliedDiscountPct > 0 ? (
          <DetailLine
            label={`Long-rental discount (${quote.appliedDiscountPct}%)`}
            value={`− ${ghs(quote.discountGhs)}`}
          />
        ) : null}
        {quote.oneWayFeeGhs > 0 ? (
          <DetailLine label="One-way transfer fee" value={ghs(quote.oneWayFeeGhs)} />
        ) : null}
        {quote.taxLines.map((tax) => (
          <DetailLine
            key={tax.name}
            label={`${tax.name} (${tax.ratePct}%)`}
            value={ghs(tax.amountGhs)}
          />
        ))}

        <View style={[styles.total, { borderTopColor: theme.border }]}>
          <DetailLine
            label="Total"
            value={ghs(Math.max(0, quote.totalGhs - loyaltyDiscount))}
            bold
          />
          <DetailLine label="Refundable deposit" value={ghs(quote.depositGhs)} />
          <DetailLine
            label="Due at booking"
            value={ghs(Math.max(0, quote.totalDueAtBookingGhs - loyaltyDiscount))}
            bold
          />
        </View>
      </View>

      {pointsBalance > 0 ? (
        <View style={[styles.card, { borderColor: theme.border }]}>
          <ThemedText type="smallBold">Loyalty Points Redemption</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            You have {pointsBalance.toLocaleString()} points available (1 pt = GHS 0.05). Max 50% of
            subtotal.
          </ThemedText>
          <TextField
            label="Points to redeem"
            keyboardType="numeric"
            value={pointsInput}
            onChangeText={setPointsInput}
            error={
              !redemptionValidation.valid && parsedPoints > 0
                ? redemptionValidation.error
                : undefined
            }
          />
          {loyaltyDiscount > 0 ? (
            <DetailLine label="Loyalty discount" value={`− ${ghs(loyaltyDiscount)}`} />
          ) : null}
        </View>
      ) : null}

      <ThemedText type="subtitle">Extras</ThemedText>
      <Toggle label="Child seat" value={childSeat} onChange={setChildSeat} />
      <Toggle label="Additional driver" value={additionalDriver} onChange={setAdditionalDriver} />
      <Toggle label="Insurance upgrade" value={insuranceUpgrade} onChange={setInsuranceUpgrade} />
      <ThemedText type="small" themeColor="textSecondary">
        Extras are recorded on the booking and settled with the branch — they are not included in
        the total above.
      </ThemedText>

      <ThemedText type="subtitle">GPS Tracking Consent (Act 843)</ThemedText>
      <Toggle
        label="I consent to real-time GPS tracking"
        value={gpsConsent}
        onChange={setGpsConsent}
      />
      <ThemedText type="small" themeColor="textSecondary">
        Required to view live vehicle location during your rental.
      </ThemedText>

      <SelectField
        label="How would you like to pay?"
        value={paymentMethod}
        options={PAYMENT_METHODS}
        onChange={setPaymentMethod}
      />

      <Button label="Confirm booking" loading={createBooking.isPending} onPress={confirm} />

      {refusal ? (
        // Eligibility and corporate-credit refusals carry every reason in
        // `issues[]`. Showing only the headline would tell the customer they
        // can't book without telling them what to fix.
        <View style={[styles.card, { borderColor: theme.destructive }]}>
          <ThemedText type="smallBold">{refusal.message}</ThemedText>
          {refusal.issues.map((issue) => (
            <ThemedText key={issue.code} type="small">
              • {issue.message}
            </ThemedText>
          ))}
          <Button
            label="Go to my account"
            variant="secondary"
            onPress={() => router.push('/(app)/profile')}
          />
        </View>
      ) : createBooking.isError ? (
        <ThemedText themeColor="destructive">{(createBooking.error as Error).message}</ThemedText>
      ) : null}
    </ScrollView>
  );
};

const Toggle = ({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) => (
  <View style={styles.line}>
    <ThemedText>{label}</ThemedText>
    <Switch value={value} onValueChange={onChange} accessibilityLabel={label} />
  </View>
);

const styles = StyleSheet.create({
  container: { padding: 24, gap: 12, paddingBottom: 140 },
  card: { borderWidth: 1, borderRadius: 8, padding: 12, gap: 6 },
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  total: { borderTopWidth: 1, paddingTop: 8, marginTop: 4, gap: 6 },
});
