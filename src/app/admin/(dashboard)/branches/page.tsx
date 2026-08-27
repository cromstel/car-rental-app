'use client';

import { useState } from 'react';

import { BranchForm } from '@/components/forms/BranchForm';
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
import { useBranches, useUpdateBranch } from '@/hooks/useBranches';

/**
 * Branch management — PRD §6.2, GUIDE.md §3. Administrator-only actions
 * (create, deactivate) are still allowed to render for any authenticated
 * staff viewer here; the API layer is what actually enforces who can act
 * (IMPLEMENT.md §12) — a Branch Manager can see this list, an Add Branch
 * attempt from a non-Admin fails server-side regardless of what the UI
 * shows.
 */
const BranchesPage = () => {
  const { data, isLoading } = useBranches();
  const updateBranch = useUpdateBranch();
  const [dialogOpen, setDialogOpen] = useState(false);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-xl font-semibold">Branches</h1>
          <p className="text-sm text-muted-foreground">
            No fixed branch count — add, edit, or deactivate at any time (PRD §6.2).
          </p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button>Add branch</Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Add branch</DialogTitle>
            </DialogHeader>
            <BranchForm onSuccess={() => setDialogOpen(false)} />
          </DialogContent>
        </Dialog>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>City</TableHead>
            <TableHead>Ghana Post GPS</TableHead>
            <TableHead>Operating hours</TableHead>
            <TableHead>Status</TableHead>
            <TableHead />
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
          {data?.branches.map((branch) => (
            <TableRow key={branch.id}>
              <TableCell className="font-medium">{branch.name}</TableCell>
              <TableCell>{branch.city}</TableCell>
              <TableCell>{branch.ghanaPostGpsCode}</TableCell>
              <TableCell>{branch.operatingHours}</TableCell>
              <TableCell>
                <Badge variant={branch.active ? 'success' : 'outline'}>
                  {branch.active ? 'Active' : 'Inactive'}
                </Badge>
              </TableCell>
              <TableCell>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => updateBranch.mutate({ id: branch.id, active: !branch.active })}
                >
                  {branch.active ? 'Deactivate' : 'Reactivate'}
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
};

export default BranchesPage;
