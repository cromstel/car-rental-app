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
import { Textarea } from '@/components/ui/textarea';
import { VehicleInspectionCameraCapture } from '@/components/booking/VehicleInspectionCameraCapture';
import {
  type HandoverBooking,
  useHandoverList,
  usePickupInspection,
  useReturnInspection,
  useUploadInspectionPhoto,
} from '@/hooks/useInspections';

const PickupDialog = ({ booking }: { booking: HandoverBooking }) => {
  const [open, setOpen] = useState(false);
  const [mileage, setMileage] = useState(String(booking.vehicle.mileage));
  const [fuelLevel, setFuelLevel] = useState('FULL');
  const [notes, setNotes] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);

  const pickup = usePickupInspection();
  const uploadPhoto = useUploadInspectionPhoto();

  const handleSubmit = async () => {
    try {
      await pickup.mutateAsync({
        bookingId: booking.id,
        mileage: Number(mileage),
        fuelLevel,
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
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Pickup Inspection</DialogTitle>
          <DialogDescription>
            {booking.vehicle.make} {booking.vehicle.model} ({booking.vehicle.plateNumber}) —{' '}
            {booking.customer.fullName}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label htmlFor="pickup-mileage">Odometer reading (km)</Label>
            <Input
              id="pickup-mileage"
              type="number"
              value={mileage}
              onChange={(event) => setMileage(event.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="pickup-fuel">Fuel level</Label>
            <Input
              id="pickup-fuel"
              value={fuelLevel}
              onChange={(event) => setFuelLevel(event.target.value)}
              placeholder="FULL, 3/4, 1/2, 1/4, EMPTY"
            />
          </div>
          <div>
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
  const [fuelLevel, setFuelLevel] = useState('FULL');
  const [notes, setNotes] = useState('');
  const [needsCleaning, setNeedsCleaning] = useState(false);
  const [fuelShortfallLitres, setFuelShortfallLitres] = useState('0');
  const [photos, setPhotos] = useState<string[]>([]);

  const returnInspection = useReturnInspection();
  const uploadPhoto = useUploadInspectionPhoto();

  const handleSubmit = async () => {
    try {
      const outcome = await returnInspection.mutateAsync({
        bookingId: booking.id,
        mileage: Number(mileage),
        fuelLevel,
        notes,
        photos,
        needsCleaning,
        fuelShortfallLitres: Number(fuelShortfallLitres),
      });
      const { extraFees, depositSettlement } = outcome;
      if (extraFees.totalGhs > 0) {
        toast.success(
          `Return recorded — GHS ${extraFees.totalGhs.toFixed(2)} in extra charges, ` +
            `${depositSettlement.refundGhs > 0 ? `GHS ${depositSettlement.refundGhs.toFixed(2)} refunded` : `GHS ${depositSettlement.stillOwedGhs.toFixed(2)} owed (${outcome.billingRoute})`}`,
        );
      } else {
        toast.success(
          `Return recorded — deposit refund of GHS ${depositSettlement.refundGhs.toFixed(2)} (${outcome.billingRoute})`,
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
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Return Inspection</DialogTitle>
          <DialogDescription>
            {booking.vehicle.make} {booking.vehicle.model} ({booking.vehicle.plateNumber}) —{' '}
            {booking.customer.fullName}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label htmlFor="return-mileage">Odometer reading (km)</Label>
            <Input
              id="return-mileage"
              type="number"
              value={mileage}
              onChange={(event) => setMileage(event.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="return-fuel">Fuel level</Label>
            <Input
              id="return-fuel"
              value={fuelLevel}
              onChange={(event) => setFuelLevel(event.target.value)}
              placeholder="FULL, 3/4, 1/2, 1/4, EMPTY"
            />
          </div>
          <div>
            <Label htmlFor="return-fuel-shortfall">Fuel shortfall (litres)</Label>
            <Input
              id="return-fuel-shortfall"
              type="number"
              min={0}
              value={fuelShortfallLitres}
              onChange={(event) => setFuelShortfallLitres(event.target.value)}
            />
          </div>
          <div className="flex items-center gap-2">
            <Checkbox
              id="return-cleaning"
              checked={needsCleaning}
              onCheckedChange={(checked) => setNeedsCleaning(checked === true)}
            />
            <Label htmlFor="return-cleaning">Vehicle needs cleaning</Label>
          </div>
          <div>
            <Label htmlFor="return-notes">Condition notes / discrepancies</Label>
            <Textarea
              id="return-notes"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="New scratches, dents, missing items..."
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

/**
 * Handover worklist — PRD §6.10. Two queues: bookings ready for pickup
 * (CONFIRMED) and ready for return (ACTIVE). Filing a return calls
 * calculateExtraFees/settleDeposit (lib/pricing) through
 * executeReturnInspection, so this is also where the deposit refund/
 * forfeiture workflow lives — see lib/booking/execute-inspection.ts.
 */
const HandoverPage = () => {
  const { data, isLoading, error } = useHandoverList();

  if (error) {
    return (
      <div className="p-4">
        <p className="text-red-600">Error loading handover list: {error.message}</p>
      </div>
    );
  }

  const readyForPickup = data?.readyForPickup ?? [];
  const readyForReturn = data?.readyForReturn ?? [];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold">Handover</h1>
        <p className="mt-2 text-muted-foreground">Pickup and return inspections</p>
      </div>

      {isLoading && <p className="text-muted-foreground">Loading...</p>}

      {!isLoading && (
        <>
          <section className="space-y-3">
            <h2 className="text-xl font-semibold">Ready for pickup ({readyForPickup.length})</h2>
            {readyForPickup.length === 0 ? (
              <p className="text-muted-foreground">No confirmed bookings awaiting pickup</p>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full">
                  <thead className="bg-muted/50">
                    <tr>
                      <th className="px-4 py-3 text-left text-sm font-medium">Customer</th>
                      <th className="px-4 py-3 text-left text-sm font-medium">Vehicle</th>
                      <th className="px-4 py-3 text-left text-sm font-medium">Start Date</th>
                      <th className="px-4 py-3 text-right text-sm font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {readyForPickup.map((booking) => (
                      <tr key={booking.id} className="border-t border-border hover:bg-muted/30">
                        <td className="px-4 py-3 text-sm">
                          <div>{booking.customer.fullName}</div>
                          <div className="text-xs text-muted-foreground">
                            {booking.customer.phone}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-sm">
                          {booking.vehicle.make} {booking.vehicle.model} (
                          {booking.vehicle.plateNumber})
                        </td>
                        <td className="px-4 py-3 text-sm">
                          {new Date(booking.startDate).toLocaleString()}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <PickupDialog booking={booking} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-semibold">Ready for return ({readyForReturn.length})</h2>
            {readyForReturn.length === 0 ? (
              <p className="text-muted-foreground">No active rentals awaiting return</p>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full">
                  <thead className="bg-muted/50">
                    <tr>
                      <th className="px-4 py-3 text-left text-sm font-medium">Customer</th>
                      <th className="px-4 py-3 text-left text-sm font-medium">Vehicle</th>
                      <th className="px-4 py-3 text-left text-sm font-medium">Due Back</th>
                      <th className="px-4 py-3 text-right text-sm font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {readyForReturn.map((booking) => (
                      <tr key={booking.id} className="border-t border-border hover:bg-muted/30">
                        <td className="px-4 py-3 text-sm">
                          <div>{booking.customer.fullName}</div>
                          <div className="text-xs text-muted-foreground">
                            {booking.customer.phone}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-sm">
                          {booking.vehicle.make} {booking.vehicle.model} (
                          {booking.vehicle.plateNumber})
                        </td>
                        <td className="px-4 py-3 text-sm">
                          {new Date(booking.endDate).toLocaleString()}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <ReturnDialog booking={booking} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
};

export default HandoverPage;
