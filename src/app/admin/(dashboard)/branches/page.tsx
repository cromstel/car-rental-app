'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { MoreHorizontal } from 'lucide-react';

import { BranchForm } from '@/components/forms/BranchForm';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useBranches, useUpdateBranch } from '@/hooks/useBranches';
import { branchSchema, type BranchFormInput, type BranchInput } from '@/types/branch';

type Branch = BranchInput & { id: string; createdAt: string; updatedAt: string };

const EditBranchDialog = ({
  branch,
  open,
  onOpenChange,
}: {
  branch: Branch;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const updateBranch = useUpdateBranch();

  const form = useForm<BranchFormInput, unknown, BranchInput>({
    resolver: zodResolver(branchSchema),
    defaultValues: {
      name: branch.name,
      city: branch.city,
      address: branch.address,
      ghanaPostGpsCode: branch.ghanaPostGpsCode,
      contactPhone: branch.contactPhone ?? '',
      operatingHours: branch.operatingHours,
      active: branch.active,
    },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await updateBranch.mutateAsync({ id: branch.id, ...values });
      toast.success(`${values.name} updated successfully`);
      onOpenChange(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to update branch');
    }
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit Branch: {branch.name}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={onSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem className="sm:col-span-2">
                  <FormLabel>Branch name</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g. Accra – KIA" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="city"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>City</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="ghanaPostGpsCode"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Ghana Post GPS code</FormLabel>
                  <FormControl>
                    <Input placeholder="GA-183-9092" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="address"
              render={({ field }) => (
                <FormItem className="sm:col-span-2">
                  <FormLabel>Full address</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="contactPhone"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Contact phone</FormLabel>
                  <FormControl>
                    <Input placeholder="024XXXXXXX" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="operatingHours"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Operating hours</FormLabel>
                  <FormControl>
                    <Input placeholder="06:00–22:00 daily" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button type="submit" size="lg" disabled={updateBranch.isPending} className="sm:col-span-2">
              {updateBranch.isPending ? 'Saving…' : 'Save changes'}
            </Button>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

const BranchDetailDialog = ({
  branch,
  open,
  onOpenChange,
}: {
  branch: Branch;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Branch Preview: {branch.name}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 text-sm">
          <div className="grid grid-cols-2 gap-2 border-b border-border pb-3">
            <span className="text-muted-foreground font-medium">City:</span>
            <span>{branch.city}</span>
          </div>
          <div className="grid grid-cols-2 gap-2 border-b border-border pb-3">
            <span className="text-muted-foreground font-medium">Ghana Post GPS:</span>
            <span className="font-mono">{branch.ghanaPostGpsCode}</span>
          </div>
          <div className="grid grid-cols-2 gap-2 border-b border-border pb-3">
            <span className="text-muted-foreground font-medium">Full Address:</span>
            <span>{branch.address}</span>
          </div>
          <div className="grid grid-cols-2 gap-2 border-b border-border pb-3">
            <span className="text-muted-foreground font-medium">Contact Phone:</span>
            <span>{branch.contactPhone || '—'}</span>
          </div>
          <div className="grid grid-cols-2 gap-2 border-b border-border pb-3">
            <span className="text-muted-foreground font-medium">Operating Hours:</span>
            <span>{branch.operatingHours}</span>
          </div>
          <div className="grid grid-cols-2 gap-2 border-b border-border pb-3">
            <span className="text-muted-foreground font-medium">Status:</span>
            <span>
              <Badge variant={branch.active ? 'success' : 'outline'}>
                {branch.active ? 'Active' : 'Inactive'}
              </Badge>
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <span className="text-muted-foreground font-medium">Branch ID:</span>
            <span className="font-mono text-xs">{branch.id}</span>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

const BranchesPage = () => {
  const router = useRouter();
  const { data, isLoading } = useBranches();
  const updateBranch = useUpdateBranch();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [previewBranch, setPreviewBranch] = useState<Branch | null>(null);
  const [editBranch, setEditBranch] = useState<Branch | null>(null);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-xl font-semibold">Branch Management</h1>
          <p className="text-sm text-muted-foreground">
            No fixed branch count — add, edit, preview, or deactivate at any time (PRD §6.2).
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
            <TableHead className="text-right">Actions</TableHead>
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
              <TableCell className="text-right">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-8 w-8 p-0">
                      <span className="sr-only">Open menu</span>
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => router.push(`/admin/branches/${branch.id}`)}>
                      View branch details & hierarchy
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setPreviewBranch(branch)}>
                      Preview details modal
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setEditBranch(branch)}>
                      Edit branch
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => updateBranch.mutate({ id: branch.id, active: !branch.active })}
                    >
                      {branch.active ? 'Deactivate' : 'Reactivate'}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      {previewBranch && (
        <BranchDetailDialog
          branch={previewBranch}
          open={Boolean(previewBranch)}
          onOpenChange={(open) => !open && setPreviewBranch(null)}
        />
      )}

      {editBranch && (
        <EditBranchDialog
          branch={editBranch}
          open={Boolean(editBranch)}
          onOpenChange={(open) => !open && setEditBranch(null)}
        />
      )}
    </div>
  );
};

export default BranchesPage;
