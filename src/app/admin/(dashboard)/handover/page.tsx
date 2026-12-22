'use client';

import { useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { VehicleInspectionCameraCapture } from '@/components/booking/VehicleInspectionCameraCapture';
import { FuelGaugeReader } from '@/components/booking/FuelGaugeReader';
import {
  type HandoverBooking,
  useHandoverList,
  usePickupInspection,
  useReturnInspection,
  useUploadInspectionPhoto,
} from '@/hooks/useInspections';
import {
  FUEL_LEVEL_TIERS,
  FUEL_TIER_LABELS,
  litresForTier,
  parseFuelTier,
  type FuelLevelTier,
} from '@/lib/booking/fuel';

/** The tank capacity of the vehicle being handed over, if the fleet record
 * has one. Without it a tier reading cannot be turned into litres, so the
 * checklist says so rather than silently recording an unusable number. */
const tankCapacity = (booking: HandoverBooking): number | null =>
  booking.vehicle.fuelTankCapacityLitres ?? null;

/** A short note under the fuel fields explaining what will be measured,
 * so staff know why the litres matter and not just the tier. */
const FuelMeasurementHint = ({
  booking,
  pickupTier,
  pickupLitres,
}: {
  booking: HandoverBooking;
  pickupTier?: string | null;
  pickupLitres?: number | null;
}) => {
  const capacity = tankCapacity(booking);
  const baseline = pickupLitres ?? litresForTier(pickupTier ?? null, capacity);

  if (!capacity) {
    return (
      <p className="text-xs text-muted-foreground">
        This vehicle has no tank capacity on file, so fuel can only be recorded as a level — litres
        consumed and shortfall cannot be measured. Add the tank capacity in Fleet to enable
        measurement.
      </p>
    );
  }

  return (
    <p className="text-xs text-muted-foreground">
      {baseline != null ? (
        <>
          Handed over at{' '}
          <span className="font-medium text-foreground">
            {baseline.toFixed(1)} L
            {pickupTier ? ` (${FUEL_TIER_LABELS[parseFuelTier(pickupTier) ?? 'FULL']})` : ''}
          </span>
          . The return is measured against that figure — tank capacity {capacity.toFixed(0)} L.
        </>
      ) : (
        <>
          Tank capacity {capacity.toFixed(0)} L. The return is measured against the level the
          vehicle is handed over at.
        </>
      )}
    </p>
  );
};

const PickupDialog = ({ booking }: { booking: HandoverBooking }) => {
  const [open, setOpen] = useState(false);
  const [mileage, setMileage] = useState(String(booking.vehicle.mileage));
  const [fuelLevel, setFuelLevel] = useState<FuelLevelTier>('FULL');
  const [fuelLitres, setFuelLitres] = useState('');
  const [refuelledLitres, setRefuelledLitres] = useState('');
  const [refuelledCostGhs, setRefuelledCostGhs] = useState('');
  const [notes, setNotes] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);

  const pickup = usePickupInspection();
  const uploadPhoto = useUploadInspectionPhoto();
  const capacity = tankCapacity(booking);

  const handleSubmit = async () => {
    try {
      await pickup.mutateAsync({
        bookingId: booking.id,
        mileage: Number(mileage),
        fuelLevel,
        fuelLitres: fuelLitres === '' ? null : Number(fuelLitres),
        refuelledLitres: refuelledLitres === '' ? null : Number(refuelledLitres),
        refuelledCostGhs: refuelledCostGhs === '' ? null : Number(refuelledCostGhs),
        notes,
        photos,
      });
      toast.success(`${booking.vehicle.plateNumber} handed over to ${booking.customer.fullName}`);
      setOpen(false);
      setNotes('');
      setPhotos([]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to record pickup');
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">Pickup checklist</Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[calc(32rem*1.15)]">
        <DialogHeader>
          <DialogTitle>Pickup Inspection</DialogTitle>
          <DialogDescription>
            {booking.vehicle.make} {booking.vehicle.model} ({booking.vehicle.plateNumber}) —{' '}
            {booking.customer.fullName}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 items-end">
            <div className="space-y-2">
              <Label htmlFor="pickup-mileage">Odometer reading (km)</Label>
              <Input
                id="pickup-mileage"
                type="number"
                value={mileage}
                onChange={(event) => setMileage(event.target.value)}
                className="h-10"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="pickup-fuel">Fuel level (Dropdown)</Label>
              <Select
                value={fuelLevel}
                onValueChange={(value) => setFuelLevel(value as FuelLevelTier)}
              >
                <SelectTrigger id="pickup-fuel" className="w-full h-10">
                  <SelectValue placeholder="Select the fuel level" />
                </SelectTrigger>
                <SelectContent>
                  {FUEL_LEVEL_TIERS.map((tier) => (
                    <SelectItem key={tier} value={tier}>
                      {FUEL_TIER_LABELS[tier]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Visual Fuel Gauge Reader */}
          <FuelGaugeReader
            value={fuelLevel}
            onChange={(tier) => setFuelLevel(tier)}
            tankCapacity={capacity}
            currentLitres={fuelLitres}
            onLitresChange={setFuelLitres}
          />

          <div className="space-y-2">
            <Label htmlFor="pickup-fuel-litres">Fuel in tank (litres)</Label>
            <Input
              id="pickup-fuel-litres"
              type="number"
              min={0}
              step="0.1"
              value={fuelLitres}
              onChange={(event) => setFuelLitres(event.target.value)}
              placeholder="Optional — measured at the pump"
              className="h-10"
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="pickup-refuelled">Fuel added before handover (litres)</Label>
              <Input
                id="pickup-refuelled"
                type="number"
                min={0}
                step="0.1"
                value={refuelledLitres}
                onChange={(event) => setRefuelledLitres(event.target.value)}
                placeholder="0"
                className="h-10"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="pickup-refuelled-cost">Cost of that fuel (GHS)</Label>
              <Input
                id="pickup-refuelled-cost"
                type="number"
                min={0}
                step="0.01"
                value={refuelledCostGhs}
                onChange={(event) => setRefuelledCostGhs(event.target.value)}
                placeholder="0.00"
                className="h-10"
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="pickup-notes">Condition notes</Label>
            <Textarea
              id="pickup-notes"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Scratches, dents, interior condition..."
              rows={3}
            />
          </div>
          <VehicleInspectionCameraCapture
            label="Pickup photos"
            onPhotosCaptured={setPhotos}
            uploadPhoto={async (file) => {
              const { fullUrl } = await uploadPhoto.mutateAsync({
                bookingId: booking.id,
                file,
              });
              return fullUrl;
            }}
          />
        </div>
        <div className="flex justify-end gap-3">
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={pickup.isPending}>
            {pickup.isPending ? 'Recording…' : 'Confirm pickup'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

const ReturnDialog = ({ booking }: { booking: HandoverBooking }) => {
  const [open, setOpen] = useState(false);
  const [mileage, setMileage] = useState(String(booking.vehicle.mileage));
  const [fuelLevel, setFuelLevel] = useState<FuelLevelTier>('FULL');
  const [fuelLitres, setFuelLitres] = useState('');
  const [refuelledLitres, setRefuelledLitres] = useState('');
  const [refuelledCostGhs, setRefuelledCostGhs] = useState('');
  const [notes, setNotes] = useState('');
  const [needsCleaning, setNeedsCleaning] = useState(false);
  const [fuelShortfallLitres, setFuelShortfallLitres] = useState('0');
  const [photos, setPhotos] = useState<string[]>([]);

  const returnInspection = useReturnInspection();
  const uploadPhoto = useUploadInspectionPhoto();

  // The pickup report is the fuel baseline. Its presence decides whether
  // the shortfall below is MEASURED by the server or typed in by staff.
  const pickupReport = booking.inspectionReports?.[0];
  const capacity = tankCapacity(booking);
  const pickupTier = pickupReport?.fuelLevel ?? null;
  const pickupBaseline = pickupReport?.fuelLitres ?? litresForTier(pickupTier, capacity);
  const measurable = pickupBaseline != null && capacity != null;

  const handleSubmit = async () => {
    try {
      const outcome = await returnInspection.mutateAsync({
        bookingId: booking.id,
        mileage: Number(mileage),
        fuelLevel,
        fuelLitres: fuelLitres === '' ? null : Number(fuelLitres),
        refuelledLitres: refuelledLitres === '' ? null : Number(refuelledLitres),
        refuelledCostGhs: refuelledCostGhs === '' ? null : Number(refuelledCostGhs),
        notes,
        photos,
        needsCleaning,
        fuelShortfallLitres: Number(fuelShortfallLitres),
      });
      const { extraFees, depositSettlement } = outcome;
      const fuelNote = outcome.fuel?.measured
        ? ` · ${outcome.fuel.consumedLitres?.toFixed(1)} L used`
        : '';
      if (extraFees.totalGhs > 0) {
        toast.success(
          `Return recorded — GHS ${extraFees.totalGhs.toFixed(2)} in extra charges${fuelNote}, ` +
            `${depositSettlement.refundGhs > 0 ? `GHS ${depositSettlement.refundGhs.toFixed(2)} refunded` : `GHS ${depositSettlement.stillOwedGhs.toFixed(2)} owed (${outcome.billingRoute})`}`,
        );
      } else {
        toast.success(
          `Return recorded${fuelNote} — deposit refund of GHS ${depositSettlement.refundGhs.toFixed(2)} (${outcome.billingRoute})`,
        );
      }
      setOpen(false);
      setNotes('');
      setPhotos([]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to record return');
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">Return checklist</Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[calc(32rem*1.15)]">
        <DialogHeader>
          <DialogTitle>Return Inspection</DialogTitle>
          <DialogDescription>
            {booking.vehicle.make} {booking.vehicle.model} ({booking.vehicle.plateNumber}) —{' '}
            {booking.customer.fullName}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 items-end">
            <div className="space-y-2">
              <Label htmlFor="return-mileage">Odometer reading (km)</Label>
              <Input
                id="return-mileage"
                type="number"
                value={mileage}
                onChange={(event) => setMileage(event.target.value)}
                className="h-10"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="return-fuel">Fuel level (Dropdown)</Label>
              <Select
                value={fuelLevel}
                onValueChange={(value) => setFuelLevel(value as FuelLevelTier)}
              >
                <SelectTrigger id="return-fuel" className="w-full h-10">
                  <SelectValue placeholder="Select the fuel level" />
                </SelectTrigger>
                <SelectContent>
                  {FUEL_LEVEL_TIERS.map((tier) => (
                    <SelectItem key={tier} value={tier}>
                      {FUEL_TIER_LABELS[tier]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Visual Fuel Gauge Reader */}
          <FuelGaugeReader
            value={fuelLevel}
            onChange={(tier) => setFuelLevel(tier)}
            tankCapacity={capacity}
            currentLitres={fuelLitres}
            onLitresChange={setFuelLitres}
          />

          <div className="space-y-2">
            <Label htmlFor="return-fuel-litres">Fuel in tank (litres)</Label>
            <Input
              id="return-fuel-litres"
              type="number"
              min={0}
              step="0.1"
              value={fuelLitres}
              onChange={(event) => setFuelLitres(event.target.value)}
              placeholder="Optional — measured at the pump"
              className="h-10"
            />
          </div>
          <FuelMeasurementHint
            booking={booking}
            pickupTier={pickupTier}
            pickupLitres={pickupReport?.fuelLitres ?? null}
          />
          <div className="space-y-2">
            <Label htmlFor="return-fuel-shortfall">Fuel shortfall (litres)</Label>
            <Input
              id="return-fuel-shortfall"
              type="number"
              min={0}
              step="0.1"
              value={fuelShortfallLitres}
              onChange={(event) => setFuelShortfallLitres(event.target.value)}
              className="h-10"
            />
            <p className="text-xs text-muted-foreground">
              {measurable
                ? 'Measured automatically from the pickup and return levels — this box is ignored.'
                : 'Enter the litres the customer failed to return. It cannot be measured for this vehicle.'}
            </p>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="return-refuelled">Fuel added at return (litres)</Label>
              <Input
                id="return-refuelled"
                type="number"
                min={0}
                step="0.1"
                value={refuelledLitres}
                onChange={(event) => setRefuelledLitres(event.target.value)}
                placeholder="0"
                className="h-10"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="return-refuelled-cost">Cost of that fuel (GHS)</Label>
              <Input
                id="return-refuelled-cost"
                type="number"
                min={0}
                step="0.01"
                value={refuelledCostGhs}
                onChange={(event) => setRefuelledCostGhs(event.target.value)}
                placeholder="0.00"
                className="h-10"
              />
            </div>
          </div>
          <div className="flex items-center gap-2 pt-1">
            <Checkbox
              id="return-cleaning"
              checked={needsCleaning}
              onCheckedChange={(checked) => setNeedsCleaning(checked === true)}
            />
            <Label htmlFor="return-cleaning">Vehicle needs cleaning</Label>
          </div>
          <div className="space-y-2">
            <Label htmlFor="return-notes">Condition notes</Label>
            <Textarea
              id="return-notes"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Scratches, dents, interior condition..."
              rows={3}
            />
          </div>
          <VehicleInspectionCameraCapture
            label="Return photos"
            onPhotosCaptured={setPhotos}
            uploadPhoto={async (file) => {
              const { fullUrl } = await uploadPhoto.mutateAsync({
                bookingId: booking.id,
                file,
              });
              return fullUrl;
            }}
          />
        </div>
        <div className="flex justify-end gap-3">
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={returnInspection.isPending}>
            {returnInspection.isPending ? 'Recording…' : 'Confirm return'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default function HandoverPage() {
  const { data: handoverData, isLoading } = useHandoverList();
  const bookings = handoverData
    ? [...(handoverData.readyForPickup ?? []), ...(handoverData.readyForReturn ?? [])]
    : [];

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="font-display text-xl font-semibold">Vehicle Handover</h1>
        <p className="text-sm text-muted-foreground">
          Record pickup and return vehicle inspection checklists, odometer readings, and fuel
          levels.
        </p>
      </div>

      <div className="rounded-2xl border border-border bg-card shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                <th className="px-6 py-4">Vehicle</th>
                <th className="px-6 py-4">Customer</th>
                <th className="px-6 py-4">Dates</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-sm">
              {isLoading && (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-muted-foreground">
                    Loading handover queue...
                  </td>
                </tr>
              )}
              {!isLoading && bookings.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-muted-foreground">
                    No active handovers scheduled right now.
                  </td>
                </tr>
              )}
              {!isLoading &&
                bookings.map((booking) => (
                  <tr key={booking.id} className="hover:bg-muted/30 transition-colors">
                    <td className="px-6 py-4 font-medium text-foreground">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">
                          {booking.vehicle.make} {booking.vehicle.model}
                        </span>
                        <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-md font-mono">
                          {booking.vehicle.plateNumber}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4 font-medium text-foreground">
                      {booking.customer.fullName}
                      <span className="block text-xs text-muted-foreground">
                        {booking.customer.phone}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-muted-foreground text-xs">
                      {new Date(booking.startDate).toLocaleDateString()} →{' '}
                      {new Date(booking.endDate).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ${
                          booking.status === 'ACTIVE'
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                            : booking.status === 'CONFIRMED'
                              ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400'
                              : 'bg-muted text-muted-foreground'
                        }`}
                      >
                        {booking.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {booking.status === 'CONFIRMED' && <PickupDialog booking={booking} />}
                        {booking.status === 'ACTIVE' && <ReturnDialog booking={booking} />}
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
