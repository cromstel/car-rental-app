'use client';

import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';

import { VehicleTypeForm } from '@/components/forms/VehicleTypeForm';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useUpdateVehicleType, useVehicleTypes } from '@/hooks/useVehicleTypes';

/**
 * Vehicle Type configuration — PRD §6.3 ("VehicleType config: Salon, SUV,
 * extensible to future types") and §6.4 (base daily rate, deposit,
 * weekend/holiday multipliers live on the same record — see the API
 * route's comment for why there's no separate "pricing" table here).
 * Discount tiers (§4, 7+ day discounts) live on their own model and are
 * edited on the Pricing screen — the count below is a read-only pointer
 * to where they are managed.
 */
const VehicleTypesPage = () => {
  const { data, isLoading } = useVehicleTypes();
  const updateVehicleType = useUpdateVehicleType();
  const [dialogOpen, setDialogOpen] = useState(false);

  const commitField = (id: string, field: string, rawValue: string) => {
    const value = Number(rawValue);
    if (Number.isNaN(value)) return;
    updateVehicleType.mutate(
      { id, [field]: value },
      { onError: (error) => toast.error(error instanceof Error ? error.message : 'Update failed') },
    );
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-xl font-semibold">Vehicle Types</h1>
          <p className="text-sm text-muted-foreground">
            Rates, deposits, and multipliers apply per type (PRD §6.3, §6.4).
          </p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button>Add vehicle type</Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Add vehicle type</DialogTitle>
            </DialogHeader>
            <VehicleTypeForm onSuccess={() => setDialogOpen(false)} />
          </DialogContent>
        </Dialog>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Base daily rate (GHS)</TableHead>
            <TableHead>Deposit (GHS)</TableHead>
            <TableHead>Weekend ×</TableHead>
            <TableHead>Holiday ×</TableHead>
            <TableHead>Discount tiers</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading && (
            <TableRow>
              <TableCell colSpan={6} className="text-center text-muted-foreground">
                Loading…
              </TableCell>
            </TableRow>
          )}
          {data?.vehicleTypes.map((vehicleType) => {
            const key = vehicleType.id;
            const field = (name: string, current: string | number) => (
              <Input
                type="number"
                min="0"
                step="0.01"
                className="w-28 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                defaultValue={String(current)}
                onBlur={(event) => commitField(key, name, event.target.value)}
              />
            );
            return (
              <TableRow key={key}>
                <TableCell className="font-medium">{vehicleType.name}</TableCell>
                <TableCell>{field('baseDailyRateGhs', vehicleType.baseDailyRateGhs)}</TableCell>
                <TableCell>{field('depositGhs', vehicleType.depositGhs)}</TableCell>
                <TableCell>{field('weekendMultiplier', vehicleType.weekendMultiplier)}</TableCell>
                <TableCell>{field('holidayMultiplier', vehicleType.holidayMultiplier)}</TableCell>
                <TableCell className="text-muted-foreground">
                  {vehicleType.discountTiers.length ? (
                    <Link href="/admin/pricing" className="underline underline-offset-4">
                      {vehicleType.discountTiers.length}
                    </Link>
                  ) : (
                    '—'
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
};

export default VehicleTypesPage;
