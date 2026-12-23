'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';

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

const ROLES = ['STAFF', 'BRANCH_MANAGER', 'FLEET_MANAGER', 'FINANCE_ADMIN', 'ADMIN'];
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
    defaultValues: { fullName: '', email: '', role: 'STAFF', department: 'OPERATIONS' },
  });
  // `useWatch` rather than `form.watch()`: watch() returns a fresh function
  // the React Compiler can't memoize, so it bails out of optimizing this
  // whole component. useWatch subscribes to just this field and is the
  // memoization-safe equivalent.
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
        <Button>Add staff member</Button>
      </DialogTrigger>
      <DialogContent>
        {createdCredential ? (
          <>
            <DialogHeader>
              <DialogTitle>Account created</DialogTitle>
              <DialogDescription>
                Share this temporary password with {createdCredential.email} — it will not be shown
                again. They can change it from Account settings after signing in.
              </DialogDescription>
            </DialogHeader>
            <div className="rounded-md border border-border bg-muted/50 p-4 font-mono text-sm">
              {createdCredential.temporaryPassword}
            </div>
            <Button onClick={handleClose}>Done</Button>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Add staff member</DialogTitle>
              <DialogDescription>
                MFA enrollment is mandatory — the new account is redirected to set up TOTP before it
                can reach anything else.
              </DialogDescription>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={onSubmit} className="space-y-4">
                <FormField
                  control={form.control}
                  name="fullName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Full name</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input type="email" {...field} />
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
                      <FormLabel>User Role</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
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
                          <SelectTrigger className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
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
                        <FormLabel>Branch</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger className="w-full">
                              <SelectValue placeholder="Select a branch" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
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
                <Button type="submit" disabled={createUser.isPending} className="w-full">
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

/**
 * Staff user management — PRD §5, §6.14. Administrator only, enforced
 * again server-side in app/api/users/route.ts. Accounts are provisioned
 * here directly (never self-service, PRD §5) with mandatory MFA
 * enrollment on first login.
 */
const UsersPage = () => {
  const [selectedBranchId, setSelectedBranchId] = useState<string>('all');
  const [selectedDepartment, setSelectedDepartment] = useState<string>('all');
  const { data: branchData } = useBranches();
  const { data, isLoading, error } = useStaffUsers(
    selectedBranchId === 'all' ? undefined : selectedBranchId,
    selectedDepartment === 'all' ? undefined : selectedDepartment,
  );
  const toggleActive = useToggleStaffActive();

  const handleToggle = async (userId: string, currentlyActive: boolean) => {
    try {
      await toggleActive.mutateAsync(userId);
      toast.success(currentlyActive ? 'Account deactivated' : 'Account reactivated');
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
          <h1 className="text-3xl font-bold">Staff Accounts</h1>
          <p className="mt-2 text-muted-foreground">Create and manage internal user accounts</p>
        </div>
        <div className="flex items-center gap-4">
          <div className="w-48">
            <Select value={selectedBranchId} onValueChange={setSelectedBranchId}>
              <SelectTrigger>
                <SelectValue placeholder="Filter by branch" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Branches</SelectItem>
                {branchData?.branches.map((b) => (
                  <SelectItem key={b.id} value={b.id}>
                    {b.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="w-48">
            <Select value={selectedDepartment} onValueChange={setSelectedDepartment}>
              <SelectTrigger>
                <SelectValue placeholder="Filter by department" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Departments</SelectItem>
                {DEPARTMENTS.map((d) => (
                  <SelectItem key={d} value={d}>
                    {d.replaceAll('_', ' ')}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <CreateUserDialog />
        </div>
      </div>

      {isLoading && <p className="text-muted-foreground">Loading...</p>}

      {!isLoading && users.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full">
            <thead className="bg-muted/50">
              <tr>
                <th className="px-4 py-3 text-left text-sm font-medium">Name</th>
                <th className="px-4 py-3 text-left text-sm font-medium">Email</th>
                <th className="px-4 py-3 text-left text-sm font-medium">Role</th>
                <th className="px-4 py-3 text-left text-sm font-medium">Department</th>
                <th className="px-4 py-3 text-left text-sm font-medium">Branch</th>
                <th className="px-4 py-3 text-left text-sm font-medium">MFA</th>
                <th className="px-4 py-3 text-left text-sm font-medium">Status</th>
                <th className="px-4 py-3 text-right text-sm font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id} className="border-t border-border hover:bg-muted/30">
                  <td className="px-4 py-3 text-sm font-medium">{user.fullName}</td>
                  <td className="px-4 py-3 text-sm">{user.email}</td>
                  <td className="px-4 py-3 text-sm">{user.role.replaceAll('_', ' ')}</td>
                  <td className="px-4 py-3 text-sm">{user.department.replaceAll('_', ' ')}</td>
                  <td className="px-4 py-3 text-sm">{user.branch?.name ?? '—'}</td>
                  <td className="px-4 py-3 text-sm">
                    {user.mfaEnabled ? (
                      <span className="text-green-700">Enrolled</span>
                    ) : (
                      <span className="text-yellow-700">Pending</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-sm">
                    {user.active ? (
                      <span className="text-green-700">Active</span>
                    ) : (
                      <span className="text-red-700">Deactivated</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleToggle(user.id, user.active)}
                      disabled={toggleActive.isPending}
                    >
                      {user.active ? 'Deactivate' : 'Reactivate'}
                    </Button>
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
