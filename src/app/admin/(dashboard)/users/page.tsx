'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { MoreHorizontal } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useBranches } from '@/hooks/useBranches';
import { useCreateStaffUser, useStaffUsers, useToggleStaffActive } from '@/hooks/useStaffUsers';
import { createStaffUserSchema, type CreateStaffUserInput } from '@/types/user';

const ROLES = ['STAFF', 'BRANCH_MANAGER', 'FLEET_MANAGER', 'FINANCE_ADMIN', 'GLOBAL_SUPER_ADMIN'];
const DEPARTMENTS = [
  'OPERATIONS',
  'FLEET_MAINTENANCE',
  'FINANCE_BILLING',
  'CUSTOMER_SUPPORT',
  'IT_ENGINEERING',
  'EXECUTIVE',
];
const BRANCH_SCOPED_ROLES = new Set(['STAFF', 'BRANCH_MANAGER']);

const CreateUserDialog = () => {
  const [open, setOpen] = useState(false);
  const [createdCredential, setCreatedCredential] = useState<{
    email: string;
    temporaryPassword: string;
  } | null>(null);
  const { data: branchData } = useBranches();
  const createUser = useCreateStaffUser();

  const form = useForm<CreateStaffUserInput>({
    resolver: zodResolver(createStaffUserSchema),
    defaultValues: {
      firstName: '',
      lastName: '',
      email: '',
      role: 'STAFF',
      department: 'OPERATIONS',
    },
  });
  const role = useWatch({ control: form.control, name: 'role' });

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const result = await createUser.mutateAsync(values);
      setCreatedCredential({
        email: result.user.email,
        temporaryPassword: result.temporaryPassword,
      });
      form.reset();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create staff account');
    }
  });

  const handleClose = () => {
    setOpen(false);
    setCreatedCredential(null);
  };

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? setOpen(true) : handleClose())}>
      <DialogTrigger asChild>
        <Button className="rounded-none">Add staff member</Button>
      </DialogTrigger>
      <DialogContent className="rounded-none">
        {createdCredential ? (
          <>
            <DialogHeader>
              <DialogTitle>Account created</DialogTitle>
              <DialogDescription>
                Share this temporary password with {createdCredential.email} — it will not be shown
                again. They can change it from Account settings after signing in.
              </DialogDescription>
            </DialogHeader>
            <div className="rounded-none border border-border bg-muted/50 p-4 font-mono text-sm">
              <p>
                <strong>Email:</strong> {createdCredential.email}
              </p>
              <p className="mt-2">
                <strong>Temp Password:</strong> {createdCredential.temporaryPassword}
              </p>
            </div>
            <Button onClick={handleClose} className="w-full rounded-none">
              Done
            </Button>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Provision New Staff Account</DialogTitle>
              <DialogDescription>
                Create staff credentials and assign initial RBAC role, department, and branch.
              </DialogDescription>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={onSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="firstName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>First Name</FormLabel>
                        <FormControl>
                          <Input placeholder="Kwame" {...field} className="rounded-none" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="lastName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Last Name</FormLabel>
                        <FormControl>
                          <Input placeholder="Mensah" {...field} className="rounded-none" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email Address</FormLabel>
                      <FormControl>
                        <Input
                          type="email"
                          placeholder="kwame.mensah@citcarrentals.com"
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
                  name="role"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>RBAC Role</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger className="w-full rounded-none">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent className="rounded-none">
                          {ROLES.map((r) => (
                            <SelectItem key={r} value={r}>
                              {r.replaceAll('_', ' ')}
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
                  name="department"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Department</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger className="w-full rounded-none">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent className="rounded-none">
                          {DEPARTMENTS.map((d) => (
                            <SelectItem key={d} value={d}>
                              {d.replaceAll('_', ' ')}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                {BRANCH_SCOPED_ROLES.has(role) && (
                  <FormField
                    control={form.control}
                    name="branchId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Branch Scope</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger className="w-full rounded-none">
                              <SelectValue placeholder="Select a branch" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent className="rounded-none">
                            {branchData?.branches.map((branch) => (
                              <SelectItem key={branch.id} value={branch.id}>
                                {branch.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}
                <Button
                  type="submit"
                  disabled={createUser.isPending}
                  className="w-full rounded-none"
                >
                  {createUser.isPending ? 'Creating…' : 'Create account'}
                </Button>
              </form>
            </Form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};

const UsersPage = () => {
  const { data, isLoading, error } = useStaffUsers();
  const toggleActive = useToggleStaffActive();

  const handleToggle = async (userId: string, currentlyActive: boolean, fullName: string) => {
    try {
      await toggleActive.mutateAsync(userId);
      toast.success(currentlyActive ? `Deactivated ${fullName}` : `Reactivated ${fullName}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update account status');
    }
  };

  if (error) {
    return (
      <div className="p-4">
        <p className="text-red-600">Error loading staff accounts: {error.message}</p>
      </div>
    );
  }

  const users = data?.users ?? [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-xl font-semibold">Staff Management</h1>
          <p className="text-sm text-muted-foreground">
            Manage and configure staff members across departments and branches with strict RBAC
          </p>
        </div>
        <CreateUserDialog />
      </div>

      {isLoading && <p className="text-muted-foreground">Loading...</p>}

      {!isLoading && users.length > 0 && (
        <div className="overflow-x-auto border border-border">
          <table className="w-full">
            <thead className="bg-muted/50 border-b border-border">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                  Name
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                  Email
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                  Role
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                  Department
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                  Branch
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                  MFA
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                  Status
                </th>
                <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id} className="border-t border-border hover:bg-muted/30">
                  <td className="px-4 py-3 text-sm font-medium">{user.fullName}</td>
                  <td className="px-4 py-3 text-sm text-muted-foreground">{user.email}</td>
                  <td className="px-4 py-3 text-sm">
                    <span className="inline-flex items-center px-2 py-0.5 text-xs font-medium bg-primary/10 text-primary">
                      {user.role.replaceAll('_', ' ')}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm">{user.department.replaceAll('_', ' ')}</td>
                  <td className="px-4 py-3 text-sm">{user.branch?.name ?? '—'}</td>
                  <td className="px-4 py-3 text-sm">
                    {user.mfaEnabled ? (
                      <span className="text-green-600 font-medium">Enrolled</span>
                    ) : (
                      <span className="text-amber-600 font-medium">Pending</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-sm">
                    {user.active ? (
                      <span className="text-green-600 font-medium">Active</span>
                    ) : (
                      <span className="text-red-600 font-medium">Deactivated</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8 p-0 rounded-none">
                          <span className="sr-only">Open menu</span>
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="rounded-none">
                        <DropdownMenuItem
                          onClick={() => toast.info(`Viewing profile for ${user.fullName}`)}
                        >
                          View Details
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => handleToggle(user.id, user.active, user.fullName)}
                          className={user.active ? 'text-red-600' : 'text-green-600'}
                        >
                          {user.active ? 'Deactivate Account' : 'Reactivate Account'}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default UsersPage;
