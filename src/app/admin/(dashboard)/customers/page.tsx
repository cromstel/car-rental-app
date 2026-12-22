'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { MoreHorizontal } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  useCustomers,
  useCreateCustomer,
  useCustomerDetail,
  useUpdateCustomer,
  useToggleBlacklist,
  useDeleteCustomer,
  type CustomerListItem,
} from '@/hooks/useCustomers';
import {
  adminCustomerCreateSchema,
  adminCustomerUpdateSchema,
  type AdminCustomerCreateInput,
} from '@/types/customer';

const ALL_STATUSES = '__all__';

const STATUS_BADGE_CLASS: Record<string, string> = {
  VERIFIED: 'bg-green-50 text-green-700',
  REJECTED: 'bg-red-50 text-red-700',
  PENDING: 'bg-yellow-50 text-yellow-700',
};

const CustomerPreviewDialog = ({
  customerId,
  open,
  onOpenChange,
}: {
  customerId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const { data: customer, isLoading } = useCustomerDetail(customerId);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{customer?.fullName ?? 'Customer Preview'}</DialogTitle>
          <DialogDescription>
            {customer?.email} {customer?.phone ? `· ${customer.phone}` : ''}
          </DialogDescription>
        </DialogHeader>

        {isLoading || !customer ? (
          <p className="py-8 text-center text-muted-foreground">Loading customer details...</p>
        ) : (
          <div className="space-y-6">
            {customer.blacklisted && customer.blacklistReason && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
                <strong>Blacklisted:</strong> {customer.blacklistReason}
              </div>
            )}

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              <section className="rounded-lg border border-border p-4">
                <h3 className="mb-3 font-semibold">Profile</h3>
                <dl className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">Account type</dt>
                    <dd>{customer.accountType}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">Verification</dt>
                    <dd>{customer.verificationStatus}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">ID</dt>
                    <dd>
                      {customer.idType} {customer.idNumber}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">Licence</dt>
                    <dd>
                      {customer.licenseNumber} (exp.{' '}
                      {customer.licenseExpiry
                        ? new Date(customer.licenseExpiry).toLocaleDateString()
                        : 'N/A'}
                      )
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">Address</dt>
                    <dd>{customer.residentialAddress || 'N/A'}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">Ghana Post GPS</dt>
                    <dd>{customer.ghanaPostGpsCode || 'N/A'}</dd>
                  </div>
                </dl>
              </section>

              <section className="rounded-lg border border-border p-4">
                <h3 className="mb-3 font-semibold">Loyalty</h3>
                {customer.loyaltyAccount ? (
                  <>
                    <p className="text-sm">
                      <strong>{customer.loyaltyAccount.tier}</strong> tier ·{' '}
                      {customer.loyaltyAccount.pointsBalance} points
                    </p>
                    <div className="mt-3 space-y-1 max-h-32 overflow-y-auto">
                      {customer.loyaltyAccount.history.map((entry) => (
                        <div
                          key={entry.id}
                          className="flex justify-between text-xs text-muted-foreground"
                        >
                          <span>{entry.reason}</span>
                          <span>
                            {entry.points > 0 ? '+' : ''}
                            {entry.points} pts
                          </span>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground">No loyalty account yet</p>
                )}
              </section>
            </div>

            <section className="rounded-lg border border-border p-4">
              <h3 className="mb-3 font-semibold">Verification records</h3>
              {customer.verificationRecords.length === 0 ? (
                <p className="text-sm text-muted-foreground">No verification records</p>
              ) : (
                <div className="space-y-2 max-h-32 overflow-y-auto">
                  {customer.verificationRecords.map((record) => (
                    <div key={record.id} className="flex justify-between text-sm">
                      <span>
                        {record.documentType} ({record.provider})
                      </span>
                      <span className="text-muted-foreground">
                        {record.status} · {new Date(record.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-lg border border-border p-4">
              <h3 className="mb-3 font-semibold">Booking history</h3>
              {customer.bookings.length === 0 ? (
                <p className="text-sm text-muted-foreground">No bookings yet</p>
              ) : (
                <div className="overflow-x-auto max-h-40 overflow-y-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="text-left text-xs text-muted-foreground">
                        <th className="pb-2">Vehicle</th>
                        <th className="pb-2">Start</th>
                        <th className="pb-2">End</th>
                        <th className="pb-2">Status</th>
                        <th className="pb-2 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {customer.bookings.map((booking) => (
                        <tr key={booking.id} className="border-t border-border text-sm">
                          <td className="py-2">
                            {booking.vehicle.make} {booking.vehicle.model} (
                            {booking.vehicle.plateNumber})
                          </td>
                          <td className="py-2">
                            {new Date(booking.startDate).toLocaleDateString()}
                          </td>
                          <td className="py-2">{new Date(booking.endDate).toLocaleDateString()}</td>
                          <td className="py-2">{booking.status}</td>
                          <td className="py-2 text-right">
                            GHS {booking.totalGhs.toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <div className="flex justify-end gap-3 pt-2">
              <Button asChild variant="outline">
                <Link href={`/admin/customers/${customer.id}`}>Go to Full Profile</Link>
              </Button>
              <Button onClick={() => onOpenChange(false)}>Close</Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

const EditCustomerModal = ({
  customer,
  open,
  onOpenChange,
}: {
  customer: CustomerListItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const updateCustomer = useUpdateCustomer();
  const editForm = useForm({
    resolver: zodResolver(adminCustomerUpdateSchema),
    values: customer
      ? {
          firstName: customer.firstName ?? customer.fullName.split(' ')[0] ?? '',
          lastName: customer.lastName ?? customer.fullName.split(' ').slice(1).join(' ') ?? '',
          email: customer.email ?? '',
          phone: customer.phone ?? '',
          accountType: (customer.accountType ?? 'PRIVATE') as 'PRIVATE' | 'CORPORATE',
          verificationStatus: (customer.verificationStatus ?? 'PENDING') as
            'PENDING' | 'VERIFIED' | 'REJECTED',
        }
      : {
          firstName: '',
          lastName: '',
          email: '',
          phone: '',
          accountType: 'PRIVATE' as const,
          verificationStatus: 'PENDING' as const,
        },
  });

  const onUpdateSubmit = editForm.handleSubmit(async (values) => {
    if (!customer) return;
    try {
      await updateCustomer.mutateAsync({ customerId: customer.id, data: values });
      toast.success('Customer updated successfully');
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update customer');
    }
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Edit Customer</DialogTitle>
          <DialogDescription>Update customer profile information.</DialogDescription>
        </DialogHeader>
        <Form {...editForm}>
          <form onSubmit={onUpdateSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={editForm.control}
                name="firstName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>First name</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={editForm.control}
                name="lastName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Last name</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={editForm.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl>
                    <Input {...field} type="email" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={editForm.control}
              name="phone"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Phone</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={editForm.control}
              name="accountType"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Account type</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select type" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="PRIVATE">Private</SelectItem>
                      <SelectItem value="CORPORATE">Corporate</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={editForm.control}
              name="verificationStatus"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Verification status</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select status" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="PENDING">Pending</SelectItem>
                      <SelectItem value="VERIFIED">Verified</SelectItem>
                      <SelectItem value="REJECTED">Rejected</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="flex justify-end gap-3 pt-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit">Save changes</Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

const SuspendCustomerModal = ({
  customer,
  open,
  onOpenChange,
}: {
  customer: CustomerListItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const toggleBlacklist = useToggleBlacklist();
  const [reason, setReason] = useState('');

  const handleToggle = async (blacklisted: boolean) => {
    if (!customer) return;
    try {
      await toggleBlacklist.mutateAsync({ customerId: customer.id, blacklisted, reason });
      toast.success(blacklisted ? 'Customer suspended (blacklisted)' : 'Customer unsuspended');
      onOpenChange(false);
      setReason('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update suspension status');
    }
  };

  if (!customer) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {customer.blacklisted ? 'Unsuspend' : 'Suspend'} {customer.fullName}
          </DialogTitle>
          <DialogDescription>
            {customer.blacklisted
              ? 'Remove suspension restriction and allow customer bookings.'
              : 'Suspend this customer from making new bookings.'}
          </DialogDescription>
        </DialogHeader>
        {!customer.blacklisted && (
          <Textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Reason for suspension..."
            rows={3}
          />
        )}
        <div className="flex justify-end gap-3 pt-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          {customer.blacklisted ? (
            <Button onClick={() => handleToggle(false)}>Confirm Unsuspend</Button>
          ) : (
            <Button variant="destructive" onClick={() => handleToggle(true)}>
              Confirm Suspend
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

const CreateCustomerDialog = () => {
  const [open, setOpen] = useState(false);
  const [createdTempPass, setCreatedTempPass] = useState<string | null>(null);
  const createCustomer = useCreateCustomer();

  const form = useForm({
    resolver: zodResolver(adminCustomerCreateSchema),
    defaultValues: {
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      accountType: 'PRIVATE' as const,
      verificationStatus: 'PENDING' as const,
    },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const res = await createCustomer.mutateAsync(values);
      if (res.temporaryPassword) {
        setCreatedTempPass(res.temporaryPassword);
      } else {
        toast.success('Customer created successfully');
        setOpen(false);
        form.reset();
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create customer');
    }
  });

  const handleClose = () => {
    setOpen(false);
    setCreatedTempPass(null);
    form.reset();
  };

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? setOpen(true) : handleClose())}>
      <DialogTrigger asChild>
        <Button>Add customer</Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        {createdTempPass ? (
          <>
            <DialogHeader>
              <DialogTitle>Customer created</DialogTitle>
              <DialogDescription>Temporary password for sign-in:</DialogDescription>
            </DialogHeader>
            <div className="rounded-md border border-border bg-muted/50 p-4 font-mono text-sm">
              {createdTempPass}
            </div>
            <Button onClick={handleClose}>Done</Button>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Add customer</DialogTitle>
              <DialogDescription>Register a new customer profile manually.</DialogDescription>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={onSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="firstName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>First name</FormLabel>
                        <FormControl>
                          <Input {...field} placeholder="John" />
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
                        <FormLabel>Last name</FormLabel>
                        <FormControl>
                          <Input {...field} placeholder="Doe" />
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
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input {...field} type="email" placeholder="john@example.com" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Phone</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="+233241234567" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="accountType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Account type</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select type" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="PRIVATE">Private</SelectItem>
                          <SelectItem value="CORPORATE">Corporate</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="verificationStatus"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Verification status</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select status" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="PENDING">Pending</SelectItem>
                          <SelectItem value="VERIFIED">Verified</SelectItem>
                          <SelectItem value="REJECTED">Rejected</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="flex justify-end gap-3 pt-2">
                  <Button type="button" variant="outline" onClick={handleClose}>
                    Cancel
                  </Button>
                  <Button type="submit">Create customer</Button>
                </div>
              </form>
            </Form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};

/**
 * Customer directory — PRD §6.14: "search, verification status, history,
 * blacklist, loyalty tier." This list links to the per-customer detail
 * page (blacklist toggle lives there, not here, since it needs a reason).
 */
const CustomersPage = () => {
  const [q, setQ] = useState('');
  const [verificationStatus, setVerificationStatus] = useState(ALL_STATUSES);
  const [page, setPage] = useState(1);
  const [previewCustomerId, setPreviewCustomerId] = useState<string | null>(null);
  const [editCustomer, setEditCustomer] = useState<CustomerListItem | null>(null);
  const [suspendCustomer, setSuspendCustomer] = useState<CustomerListItem | null>(null);
  const deleteCustomer = useDeleteCustomer();

  const { data, isLoading, error } = useCustomers({
    q: q || undefined,
    verificationStatus: verificationStatus === ALL_STATUSES ? undefined : verificationStatus,
    page,
  });

  const handleDelete = async (customerId: string) => {
    if (!window.confirm('Are you sure you want to delete this customer?')) return;
    try {
      await deleteCustomer.mutateAsync(customerId);
      toast.success('Customer deleted successfully');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete customer');
    }
  };

  if (error) {
    return (
      <div className="p-4">
        <p className="text-red-600">Error loading customer: {error.message}</p>
      </div>
    );
  }

  const customers = data?.customers ?? [];
  const totalPages = data ? Math.ceil(data.total / data.pageSize) : 1;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Customers Management</h1>
          <p className="mt-2 text-muted-foreground">
            Search, verification status, blacklist, loyalty
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Input
            placeholder="Search name, email, phone..."
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            className="w-64"
          />
          <Select
            value={verificationStatus}
            onValueChange={(value) => {
              setVerificationStatus(value);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-48">
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_STATUSES}>All statuses</SelectItem>
              <SelectItem value="PENDING">Pending</SelectItem>
              <SelectItem value="VERIFIED">Verified</SelectItem>
              <SelectItem value="REJECTED">Rejected</SelectItem>
            </SelectContent>
          </Select>
          <CreateCustomerDialog />
        </div>
      </div>

      {isLoading && <p className="text-muted-foreground">Loading...</p>}

      {!isLoading && customers.length === 0 && (
        <p className="py-8 text-center text-muted-foreground">No customers match this search</p>
      )}

      {!isLoading && customers.length > 0 && (
        <>
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full">
              <thead className="bg-muted/50">
                <tr>
                  <th className="px-4 py-3 text-left text-sm font-medium">Name</th>
                  <th className="px-4 py-3 text-left text-sm font-medium">Contact</th>
                  <th className="px-4 py-3 text-left text-sm font-medium">Type</th>
                  <th className="px-4 py-3 text-left text-sm font-medium">Verification</th>
                  <th className="px-4 py-3 text-left text-sm font-medium">Loyalty</th>
                  <th className="px-4 py-3 text-left text-sm font-medium">Status</th>
                  <th className="px-4 py-3 text-right text-sm font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((customer) => (
                  <tr key={customer.id} className="border-t border-border hover:bg-muted/30">
                    <td className="px-4 py-3 text-sm font-medium">{customer.fullName}</td>
                    <td className="px-4 py-3 text-sm">
                      <div>{customer.email}</div>
                      <div className="text-xs text-muted-foreground">{customer.phone}</div>
                    </td>
                    <td className="px-4 py-3 text-sm">{customer.accountType}</td>
                    <td className="px-4 py-3 text-sm">
                      <span
                        className={`inline-block rounded px-2 py-1 text-xs font-medium ${STATUS_BADGE_CLASS[customer.verificationStatus] ?? ''}`}
                      >
                        {customer.verificationStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm">
                      {customer.loyaltyAccount ? (
                        <div>
                          <span className="font-semibold">{customer.loyaltyAccount.tier}</span>
                          <span className="text-xs text-muted-foreground ml-1">
                            ({customer.loyaltyAccount.pointsBalance} pts)
                          </span>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-sm">
                      {customer.blacklisted ? (
                        <span className="rounded bg-red-100 px-2 py-1 text-xs font-medium text-red-700">
                          Blacklisted
                        </span>
                      ) : (
                        <span className="rounded bg-green-100 px-2 py-1 text-xs font-medium text-green-700">
                          Active
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right text-sm">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8 p-0">
                            <span className="sr-only">Open menu</span>
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => setPreviewCustomerId(customer.id)}>
                            Preview
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => setEditCustomer(customer)}>
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => setSuspendCustomer(customer)}>
                            {customer.blacklisted ? 'Unsuspend' : 'Suspend'}
                          </DropdownMenuItem>
                          <DropdownMenuItem asChild>
                            <Link href={`/admin/customers/${customer.id}`}>View full profile</Link>
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="text-red-600 focus:text-red-600"
                            onClick={() => handleDelete(customer.id)}
                          >
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Page {page} of {totalPages} ({data?.total} total)
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
              >
                Next
              </Button>
            </div>
          </div>
        </>
      )}

      <CustomerPreviewDialog
        customerId={previewCustomerId}
        open={Boolean(previewCustomerId)}
        onOpenChange={(open) => {
          if (!open) setPreviewCustomerId(null);
        }}
      />

      <EditCustomerModal
        customer={editCustomer}
        open={Boolean(editCustomer)}
        onOpenChange={(open) => {
          if (!open) setEditCustomer(null);
        }}
      />

      <SuspendCustomerModal
        customer={suspendCustomer}
        open={Boolean(suspendCustomer)}
        onOpenChange={(open) => {
          if (!open) setSuspendCustomer(null);
        }}
      />
    </div>
  );
};

export default CustomersPage;
