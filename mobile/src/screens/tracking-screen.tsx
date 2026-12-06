import { useEffect, useRef } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';

import { ThemedText } from '@/components/themed-text';
import { CenteredScreen, LoadingState } from '@/components/ui/screen-state';
import { useTheme } from '@/hooks/use-theme';
import { useTracking } from '@/hooks/use-api';
import { ApiError } from '@/lib/api/client';
import { timeAgo } from '@/lib/format';

/**
 * Live vehicle tracking — PRD §6.8.
 *
 * Two behaviours the route's own contract forces, and neither is an error:
 *
 *  - **409 is the normal case.** Tracking is only served while a rental is
 *    `ACTIVE`, so every booking that hasn't started or has finished answers
 *    409. That has to read as an explanation of when tracking works, not as
 *    a failure — and `retry: false` on the query exists so it doesn't
 *    retry-storm against a state that won't change on its own.
 *  - **`degraded` must be visible.** It means the primary GPS vendor is down
 *    and this fix came from the fallback, which can be older or coarser. A
 *    confident pin during a vendor outage is worse than a warned one, so the
 *    banner sits above the map rather than in a detail line under it.
 *
 * The camera is moved by telling the map to animate, NOT by holding the
 * region in React state and re-rendering. Two reasons, and they point the
 * same way: `reactCompiler` is enabled for this app (app.json), and driving
 * a controlled `region` prop from a 15-second poll fights the customer every
 * time they pan; while a `setState` inside the poll's effect is precisely
 * the cascading-render pattern React's own guidance (and this project's
 * lint rules) rejects. Recentering a map is "update an external system with
 * the latest state from React", which is what an effect is actually for.
 */

const DELTA = 0.01; // ≈1km across, a sensible default zoom for one vehicle

export const TrackingScreen = () => {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const tracking = useTracking(id, Boolean(id));

  const mapRef = useRef<MapView | null>(null);
  const location = tracking.data?.location;
  const lat = location?.lat;
  const lng = location?.lng;

  // Recentre when a new fix arrives. Keyed on the coordinates themselves, so
  // a poll returning an unchanged position doesn't yank the map back while
  // the customer is looking around.
  useEffect(() => {
    if (lat === undefined || lng === undefined) return;
    mapRef.current?.animateToRegion(
      { latitude: lat, longitude: lng, latitudeDelta: DELTA, longitudeDelta: DELTA },
      500,
    );
  }, [lat, lng]);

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
        {status === 409 ? (
          <ThemedText themeColor="textSecondary" style={styles.centeredText} type="small">
            The map appears once your rental starts and staff hand the vehicle over.
          </ThemedText>
        ) : null}
      </CenteredScreen>
    );
  }

  if (!tracking.data || !location) {
    return <LoadingState label="Waiting for a position…" />;
  }

  const { vehicle } = tracking.data;

  return (
    <View style={styles.root}>
      {location.degraded ? (
        <View style={[styles.banner, { backgroundColor: theme.destructive }]}>
          <ThemedText style={styles.bannerText}>
            Reduced accuracy — our main tracking provider is unavailable, so this position may be
            older or less precise than usual.
          </ThemedText>
        </View>
      ) : null}

      <MapView
        ref={mapRef}
        style={styles.map}
        // Uncontrolled after mount — subsequent fixes animate the camera via
        // the effect above rather than re-rendering a controlled `region`.
        initialRegion={{
          latitude: location.lat,
          longitude: location.lng,
          latitudeDelta: DELTA,
          longitudeDelta: DELTA,
        }}
      >
        <Marker
          coordinate={{ latitude: location.lat, longitude: location.lng }}
          title={`${vehicle.make} ${vehicle.model}`}
          description={vehicle.plateNumber}
        />
      </MapView>

      <View
        style={[styles.footer, { borderTopColor: theme.border, backgroundColor: theme.background }]}
      >
        <ThemedText type="smallBold">
          {vehicle.make} {vehicle.model} · {vehicle.plateNumber}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Updated {timeAgo(location.timestamp)}
          {location.speedKph !== null ? ` · ${Math.round(location.speedKph)} km/h` : ''}
          {` · via ${location.provider}`}
        </ThemedText>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  map: { flex: 1 },
  banner: { paddingHorizontal: 16, paddingVertical: 10 },
  bannerText: { color: '#FFFFFF', fontSize: 13 },
  footer: { borderTopWidth: 1, padding: 16, gap: 2 },
  centeredText: { textAlign: 'center' },
});
