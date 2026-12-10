'use client';

import { useState } from 'react';

import { MaintenanceLogForm } from '@/components/forms/MaintenanceLogForm';
import { VehicleForm } from '@/components/forms/VehicleForm';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useMaintenanceLogs } from '@/hooks/useMaintenanceLogs';
import { useUpdateVehicle, useVehicles } from '@/hooks/useVehicles';
import type { VehicleStatus } from '@/types/vehicle';

const STATUS_LABELS: Record<VehicleStatus, string> = {
  AVAILABLE: 'Available',
  BOOKED: 'Booked',
  MAINTENANCE: 'In Maintenance',
  OUT_OF_SERVICE: 'Out of Service',
};

const STATUS_BADGE_VARIANT: Record<
  VehicleStatus,
  'success' | 'secondary' | 'warning' | 'destructive'
> = {
  AVAILABLE: 'success',
  BOOKED: 'secondary',
  MAINTENANCE: 'warning',
  OUT_OF_SERVICE: 'destructive',
};

/** Maintenance history + log-entry dialog for one vehicle row. Kept as its
 * own component so `useMaintenanceLogs` only fires for the row whose
 * dialog is actually open, not every row in the table. */
const MaintenanceDialog = ({ vehicleId, label }: { vehicleId: string; label: string }) => {
  const [open, setOpen] = useState(false);
  const { data } = useMaintenanceLogs(open ? vehicleId : '');

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm">
          Maintenance
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{label} — maintenance history</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          {data?.maintenanceLogs.length ? (
            <ul className="flex flex-col gap-2 text-sm">
              {data.maintenanceLogs.map((log) => (
                <li key={log.id} className="rounded-md border border-border p-2">
                  <p className="font-medium">{log.description}</p>
                  <p className="text-muted-foreground">
                    {new Date(log.performedAt).toLocaleDateString()}
                    {log.odometerAtService != null ? ` · ${log.odometerAtService} km` : ''}
                    {log.cost != null ? ` · GHS ${log.cost}` : ''}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">No service history yet.</p>
          )}
          <MaintenanceLogForm vehicleId={vehicleId} />
        </div>
      </DialogContent>
    </Dialog>
  );
};

/**
 * Fleet management — PRD §6.3, GUIDE.md §4. Vehicle CRUD, status changes,
 * and maintenance logging. Server-side role checks live in the API routes
 * (IMPLEMENT.md §12) — this page renders for any staff viewer with fleet
 * visibility; only Fleet Manager/Admin sessions can actually mutate.
 */
const FleetPage = () => {
  const { data, isLoading } = useVehicles();
  const updateVehicle = useUpdateVehicle();
  const [dialogOpen, setDialogOpen] = useState(false);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-xl font-semibold">Fleet Management</h1>
          <p className="text-sm text-muted-foreground">
            Vehicle management, status, and maintenance history (PRD §6.3).
          </p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button>Add vehicle</Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Add vehicle</DialogTitle>
            </DialogHeader>
            <VehicleForm onSuccess={() => setDialogOpen(false)} />
          </DialogContent>
        </Dialog>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Vehicle</TableHead>
            <TableHead>Plate</TableHead>
            <TableHead>Branch</TableHead>
            <TableHead>Type</TableHead>
            <TableHead>GPS</TableHead>
            <TableHead>Status</TableHead>
            <TableHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading && (
            <TableRow>
              <TableCell colSpan={7} className="text-center text-muted-foreground">
                Loading…
              </TableCell>
            </TableRow>
          )}
          {data?.vehicles.map((vehicle) => (
            <TableRow key={vehicle.id}>
              <TableCell className="font-medium">
                {vehicle.year} {vehicle.make} {vehicle.model}
              </TableCell>
              <TableCell>{vehicle.plateNumber}</TableCell>
              <TableCell>{vehicle.branch.name}</TableCell>
              <TableCell>{vehicle.vehicleType.name}</TableCell>
              <TableCell>
                {vehicle.gpsProvider}
                {vehicle.gpsDeviceId ? ` · ${vehicle.gpsDeviceId}` : ' · unassigned'}
              </TableCell>
              <TableCell>
                <Select
                  value={vehicle.status}
                  onValueChange={(status) =>
                    updateVehicle.mutate({ id: vehicle.id, status: status as VehicleStatus })
                  }
                >
                  <SelectTrigger size="sm" className="w-[150px]">
                    <SelectValue>
                      <Badge variant={STATUS_BADGE_VARIANT[vehicle.status]}>
                        {STATUS_LABELS[vehicle.status]}
                      </Badge>
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(STATUS_LABELS) as VehicleStatus[]).map((status) => (
                      <SelectItem key={status} value={status}>
                        {STATUS_LABELS[status]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </TableCell>
              <TableCell>
                <MaintenanceDialog
                  vehicleId={vehicle.id}
                  label={`${vehicle.make} ${vehicle.model} (${vehicle.plateNumber})`}
                />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
};

export default FleetPage;
