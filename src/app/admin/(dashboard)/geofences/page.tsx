'use client';

import { useState } from 'react';

import { GeofenceForm } from '@/components/forms/GeofenceForm';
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useBranches } from '@/hooks/useBranches';
import { useGeofences, useUpdateGeofence } from '@/hooks/useGeofences';

/**
 * Geofence management — PRD §6.8. Same visible-to-all-staff,
 * enforced-server-side convention as BranchesPage: any staff viewer can
 * see this list, but create/deactivate only succeeds for Fleet
 * Manager/Administrator (app/api/geofences/route.ts).
 */
const GeofencesPage = () => {
  const { data, isLoading } = useGeofences();
  const { data: branchData } = useBranches();
  const updateGeofence = useUpdateGeofence();
  const [dialogOpen, setDialogOpen] = useState(false);

  const branchName = (branchId: string | null) =>
    branchId
      ? (branchData?.branches.find((branch) => branch.id === branchId)?.name ?? branchId)
      : 'Fleet-wide';

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-xl font-semibold">Geofences</h1>
          <p className="text-sm text-muted-foreground">
            Permitted operating areas. A vehicle leaving one raises a GEOFENCE incident (PRD §6.8) —
            see Incidents.
          </p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button>Add geofence</Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Add geofence</DialogTitle>
            </DialogHeader>
            <GeofenceForm onSuccess={() => setDialogOpen(false)} />
          </DialogContent>
        </Dialog>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Shape</TableHead>
            <TableHead>Applies to</TableHead>
            <TableHead>Status</TableHead>
            <TableHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading && (
            <TableRow>
              <TableCell colSpan={5} className="text-center text-muted-foreground">
                Loading…
              </TableCell>
            </TableRow>
          )}
          {data?.geofences.length === 0 && !isLoading && (
            <TableRow>
              <TableCell colSpan={5} className="text-center text-muted-foreground">
                No geofences yet — nothing will alert until one is added.
              </TableCell>
            </TableRow>
          )}
          {data?.geofences.map((fence) => (
            <TableRow key={fence.id}>
              <TableCell className="font-medium">{fence.name}</TableCell>
              <TableCell>
                {fence.kind === 'CIRCLE' ? `Circle · ${fence.radiusKm} km radius` : 'Polygon'}
              </TableCell>
              <TableCell>{branchName(fence.branchId)}</TableCell>
              <TableCell>
                <Badge variant={fence.active ? 'success' : 'outline'}>
                  {fence.active ? 'Active' : 'Inactive'}
                </Badge>
              </TableCell>
              <TableCell>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => updateGeofence.mutate({ id: fence.id, active: !fence.active })}
                >
                  {fence.active ? 'Deactivate' : 'Reactivate'}
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
};

export default GeofencesPage;
