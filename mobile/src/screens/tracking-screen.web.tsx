import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { CenteredScreen, LoadingState } from '@/components/ui/screen-state';
import { useTheme } from '@/hooks/use-theme';
import { useTracking } from '@/hooks/use-api';
import { ApiError } from '@/lib/api/client';
import { timeAgo } from '@/lib/format';

/**
 * Web platform fallback for the tracking screen.
 *
 * `react-native-maps` has no web implementation — importing it from the web
 * bundle breaks the build outright. The project verifies all three Metro
 * targets (web / iOS / Android) on every mobile change, so this file exists
 * to keep the web bundle compiling, exactly as `kyc-screen.web.tsx` does for
 * the native-only Smile ID SDK.
 *
 * It still renders the real telemetry rather than a bare "not supported"
 * card: everything except the map itself works fine here, and the position,
 * age and degraded-provider warning are the parts that actually matter.
 */
export const TrackingScreen = () => {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const tracking = useTracking(id, Boolean(id));

  if (tracking.isLoading) return <LoadingState label="Locating your vehicle…" />;

  if (tracking.isError) {
    const error = tracking.error as Error;
    const status = error instanceof ApiError ? error.status : 0;
    return (
      <CenteredScreen>
        <ThemedText type="subtitle">
          {status === 409 ? 'Tracking is not active yet' : 'Location unavailable'}
        </ThemedText>
        <ThemedText themeColor="textSecondary" style={styles.centeredText}>
          {error.message}
        </ThemedText>
      </CenteredScreen>
    );
  }

  if (!tracking.data) return <LoadingState label="Waiting for a position…" />;

  const { vehicle, location } = tracking.data;

  return (
    <View style={styles.container}>
      {location.degraded ? (
        <View style={[styles.banner, { backgroundColor: theme.destructive }]}>
          <ThemedText style={styles.bannerText}>
            Reduced accuracy — our main tracking provider is unavailable.
          </ThemedText>
        </View>
      ) : null}

      <ThemedText type="title">
        {vehicle.make} {vehicle.model}
      </ThemedText>
      <ThemedText themeColor="textSecondary">{vehicle.plateNumber}</ThemedText>

      <View style={[styles.card, { borderColor: theme.border }]}>
        <ThemedText type="smallBold">Last known position</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {location.lat.toFixed(5)}, {location.lng.toFixed(5)}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Updated {timeAgo(location.timestamp)}
          {location.speedKph !== null ? ` · ${Math.round(location.speedKph)} km/h` : ''}
          {` · via ${location.provider}`}
        </ThemedText>
      </View>

      <ThemedText type="small" themeColor="textSecondary">
        The live map is available in the CIT Car Rentals mobile app.
      </ThemedText>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24, gap: 12 },
  banner: { borderRadius: 8, paddingHorizontal: 16, paddingVertical: 10 },
  bannerText: { color: '#FFFFFF', fontSize: 13 },
  card: { borderWidth: 1, borderRadius: 8, padding: 12, gap: 4 },
  centeredText: { textAlign: 'center' },
});
