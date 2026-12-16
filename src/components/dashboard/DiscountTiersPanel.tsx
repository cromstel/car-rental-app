'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { MoreHorizontal, Plus } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
import {
  useCreateDiscountTier,
  useDeleteDiscountTier,
  useDiscountTiers,
  useUpdateDiscountTier,
  type DiscountTier,
} from '@/hooks/useDiscountTiers';
import { useVehicleTypes } from '@/hooks/useVehicleTypes';

/**
 * Multi-day discount tiers — PRD §4/§6.4, TODO-CHECKLIST.md §4.
 *
 * A tier says "from N days, take X% off" and belongs to one vehicle type.
 * `lib/pricing.resolveDiscountPct` picks the highest qualifying `minDays`
 * (tiers do not stack), so the two numbers on this screen are the whole
 * policy: the threshold at which a discount starts, and how big it is.
 *
 * Every change here is written to the price history against the person who
 * made it — the same guarantee the fee and tax panels give (GUIDE.md §5),
 * which is why the panel says so after each save.
 */

type TierFormState = {
  vehicleTypeId: string;
  minDays: string;
  discountPct: string;
};

const EMPTY_FORM: TierFormState = { vehicleTypeId: '', minDays: '', discountPct: '' };

const formFromTier = (tier: DiscountTier): TierFormState => ({
  vehicleTypeId: tier.vehicleTypeId,
  minDays: String(tier.minDays),
  discountPct: tier.discountPct,
});

export const DiscountTiersPanel = () => {
  const { data, isLoading } = useDiscountTiers();
  const { data: vehicleTypeData } = useVehicleTypes();
  const createTier = useCreateDiscountTier();
  const updateTier = useUpdateDiscountTier();
  const deleteTier = useDeleteDiscountTier();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<DiscountTier | null>(null);
  const [form, setForm] = useState<TierFormState>(EMPTY_FORM);
  const [pendingDeletion, setPendingDeletion] = useState<DiscountTier | null>(null);

  const vehicleTypes = vehicleTypeData?.vehicleTypes ?? [];

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, vehicleTypeId: vehicleTypes[0]?.id ?? '' });
    setDialogOpen(true);
  };

  const openEdit = (tier: DiscountTier) => {
    setEditing(tier);
    setForm(formFromTier(tier));
    setDialogOpen(true);
  };

  const closeDialog = () => {
    setDialogOpen(false);
    setEditing(null);
    setForm(EMPTY_FORM);
  };

  const submit = () => {
    const minDays = Number(form.minDays);
    const discountPct = Number(form.discountPct);

    if (!form.vehicleTypeId) {
      toast.error('Select a vehicle type');
      return;
    }
    if (!Number.isInteger(minDays) || minDays <= 0) {
      toast.error('Minimum days must be a positive whole number of days');
      return;
    }
    if (!Number.isFinite(discountPct) || discountPct <= 0 || discountPct > 100) {
      toast.error('Enter a discount between 0 and 100%');
      return;
    }

    const onError = (error: unknown) =>
      toast.error(error instanceof Error ? error.message : 'Could not save the discount tier');

    const onSuccess = () => {
      toast.success(
        editing
          ? 'Discount tier updated and recorded against your account'
          : 'Discount tier added and recorded against your account',
      );
      closeDialog();
    };

    if (editing) {
      updateTier.mutate(
        {
          id: editing.id,
          vehicleTypeId: form.vehicleTypeId,
          minDays,
          discountPct,
        },
        { onError, onSuccess },
      );
      return;
    }

    createTier.mutate(
      { vehicleTypeId: form.vehicleTypeId, minDays, discountPct },
      { onError, onSuccess },
    );
  };

  const confirmDeletion = () => {
    if (!pendingDeletion) return;
    deleteTier.mutate(pendingDeletion.id, {
      onError: (error) =>
        toast.error(error instanceof Error ? error.message : 'Could not remove the discount tier'),
      onSuccess: () => {
        toast.success('Discount tier removed and recorded against your account');
        setPendingDeletion(null);
      },
    });
  };

  const tiers = data?.tiers ?? [];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-4">
        <p className="text-sm text-muted-foreground">
          Applied per vehicle type: the highest qualifying tier wins and tiers do not stack.
          Existing bookings keep the discount they were quoted.
        </p>
        <Button onClick={openCreate} disabled={vehicleTypes.length === 0}>
          <Plus className="mr-2 h-4 w-4" /> Add tier
        </Button>
      </div>

      {vehicleTypes.length === 0 && (
        <div className="rounded-md border border-border bg-muted/40 p-3 text-sm">
          <p className="font-medium">No vehicle types yet.</p>
          <p className="text-muted-foreground">
            A discount tier belongs to a vehicle type, so add one under Fleet → Vehicle Types first.
          </p>
        </div>
      )}

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Vehicle type</TableHead>
            <TableHead>Minimum days</TableHead>
            <TableHead>Discount</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading && (
            <TableRow>
              <TableCell colSpan={4} className="text-center text-muted-foreground">
                Loading…
              </TableCell>
            </TableRow>
          )}
          {!isLoading && tiers.length === 0 && (
            <TableRow>
              <TableCell colSpan={4} className="text-center text-muted-foreground">
                No discount tiers configured — multi-day rentals are charged at the full daily rate.
              </TableCell>
            </TableRow>
          )}
          {tiers.map((tier) => (
            <TableRow key={tier.id}>
              <TableCell className="font-medium">{tier.vehicleTypeName}</TableCell>
              <TableCell>{tier.minDays}+ days</TableCell>
              <TableCell>
                <Badge variant="outline">{tier.discountPct}% off</Badge>
              </TableCell>
              <TableCell className="text-right">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-8 w-8 p-0">
                      <span className="sr-only">Open menu</span>
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => openEdit(tier)}>
                      Edit discount tier
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      className="text-red-600 focus:text-red-600"
                      onClick={() => setPendingDeletion(tier)}
                    >
                      Remove discount tier
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      <Dialog open={dialogOpen} onOpenChange={(open) => !open && closeDialog()}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit discount tier' : 'Add discount tier'}</DialogTitle>
          </DialogHeader>

          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="discount-tier-vehicle-type">Vehicle type</Label>
              <Select
                value={form.vehicleTypeId}
                onValueChange={(value) =>
                  setForm((current) => ({ ...current, vehicleTypeId: value }))
                }
              >
                <SelectTrigger id="discount-tier-vehicle-type" className="w-full">
                  <SelectValue placeholder="Select a vehicle type" />
                </SelectTrigger>
                <SelectContent>
                  {vehicleTypes.map((vehicleType) => (
                    <SelectItem key={vehicleType.id} value={vehicleType.id}>
                      {vehicleType.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <Label htmlFor="discount-tier-min-days">Minimum days</Label>
                <Input
                  id="discount-tier-min-days"
                  type="number"
                  min="1"
                  step="1"
                  value={form.minDays}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, minDays: event.target.value }))
                  }
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="discount-tier-pct">Discount (%)</Label>
                <Input
                  id="discount-tier-pct"
                  type="number"
                  min="0"
                  max="100"
                  step="0.5"
                  value={form.discountPct}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, discountPct: event.target.value }))
                  }
                />
              </div>
            </div>

            <p className="text-sm text-muted-foreground">
              Each vehicle type can have only one tier per minimum length, and a discount above 100%
              is refused — it would make the rental charge negative.
            </p>
          </div>

          <DialogFooter>
            <Button variant="ghost" onClick={closeDialog}>
              Cancel
            </Button>
            <Button onClick={submit} disabled={createTier.isPending || updateTier.isPending}>
              {editing ? 'Save tier' : 'Add tier'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={pendingDeletion !== null}
        onOpenChange={(open) => !open && setPendingDeletion(null)}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Remove this discount tier?</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-4 text-sm">
            <p>
              <span className="font-medium">
                {pendingDeletion?.vehicleTypeName} · {pendingDeletion?.minDays}+ days
              </span>{' '}
              will stop discounting new bookings priced from now on. Bookings already made keep the
              discount they were quoted.
            </p>
            <p className="text-muted-foreground">
              The removal is recorded against your account with a timestamp and is auditable.
            </p>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setPendingDeletion(null)}>
                Cancel
              </Button>
              <Button
                variant="destructive"
                disabled={deleteTier.isPending}
                onClick={confirmDeletion}
              >
                Remove tier
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};
