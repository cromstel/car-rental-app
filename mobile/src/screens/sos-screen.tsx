import { useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import * as Location from 'expo-location';

import { GHANA_EMERGENCY_NUMBER } from '@shared/gps/safety';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { useTheme } from '@/hooks/use-theme';
import { useRaiseSos } from '@/hooks/use-api';

/**
 * The SOS screen — PRD §6.9, IMPLEMENT.md §5.
 *
 * **112 is displayed before the button is ever pressed, not after.** The
 * requirement is that the in-app alert SUPPLEMENTS calling Ghana's
 * emergency number and never implies it replaces it, and a number that only
 * appears on the confirmation screen fails that: someone in trouble reads
 * the big red button, presses it, and waits. So the call link is the primary
 * action and first in the layout — which is also the order a screen reader
 * announces it — and the alert is secondary. This mirrors the web
 * SosPanel.tsx deliberately; the two must not drift.
 *
 * `GHANA_EMERGENCY_NUMBER` is imported from the web app's own
 * src/lib/gps/safety.ts rather than retyped here, so there is exactly one
 * definition of that number in the codebase.
 *
 * Two smaller decisions in the same spirit:
 *  - Location is requested with a hard 4s ceiling and the alert is sent
 *    either way. Blocking a panic button on a GPS fix that may never
 *    arrive — or behind an OS permission dialog the customer hasn't read —
 *    would be indefensible. expo-location has NO timeout option of its own
 *    (confirmed against the SDK 57 reference), so the ceiling is imposed here.
 *  - A failed request still shows the 112 instruction rather than a bare
 *    error, because the useful thing to tell someone whose alert did not
 *    send is not "something went wrong".
 */

const GEO_TIMEOUT_MS = 4000;

const withTimeout = <T,>(promise: Promise<T>, ms: number): Promise<T | null> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), ms);
  });
  return Promise.race([promise, timeout]).finally(() => {
    if (timer) clearTimeout(timer);
  });
};

const resolveFix = async (): Promise<Location.LocationObject | null> => {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (permission.status !== 'granted') return null;
  // A cached fix is instant and almost always close enough to send help to;
  // waiting on a fresh one costs seconds that matter here.
  const last = await Location.getLastKnownPositionAsync();
  if (last) return last;
  return Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
};

const currentPosition = async (): Promise<{ lat: number; lng: number } | null> => {
  try {
    const position = await withTimeout(resolveFix(), GEO_TIMEOUT_MS);
    if (!position) return null;
    return { lat: position.coords.latitude, lng: position.coords.longitude };
  } catch {
    // Denied, unavailable, timed out — all the same to us: send the alert
    // without a location rather than not sending it.
    return null;
  }
};

export const SosScreen = () => {
  const theme = useTheme();
  const { bookingId } = useLocalSearchParams<{ bookingId?: string }>();
  const raise = useRaiseSos();
  const [locating, setLocating] = useState(false);

  const call = () => {
    void Linking.openURL(`tel:${GHANA_EMERGENCY_NUMBER}`);
  };

  const sendAlert = async () => {
    setLocating(true);
    const position = await currentPosition();
    setLocating(false);
    raise.mutate({ ...(bookingId ? { bookingId } : {}), ...(position ?? {}) });
  };

  const result = raise.data;
  const sending = locating || raise.isPending;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View>
        <ThemedText type="title">Emergency help</ThemedText>
        <ThemedText themeColor="textSecondary">
          If you are in danger, call the emergency services first. Alerting CIT does not bring
          police, fire or an ambulance.
        </ThemedText>
      </View>

      {/* Primary action, first in the layout so a screen reader reaches it first. */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Call Ghana emergency services on ${GHANA_EMERGENCY_NUMBER}`}
        onPress={call}
        style={({ pressed }) => [
          styles.callButton,
          { backgroundColor: theme.destructive, opacity: pressed ? 0.9 : 1 },
        ]}
      >
        <ThemedText style={styles.callCaption}>Ghana emergency services</ThemedText>
        <ThemedText style={styles.callNumber}>{GHANA_EMERGENCY_NUMBER}</ThemedText>
        <ThemedText style={styles.callCaption}>Tap to call</ThemedText>
      </Pressable>

      <View style={[styles.section, { borderTopColor: theme.border }]}>
        <ThemedText>
          <ThemedText type="smallBold">Then let CIT know. </ThemedText>
          We will alert the branch and an administrator
          {result?.emergencyContactAlerted ? ' and your emergency contact' : ''}, with your location
          if we can get it.
        </ThemedText>

        {!result ? (
          <Button
            label={
              locating ? 'Finding your location…' : sending ? 'Sending alert…' : 'Send alert to CIT'
            }
            variant="destructive"
            loading={sending}
            onPress={sendAlert}
          />
        ) : null}

        {result ? (
          <View style={[styles.card, { borderColor: theme.border }]}>
            <ThemedText type="smallBold">{result.headline}</ThemedText>
            <ThemedText themeColor="textSecondary" type="small">
              Reference {result.incidentId.slice(-8).toUpperCase()}.{' '}
              {result.locationCaptured
                ? 'Staff can see where you are.'
                : 'We could not get your location — tell the operator where you are.'}
            </ThemedText>
            {result.merged ? (
              <ThemedText themeColor="textSecondary" type="small">
                This was added to the alert you already have open, so staff see one incident rather
                than several.
              </ThemedText>
            ) : null}
            <ThemedText themeColor="textSecondary" type="small">
              Still in danger? Call {GHANA_EMERGENCY_NUMBER}.
            </ThemedText>
          </View>
        ) : null}

        {raise.isError ? (
          // Not a bare error: the useful thing to tell someone whose alert
          // did not send is the number, not "something went wrong".
          <View style={[styles.card, { borderColor: theme.destructive }]}>
            <ThemedText type="smallBold">Your alert could not be sent.</ThemedText>
            <ThemedText type="small">
              Call {GHANA_EMERGENCY_NUMBER} for emergency services, and phone your pickup branch to
              reach CIT.
            </ThemedText>
            <Button label="Try the alert again" variant="secondary" onPress={sendAlert} />
          </View>
        ) : null}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { padding: 24, gap: 16 },
  callButton: {
    borderRadius: 12,
    paddingVertical: 20,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  // White on the destructive fill in both colour schemes — same reasoning as
  // `primaryForeground` in constants/theme.ts.
  callCaption: { color: '#FFFFFF', opacity: 0.9, fontSize: 13 },
  callNumber: { color: '#FFFFFF', fontSize: 44, fontWeight: '700', lineHeight: 52 },
  section: { borderTopWidth: 1, paddingTop: 16, gap: 12 },
  card: { borderWidth: 1, borderRadius: 8, padding: 12, gap: 6 },
});
