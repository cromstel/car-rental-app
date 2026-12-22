'use client';

import { useState } from 'react';
import { MoreHorizontal } from 'lucide-react';
import { toast } from 'sonner';
import Image from 'next/image';

import { MaintenanceLogForm } from '@/components/forms/MaintenanceLogForm';
import { VehicleForm, type VehicleEditData } from '@/components/forms/VehicleForm';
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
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
import { useUpdateVehicle, useDeleteVehicle, useVehicles } from '@/hooks/useVehicles';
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

type VehicleRow = ReturnType<typeof useVehicles>['data']['vehicles'][number];

const MaintenanceDialog = ({
  vehicleId,
  label,
  open,
  onOpenChange,
}: {
  vehicleId: string;
  label: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const { data } = useMaintenanceLogs(open ? vehicleId : '');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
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

const EditVehicleDialog = ({
  vehicle,
  open,
  onOpenChange,
}: {
  vehicle: VehicleEditData;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => (
  <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="sm:max-w-[46rem]">
      <DialogHeader>
        <DialogTitle>
          Edit Vehicle — {vehicle.make} {vehicle.model} ({vehicle.plateNumber})
        </DialogTitle>
      </DialogHeader>
      <VehicleForm initialData={vehicle} onSuccess={() => onOpenChange(false)} />
    </DialogContent>
  </Dialog>
);

const PreviewVehicleDialog = ({
  vehicle,
  open,
  onOpenChange,
}: {
  vehicle: VehicleRow | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  if (!vehicle) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl overflow-hidden p-0 gap-0">
        <div className="relative w-full h-64 bg-muted/30">
          {vehicle.photos && vehicle.photos.length > 0 ? (
            <Image
              src={vehicle.photos[0]}
              alt={`${vehicle.make} ${vehicle.model}`}
              fill
              sizes="100vw"
              className="object-cover w-full h-full"
            />
          ) : (
            <div className="flex items-center justify-center h-full text-muted-foreground text-sm font-medium">
              No photo available
            </div>
          )}
          <div className="absolute top-4 left-4 z-10">
            <Badge variant={STATUS_BADGE_VARIANT[vehicle.status]}>
              {STATUS_LABELS[vehicle.status]}
            </Badge>
          </div>
        </div>

        <div className="p-6 space-y-4">
          <div>
            <span className="text-xs font-semibold text-primary uppercase tracking-widest">
              {vehicle.vehicleType.name} · {vehicle.branch.name}
            </span>
            <h2 className="font-display text-2xl font-bold text-foreground mt-0.5">
              {vehicle.year} {vehicle.make} {vehicle.model} ({vehicle.color})
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-4 text-sm bg-muted/40 p-4 rounded-xl border border-border/60">
            <div>
              <span className="text-muted-foreground block text-xs">License Plate</span>
              <span className="font-semibold text-foreground">{vehicle.plateNumber}</span>
            </div>
            <div>
              <span className="text-muted-foreground block text-xs">VIN</span>
              <span className="font-semibold text-foreground font-mono">
                {vehicle.vin || 'N/A'}
              </span>
            </div>
            <div>
              <span className="text-muted-foreground block text-xs">Transmission / Fuel</span>
              <span className="font-semibold text-foreground">
                {vehicle.transmission || 'N/A'} · {vehicle.fuelType || 'N/A'}
              </span>
            </div>
            <div>
              <span className="text-muted-foreground block text-xs">Seating Capacity</span>
              <span className="font-semibold text-foreground">
                {vehicle.seatingCapacity} Seater
              </span>
            </div>
            <div>
              <span className="text-muted-foreground block text-xs">GPS Telematics</span>
              <span className="font-semibold text-foreground">
                {vehicle.gpsProvider} ({vehicle.gpsDeviceId || 'Unassigned'})
              </span>
            </div>
            <div>
              <span className="text-muted-foreground block text-xs">Daily Rate Override</span>
              <span className="font-semibold text-foreground">
                {vehicle.dailyRateOverrideGhs
                  ? `GH₵ ${vehicle.dailyRateOverrideGhs}`
                  : 'Standard Type Rate'}
              </span>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <Button onClick={() => onOpenChange(false)}>Close Preview</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export const FleetVehiclesPanel = () => {
  const { data, isLoading } = useVehicles();
  const updateVehicle = useUpdateVehicle();
  const deleteVehicle = useDeleteVehicle();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<VehicleEditData | null>(null);
  const [previewingVehicle, setPreviewingVehicle] = useState<VehicleRow | null>(null);
  const [maintenanceVehicle, setMaintenanceVehicle] = useState<VehicleRow | null>(null);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          Vehicle management, status, and maintenance history (PRD §6.3).
        </p>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button>Add vehicle</Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[46rem]">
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
            <TableHead className="text-right">Actions</TableHead>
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
            <TableRow
              key={vehicle.id}
              className="hover:bg-muted/50 cursor-pointer"
              onClick={() => setPreviewingVehicle(vehicle)}
            >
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
              <TableCell onClick={(e) => e.stopPropagation()}>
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
              <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-8 w-8 p-0">
                      <span className="sr-only">Open menu</span>
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => setPreviewingVehicle(vehicle)}>
                      Preview details
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setMaintenanceVehicle(vehicle)}>
                      Maintenance history
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setEditingVehicle(vehicle)}>
                      Edit vehicle
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      variant="destructive"
                      onClick={() => {
                        if (
                          window.confirm(
                            `Are you sure you want to delete ${vehicle.make} ${vehicle.model} (${vehicle.plateNumber})?`,
                          )
                        ) {
                          deleteVehicle.mutate(vehicle.id, {
                            onSuccess: () => toast.success('Vehicle deleted successfully'),
                            onError: (err) =>
                              toast.error(
                                err instanceof Error ? err.message : 'Failed to delete vehicle',
                              ),
                          });
                        }
                      }}
                    >
                      Delete vehicle
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      {editingVehicle && (
        <EditVehicleDialog
          vehicle={editingVehicle}
          open={Boolean(editingVehicle)}
          onOpenChange={(open) => {
            if (!open) setEditingVehicle(null);
          }}
        />
      )}

      {previewingVehicle && (
        <PreviewVehicleDialog
          vehicle={previewingVehicle}
          open={Boolean(previewingVehicle)}
          onOpenChange={(open) => {
            if (!open) setPreviewingVehicle(null);
          }}
        />
      )}

      {maintenanceVehicle && (
        <MaintenanceDialog
          vehicleId={maintenanceVehicle.id}
          label={`${maintenanceVehicle.make} ${maintenanceVehicle.model} (${maintenanceVehicle.plateNumber})`}
          open={Boolean(maintenanceVehicle)}
          onOpenChange={(open) => {
            if (!open) setMaintenanceVehicle(null);
          }}
        />
      )}
    </div>
  );
};
