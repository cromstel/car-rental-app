import { useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { useQueryClient } from '@tanstack/react-query';

import { ghanaPhoneSchema } from '@shared/types/common';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { ErrorState, LoadingState } from '@/components/ui/screen-state';
import { SelectField } from '@/components/ui/select-field';
import { TextField } from '@/components/ui/text-field';
import { useTheme } from '@/hooks/use-theme';
import { queryKeys, useBooking, useStartPayment, type StartPaymentInput } from '@/hooks/use-api';
import { apiJson } from '@/lib/api/client';
import { ghs } from '@/lib/format';

/**
 * Paystack payment — PRD §6.7, IMPLEMENT.md §6.
 *
 * **Why this polls instead of reading a redirect.** The obvious design is
 * `WebBrowser.openAuthSessionAsync(url, 'citcarrentals://…')` and waiting for
 * `type: 'success'`. That cannot work here: `initializeTransaction`
 * (src/lib/paystack/index.ts) sends no `callback_url`, so Paystack redirects
 * to whatever the dashboard has configured and the auth session never
 * resolves back into the app. `openBrowserAsync` is therefore the honest
 * choice — it tells us the customer came back, and nothing about whether
 * they paid.
 *
 * Payment truth lives in the Paystack webhook, server-side, exactly as on
 * web. So after the browser closes this polls the booking a bounded number
 * of times and then STOPS, with a state that says plainly that confirmation
 * is still outstanding. An unbounded spinner would be wrong in production
 * (webhooks can lag) and actively misleading in development, where Paystack
 * cannot reach localhost at all and the booking stays PENDING forever.
 */

const POLL_ATTEMPTS = 6;
const POLL_INTERVAL_MS = 3000;

const MOMO_PROVIDERS = [
  { value: 'MTN' as const, label: 'MTN MoMo' },
  { value: 'AIRTELTIGO' as const, label: 'AirtelTigo Money' },
  { value: 'TELECEL' as const, label: 'Telecel Cash' },
];

type Phase = 'idle' | 'confirming' | 'confirmed' | 'unconfirmed';

export const PaymentScreen = () => {
  const theme = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { id } = useLocalSearchParams<{ id: string }>();

  const booking = useBooking(id);
  const startPayment = useStartPayment();

  const [method, setMethod] = useState<'CARD' | 'MOMO'>('CARD');
  const [momoProvider, setMomoProvider] = useState<'MTN' | 'AIRTELTIGO' | 'TELECEL' | null>(null);
  const [momoNumber, setMomoNumber] = useState('');
  const [phase, setPhase] = useState<Phase>('idle');
  const [failure, setFailure] = useState<string | null>(null);

  const momoNumberValid = ghanaPhoneSchema.safeParse(momoNumber).success;
  const canPay = method === 'CARD' || (Boolean(momoProvider) && momoNumberValid);

  if (booking.isLoading) return <LoadingState label="Loading booking…" />;
  if (booking.isError) {
    return (
      <ErrorState message={(booking.error as Error).message} onRetry={() => booking.refetch()} />
    );
  }
  if (!booking.data) return <ErrorState message="Booking not found." />;

  const b = booking.data;
  const dueGhs = Number(b.totalGhs) + Number(b.depositGhs);
  const alreadyPaid = b.payments.some((p) => p.status === 'PAID');

  if (alreadyPaid || b.status !== 'PENDING') {
    return (
      <ScrollView contentContainerStyle={styles.container}>
        <ThemedText type="title">Nothing left to pay</ThemedText>
        <ThemedText themeColor="textSecondary">
          This booking is {b.status.toLowerCase()} and cannot be paid for again.
        </ThemedText>
        <Button
          label="Back to booking"
          onPress={() => router.replace({ pathname: '/(app)/bookings/[id]', params: { id } })}
        />
      </ScrollView>
    );
  }

  /** Bounded poll — see the note at the top of this file. */
  const awaitConfirmation = async () => {
    setPhase('confirming');
    for (let attempt = 0; attempt < POLL_ATTEMPTS; attempt += 1) {
      // eslint-disable-next-line no-await-in-loop -- a poll IS sequential
      await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
      try {
        // eslint-disable-next-line no-await-in-loop -- same
        const fresh = await apiJson<{ booking: typeof b }>(`/api/bookings/${id}`);
        if (
          fresh.booking.status !== 'PENDING' ||
          fresh.booking.payments.some((p) => p.status === 'PAID')
        ) {
          queryClient.setQueryData(queryKeys.booking(id), fresh.booking);
          void queryClient.invalidateQueries({ queryKey: queryKeys.bookings });
          setPhase('confirmed');
          return;
        }
      } catch {
        // A failed poll is not a failed payment — keep trying until the
        // attempt budget runs out, then say so honestly.
      }
    }
    setPhase('unconfirmed');
  };

  const pay = async () => {
    setFailure(null);
    const input: StartPaymentInput =
      method === 'CARD'
        ? { bookingId: id, method: 'CARD' }
        : {
            bookingId: id,
            method: 'MOMO',
            momoProvider: momoProvider!,
            // Required by initiatePaymentSchema's refine — a MoMo charge
            // without it is rejected before it ever reaches Paystack.
            momoNumber,
          };

    try {
      const { authorizationUrl } = await startPayment.mutateAsync(input);
      await WebBrowser.openBrowserAsync(authorizationUrl);
      await awaitConfirmation();
    } catch (error) {
      setFailure((error as Error).message);
      setPhase('idle');
    }
  };

  if (phase === 'confirmed') {
    return (
      <ScrollView contentContainerStyle={styles.container}>
        <ThemedText type="title">Payment confirmed</ThemedText>
        <ThemedText themeColor="textSecondary">
          Your booking is confirmed. You will get a receipt by email.
        </ThemedText>
        <Button
          label="View booking"
          onPress={() => router.replace({ pathname: '/(app)/bookings/[id]', params: { id } })}
        />
      </ScrollView>
    );
  }

  if (phase === 'unconfirmed') {
    return (
      <ScrollView contentContainerStyle={styles.container}>
        <ThemedText type="title">Still confirming</ThemedText>
        <ThemedText themeColor="textSecondary">
          We have not had confirmation from the payment provider yet. If you completed the payment,
          this usually clears within a few minutes — your booking updates on its own and we will not
          charge you twice.
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Do not pay again. If nothing changes within an hour, contact CIT support with your booking
          reference {id.slice(-8).toUpperCase()}.
        </ThemedText>
        <Button label="Check again" onPress={awaitConfirmation} />
        <Button
          label="Back to booking"
          variant="secondary"
          onPress={() => router.replace({ pathname: '/(app)/bookings/[id]', params: { id } })}
        />
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <ThemedText type="title">Pay for your booking</ThemedText>

      <View style={[styles.card, { borderColor: theme.border }]}>
        <View style={styles.line}>
          <ThemedText type="small" themeColor="textSecondary">
            Rental total
          </ThemedText>
          <ThemedText type="small">{ghs(b.totalGhs)}</ThemedText>
        </View>
        <View style={styles.line}>
          <ThemedText type="small" themeColor="textSecondary">
            Refundable deposit
          </ThemedText>
          <ThemedText type="small">{ghs(b.depositGhs)}</ThemedText>
        </View>
        <View style={[styles.line, styles.total, { borderTopColor: theme.border }]}>
          <ThemedText type="smallBold">Due now</ThemedText>
          <ThemedText type="smallBold">{ghs(dueGhs)}</ThemedText>
        </View>
      </View>

      <SelectField
        label="Payment method"
        value={method}
        options={[
          { value: 'CARD', label: 'Card' },
          { value: 'MOMO', label: 'Mobile Money' },
        ]}
        onChange={setMethod}
      />

      {method === 'MOMO' ? (
        <>
          <SelectField
            label="Mobile Money provider"
            value={momoProvider}
            options={MOMO_PROVIDERS}
            onChange={setMomoProvider}
          />
          <TextField
            label="Mobile Money number"
            value={momoNumber}
            onChangeText={setMomoNumber}
            keyboardType="phone-pad"
            placeholder="0244000000"
            autoComplete="tel"
            error={
              momoNumber.length > 0 && !momoNumberValid
                ? 'Enter a Ghana number, e.g. 0244000000 or +233244000000'
                : undefined
            }
          />
        </>
      ) : null}

      <Button
        label={phase === 'confirming' ? 'Confirming payment…' : `Pay ${ghs(dueGhs)}`}
        disabled={!canPay}
        loading={startPayment.isPending || phase === 'confirming'}
        onPress={pay}
      />

      <ThemedText type="small" themeColor="textSecondary">
        You will be taken to Paystack to pay securely. Come back to this screen when you are done.
      </ThemedText>

      {failure ? <ThemedText themeColor="destructive">{failure}</ThemedText> : null}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { padding: 24, gap: 12, paddingBottom: 140 },
  card: { borderWidth: 1, borderRadius: 8, padding: 12, gap: 6 },
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  total: { borderTopWidth: 1, paddingTop: 8, marginTop: 4 },
});
