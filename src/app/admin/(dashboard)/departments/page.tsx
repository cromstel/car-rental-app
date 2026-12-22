/* eslint-disable no-underscore-dangle */

'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { MoreHorizontal, Plus } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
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
import { departmentSchema, type DepartmentFormInput, type DepartmentInput } from '@/types/branch';
import {
  useDepartments,
  useCreateDepartment,
  useUpdateDepartment,
  useDeleteDepartment,
  type Department,
} from '@/hooks/useDepartments';
import { useBranches } from '@/hooks/useBranches';
import { useQuery } from '@tanstack/react-query';

export default function DepartmentsPage() {
  const { data: departments, isLoading } = useDepartments();
  const { data: branchesData } = useBranches();
  const createDept = useCreateDepartment();
  const updateDept = useUpdateDepartment();
  const deleteDept = useDeleteDepartment();

  const { data: staffList } = useQuery({
    queryKey: ['staff-list-all'],
    queryFn: async () => {
      const res = await fetch('/api/users');
      if (!res.ok) return [];
      const json = await res.json();
      return json.users || [];
    },
  });

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingDept, setEditingDept] = useState<Department | null>(null);

  const form = useForm<DepartmentFormInput, unknown, DepartmentInput>({
    resolver: zodResolver(departmentSchema),
    defaultValues: {
      name: '',
      code: '',
      description: '',
      branchId: branchesData?.branches?.[0]?.id || '',
      managerId: null,
      active: true,
    },
  });

  const handleOpenAdd = () => {
    setEditingDept(null);
    form.reset({
      name: '',
      code: '',
      description: '',
      branchId: branchesData?.branches?.[0]?.id || '',
      managerId: null,
      active: true,
    });
    setDialogOpen(true);
  };

  const handleOpenEdit = (dept: Department) => {
    setEditingDept(dept);
    form.reset({
      name: dept.name,
      code: dept.code,
      description: dept.description || '',
      branchId: dept.branchId,
      managerId: dept.managerId || null,
      active: dept.active,
    });
    setDialogOpen(true);
  };

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      if (editingDept) {
        await updateDept.mutateAsync({ id: editingDept.id, ...values });
        toast.success(`Department "${values.name}" updated successfully`);
      } else {
        await createDept.mutateAsync(values);
        toast.success(`Department "${values.name}" created successfully`);
      }
      form.reset();
      setDialogOpen(false);
      setEditingDept(null);
    } catch (err: any) {
      toast.error(err.message || 'Failed to save department');
    }
  });

  const handleDelete = async (id: string, name: string) => {
    try {
      await deleteDept.mutateAsync(id);
      toast.success(`Department "${name}" deleted successfully`);
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete department (may have active staff)');
    }
  };

  const branches = branchesData?.branches || [];
  const selectedBranchId = form.watch('branchId');
  const availableManagers = (staffList || []).filter(
    (s: any) => !selectedBranchId || s.branchId === selectedBranchId,
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-xl font-semibold">Department Management</h1>
          <p className="text-sm text-muted-foreground">
            Fully active CRUD operations for organization departments and staff groupings with
            strict branch and manager validation.
          </p>
        </div>
        <Button onClick={handleOpenAdd} className="rounded-none">
          <Plus className="w-4 h-4 mr-2" /> Add Department
        </Button>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg rounded-none">
          <DialogHeader>
            <DialogTitle>{editingDept ? 'Edit Department' : 'Add New Department'}</DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={onSubmit} className="space-y-4">
              <FormField
                control={form.control}
                name="branchId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Parent Branch</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger className="rounded-none">
                          <SelectValue placeholder="Select branch" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className="rounded-none">
                        {branches.map((b) => (
                          <SelectItem key={b.id} value={b.id}>
                            {b.name} ({b.city})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Department Name</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g. Quality Assurance"
                        {...field}
                        className="rounded-none"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="code"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Department Code</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g. QA_TEAM" {...field} className="rounded-none" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="managerId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Department Manager (Must belong to branch)</FormLabel>
                    <Select
                      onValueChange={(val) => field.onChange(val === 'NONE' ? null : val)}
                      value={field.value || 'NONE'}
                    >
                      <FormControl>
                        <SelectTrigger className="rounded-none">
                          <SelectValue placeholder="Select department manager" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className="rounded-none">
                        <SelectItem value="NONE">Unassigned</SelectItem>
                        {availableManagers.map((m: any) => (
                          <SelectItem key={m.id} value={m.id}>
                            {m.fullName || m.email} ({m.role})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Brief description of department scope"
                        {...field}
                        className="rounded-none"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <Button type="submit" className="w-full rounded-none">
                {editingDept ? 'Update Department' : 'Create Department'}
              </Button>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Department Name</TableHead>
            <TableHead>Code</TableHead>
            <TableHead>Branch</TableHead>
            <TableHead>Manager</TableHead>
            <TableHead>Staff Count</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading && (
            <TableRow>
              <TableCell colSpan={7} className="text-center text-muted-foreground py-6">
                Loading departments...
              </TableCell>
            </TableRow>
          )}
          {departments &&
            departments.map((dept) => (
              <TableRow key={dept.id}>
                <TableCell className="font-medium">{dept.name}</TableCell>
                <TableCell>
                  <Badge variant="outline" className="font-mono text-xs rounded-none">
                    {dept.code}
                  </Badge>
                </TableCell>
                <TableCell>{dept.branch?.name || '—'}</TableCell>
                <TableCell>
                  {dept.manager?.fullName || <span className="text-amber-600">Unassigned</span>}
                </TableCell>
                <TableCell>{dept._count?.staff || 0} members</TableCell>
                <TableCell>
                  <Badge variant={dept.active ? 'success' : 'outline'} className="rounded-none">
                    {dept.active ? 'Active' : 'Inactive'}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8 p-0 rounded-none">
                        <span className="sr-only">Open menu</span>
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="rounded-none">
                      <DropdownMenuItem onClick={() => handleOpenEdit(dept)}>
                        Edit Department
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        className="text-red-600"
                        onClick={() => handleDelete(dept.id, dept.name)}
                      >
                        Delete Department
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
        </TableBody>
      </Table>
    </div>
  );
}
