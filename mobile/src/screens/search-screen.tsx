import { useMemo, useState } from 'react';
import { useRouter } from 'expo-router';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { DateField } from '@/components/ui/date-field';
import { EmptyState, ErrorState } from '@/components/ui/screen-state';
import { SelectField } from '@/components/ui/select-field';
import { useTheme } from '@/hooks/use-theme';
import {
  useAvailability,
  useBranches,
  useVehicleTypes,
  type AvailabilityParams,
} from '@/hooks/use-api';
import { ghs, isoDate } from '@/lib/format';

/**
 * Vehicle search — PRD §6.5.
 *
 * Dates go to the server as date-only `YYYY-MM-DD` strings built from the
 * DEVICE's calendar day (`isoDate`), never `toISOString()`. The route coerces
 * with `z.coerce.date()`, so a full timestamp does parse — but it converts
 * through UTC first, which silently moves a customer in Accra searching late
 * in the evening onto the following day.
 */

const addDays = (days: number): Date => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(12, 0, 0, 0); // midday, so DST/timezone nudges can't flip the day
  return date;
};

export const SearchScreen = () => {
  const theme = useTheme();
  const router = useRouter();

  const branches = useBranches();
  const vehicleTypes = useVehicleTypes();

  const [branchId, setBranchId] = useState<string | null>(null);
  const [dropoffBranchId, setDropoffBranchId] = useState<string | null>(null);
  const [vehicleTypeId, setVehicleTypeId] = useState<string | null>(null);
  const [startDate, setStartDate] = useState(() => addDays(1));
  const [endDate, setEndDate] = useState(() => addDays(3));
  const [search, setSearch] = useState<AvailabilityParams | null>(null);

  const availability = useAvailability(search);

  const datesValid = endDate.getTime() > startDate.getTime();
  const canSearch = Boolean(branchId) && datesValid;

  const branchOptions = useMemo(
    () => (branches.data ?? []).map((b) => ({ value: b.id, label: b.name, hint: b.city })),
    [branches.data],
  );

  const typeOptions = useMemo(
    () =>
      (vehicleTypes.data ?? []).map((t) => ({
        value: t.id,
        label: t.name,
        hint: `${ghs(t.baseDailyRateGhs)}/day`,
      })),
    [vehicleTypes.data],
  );

  const runSearch = () => {
    if (!branchId) return;
    setSearch({
      branchId,
      startDate: isoDate(startDate),
      endDate: isoDate(endDate),
      ...(dropoffBranchId && dropoffBranchId !== branchId ? { dropoffBranchId } : {}),
      ...(vehicleTypeId ? { vehicleTypeId } : {}),
    });
  };

  const results = availability.data?.results ?? [];

  return (
    <FlatList
      contentContainerStyle={styles.container}
      data={results}
      keyExtractor={(item) => item.vehicle.id}
      ListHeaderComponent={
        <View style={styles.form}>
          <ThemedText type="title">Find a vehicle</ThemedText>

          <SelectField
            label="Pick-up branch"
            value={branchId}
            options={branchOptions}
            onChange={setBranchId}
            emptyHint={branches.isLoading ? 'Loading branches…' : 'No branches are open right now.'}
            maxHeight={180}
          />

          <SelectField
            label="Drop-off branch (leave unset to return to the same branch)"
            value={dropoffBranchId}
            options={branchOptions}
            onChange={(value) => setDropoffBranchId(value === dropoffBranchId ? null : value)}
            emptyHint="—"
            maxHeight={180}
          />

          <SelectField
            label="Vehicle type (optional)"
            value={vehicleTypeId}
            options={typeOptions}
            onChange={(value) => setVehicleTypeId(value === vehicleTypeId ? null : value)}
            emptyHint={vehicleTypes.isLoading ? 'Loading types…' : '—'}
          />

          <DateField
            label="Pick-up date"
            value={startDate}
            onChange={setStartDate}
            minimumDate={new Date()}
          />
          <DateField
            label="Return date"
            value={endDate}
            onChange={setEndDate}
            minimumDate={startDate}
            error={datesValid ? undefined : 'Return date must be after the pick-up date'}
          />

          <Button
            label="Search"
            disabled={!canSearch}
            loading={availability.isFetching}
            onPress={runSearch}
          />

          {availability.isError ? (
            <ErrorState
              message={(availability.error as Error).message}
              onRetry={() => availability.refetch()}
            />
          ) : null}

          {availability.isSuccess ? (
            <ThemedText type="small" themeColor="textSecondary">
              {availability.data.totalAvailable} of {availability.data.totalInFleet} vehicles
              available for these dates
            </ThemedText>
          ) : null}
        </View>
      }
      renderItem={({ item }) => (
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            router.push({
              pathname: '/(app)/search/[vehicleId]',
              params: { vehicleId: item.vehicle.id, ...search },
            })
          }
          style={({ pressed }) => [
            styles.card,
            { borderColor: theme.border, opacity: pressed ? 0.85 : 1 },
          ]}
        >
          <ThemedText type="smallBold">
            {item.vehicle.make} {item.vehicle.model} · {item.vehicle.year}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {item.vehicle.vehicleType.name} · {item.vehicle.branch.name}
            {item.vehicle.transmission ? ` · ${item.vehicle.transmission.toLowerCase()}` : ''}
            {item.vehicle.seatingCapacity ? ` · ${item.vehicle.seatingCapacity} seats` : ''}
          </ThemedText>
          <ThemedText>
            {ghs(item.quote.totalGhs)}{' '}
            <ThemedText type="small" themeColor="textSecondary">
              for {item.quote.days} {item.quote.days === 1 ? 'day' : 'days'}
            </ThemedText>
          </ThemedText>
        </Pressable>
      )}
      ListEmptyComponent={
        availability.isSuccess
          ? () => (
              <EmptyState
                title="No vehicles available"
                hint="Try different dates, another branch, or remove the vehicle-type filter."
              />
            )
          : undefined
      }
    />
  );
};

const styles = StyleSheet.create({
  container: { padding: 24, gap: 12, paddingBottom: 140 },
  form: { gap: 12, marginBottom: 8 },
  card: { borderWidth: 1, borderRadius: 8, padding: 12, gap: 4, marginBottom: 8 },
});
