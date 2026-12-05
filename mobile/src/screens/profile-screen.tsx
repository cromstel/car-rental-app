import { useState } from 'react';
import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { ErrorState, LoadingState } from '@/components/ui/screen-state';
import { TextField } from '@/components/ui/text-field';
import { useTheme } from '@/hooks/use-theme';
import { useMe, useSendPhoneOtp, useVerifyPhoneOtp } from '@/hooks/use-api';
import { customerAuthClient } from '@/lib/auth/client';
import { shortDate } from '@/lib/format';
import { unregisterPushToken } from '@/lib/push/notifications';

/**
 * Account screen — verification state, and the one place the app can be
 * signed out of.
 *
 * This is where booking refusals land. `POST /api/bookings` returns 403 with
 * an `issues[]` array whose codes (`NOT_VERIFIED`, `EMAIL_NOT_VERIFIED`,
 * `PHONE_NOT_VERIFIED`, `LICENSE_EXPIRED`, …) each describe something the
 * customer has to fix before they can rent. Every one of those needs a
 * destination, so each row here states the position plainly and, where the
 * app can do something about it, offers the action next to it.
 */

type RowProps = {
  title: string;
  value: string;
  ok: boolean;
  /** Neither done nor wrong — e.g. a KYC check still being reviewed. */
  pending?: boolean;
};

const StatusRow = ({ title, value, ok, pending = false }: RowProps) => {
  const theme = useTheme();
  const color = ok ? theme.success : pending ? theme.textSecondary : theme.destructive;

  return (
    <View style={[styles.row, { borderColor: theme.border }]}>
      <ThemedText>{title}</ThemedText>
      <ThemedText type="small" style={{ color }}>
        {value}
      </ThemedText>
    </View>
  );
};

export const ProfileScreen = () => {
  const theme = useTheme();
  const router = useRouter();
  const me = useMe();

  const sendOtp = useSendPhoneOtp();
  const verifyOtp = useVerifyPhoneOtp();
  const [code, setCode] = useState('');
  const [signingOut, setSigningOut] = useState(false);
  // Captured once at mount rather than read during render: `Date.now()` is
  // impure, and a licence expiry cannot meaningfully change while someone is
  // looking at this screen.
  const [now] = useState(() => Date.now());

  if (me.isLoading) return <LoadingState label="Loading your account…" />;
  if (me.isError) {
    return <ErrorState message={(me.error as Error).message} onRetry={() => me.refetch()} />;
  }
  if (!me.data) return <ErrorState message="Your account could not be loaded." />;

  const customer = me.data;
  const licenceExpired = new Date(customer.licenseExpiry).getTime() < now;

  const signOut = async () => {
    setSigningOut(true);
    try {
      // Deregister this device FIRST — while the session is still live,
      // because the server derives the customer from the session and
      // cannot accept an unregister request afterwards. A phone that
      // changes hands must not keep receiving the previous owner's
      // booking notifications.
      await unregisterPushToken();
      await customerAuthClient.signOut();
    } catch {
      // Offline, or the session was already gone server-side. The local
      // session is cleared regardless, so continue to the login screen
      // rather than trapping the customer in an account they've left.
    } finally {
      setSigningOut(false);
      router.replace('/(auth)/login');
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.header}>
        <ThemedText type="title">{customer.fullName}</ThemedText>
        <ThemedText themeColor="textSecondary">{customer.email}</ThemedText>
      </View>

      <ThemedText type="subtitle">Verification</ThemedText>

      <StatusRow
        title="Email"
        value={customer.emailVerified ? 'Verified' : 'Check your inbox'}
        ok={customer.emailVerified}
      />

      <StatusRow
        title="Phone"
        value={customer.phoneVerified ? 'Verified' : `Not verified — ${customer.phone}`}
        ok={customer.phoneVerified}
      />

      {!customer.phoneVerified ? (
        <View style={[styles.actionCard, { borderColor: theme.border }]}>
          <ThemedText type="small" themeColor="textSecondary">
            You need a verified phone number before you can complete a booking.
          </ThemedText>

          {sendOtp.isSuccess ? (
            <>
              <TextField
                label="Enter the 6-digit code we texted you"
                value={code}
                onChangeText={setCode}
                keyboardType="number-pad"
                maxLength={6}
                autoComplete="sms-otp"
                textContentType="oneTimeCode"
                error={verifyOtp.isError ? (verifyOtp.error as Error).message : undefined}
              />
              <Button
                label="Verify phone"
                loading={verifyOtp.isPending}
                disabled={code.length !== 6}
                onPress={() => verifyOtp.mutate(code)}
              />
              <Button
                label="Send a new code"
                variant="secondary"
                loading={sendOtp.isPending}
                onPress={() => sendOtp.mutate()}
              />
            </>
          ) : (
            <>
              <Button
                label="Send verification code"
                loading={sendOtp.isPending}
                onPress={() => sendOtp.mutate()}
              />
              {sendOtp.isError ? (
                <ThemedText themeColor="destructive" type="small">
                  {(sendOtp.error as Error).message}
                </ThemedText>
              ) : null}
            </>
          )}
        </View>
      ) : null}

      <StatusRow
        title="Identity (KYC)"
        value={
          customer.verificationStatus === 'VERIFIED'
            ? 'Verified'
            : customer.verificationStatus === 'REJECTED'
              ? 'Rejected — please resubmit'
              : 'Pending review'
        }
        ok={customer.verificationStatus === 'VERIFIED'}
        pending={customer.verificationStatus === 'PENDING'}
      />

      {customer.verificationStatus !== 'VERIFIED' ? (
        <Button
          label={
            customer.verificationStatus === 'REJECTED'
              ? 'Resubmit your documents'
              : 'Complete identity verification'
          }
          onPress={() => router.push('/(auth)/kyc')}
        />
      ) : null}

      <StatusRow
        title="Driving licence"
        value={
          licenceExpired
            ? `Expired ${shortDate(customer.licenseExpiry)}`
            : `Valid until ${shortDate(customer.licenseExpiry)}`
        }
        ok={!licenceExpired}
      />

      {licenceExpired ? (
        <ThemedText type="small" themeColor="textSecondary">
          An expired licence blocks new bookings. Contact CIT support to update it — the app cannot
          change licence details.
        </ThemedText>
      ) : null}

      <View style={styles.footer}>
        <Button label="Sign out" variant="secondary" loading={signingOut} onPress={signOut} />
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { padding: 24, gap: 12, paddingBottom: 140 },
  header: { gap: 4, marginBottom: 8 },
  row: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    gap: 4,
  },
  actionCard: { borderWidth: 1, borderRadius: 8, padding: 12, gap: 10 },
  footer: { marginTop: 24 },
});
