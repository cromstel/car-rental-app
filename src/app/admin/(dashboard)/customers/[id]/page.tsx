'use client';

import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { Mail, Edit, Trash2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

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
import { Textarea } from '@/components/ui/textarea';
import {
  useCustomerDetail,
  useToggleBlacklist,
  useUpdateCustomer,
  useDeleteCustomer,
} from '@/hooks/useCustomers';
import { adminCustomerUpdateSchema, type AdminCustomerUpdateInput } from '@/types/customer';

/**
 * Customer detail — PRD §6.14: profile, verification history, booking
 * history, loyalty tier, and the blacklist toggle in one place.
 */
const CustomerDetailPage = () => {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { data: customer, isLoading, error } = useCustomerDetail(params.id);
  const toggleBlacklist = useToggleBlacklist();
  const updateCustomer = useUpdateCustomer();
  const deleteCustomer = useDeleteCustomer();

  const [blacklistDialogOpen, setBlacklistDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [sendingReviewLink, setSendingReviewLink] = useState(false);

  const editForm = useForm({
    resolver: zodResolver(adminCustomerUpdateSchema),
    values: customer
      ? {
          firstName: customer.firstName ?? '',
          lastName: customer.lastName ?? '',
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

  const handleToggleBlacklist = async (blacklisted: boolean) => {
    try {
      await toggleBlacklist.mutateAsync({ customerId: params.id, blacklisted, reason });
      toast.success(blacklisted ? 'Customer blacklisted' : 'Customer removed from blacklist');
      setBlacklistDialogOpen(false);
      setReason('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update blacklist status');
    }
  };

  const onUpdateSubmit = editForm.handleSubmit(async (values) => {
    try {
      await updateCustomer.mutateAsync({ customerId: params.id, data: values });
      toast.success('Customer updated successfully');
      setEditDialogOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update customer');
    }
  });

  const handleDelete = async () => {
    if (!window.confirm('Are you sure you want to delete this customer?')) return;
    try {
      await deleteCustomer.mutateAsync(params.id);
      toast.success('Customer deleted successfully');
      router.push('/admin/customers');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete customer');
    }
  };

  const handleSendReviewLink = async () => {
    setSendingReviewLink(true);
    try {
      const res = await fetch(`/api/customers/${params.id}/send-review-link`, {
        method: 'POST',
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(data.message || 'Review request link sent successfully');
      } else {
        toast.error(data.error || 'Failed to send review link');
      }
    } catch {
      toast.error('Failed to send review link');
    } finally {
      setSendingReviewLink(false);
    }
  };

  if (error) {
    return (
      <div className="p-4">
        <p className="text-red-600">Error loading customer: {error.message}</p>
      </div>
    );
  }

  if (isLoading || !customer) {
    return <p className="text-muted-foreground">Loading...</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold">{customer.fullName}</h1>
          <p className="mt-1 text-muted-foreground">
            {customer.email} · {customer.phone}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            onClick={handleSendReviewLink}
            disabled={sendingReviewLink}
            className="flex items-center gap-2"
          >
            <Mail className="w-4 h-4" />
            {sendingReviewLink ? 'Sending...' : 'Send Review Request Email'}
          </Button>

          <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" className="flex items-center gap-2">
                <Edit className="w-4 h-4" />
                Edit
              </Button>
            </DialogTrigger>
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
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setEditDialogOpen(false)}
                    >
                      Cancel
                    </Button>
                    <Button type="submit">Save changes</Button>
                  </div>
                </form>
              </Form>
            </DialogContent>
          </Dialog>

          <Button variant="destructive" onClick={handleDelete} className="flex items-center gap-2">
            <Trash2 className="w-4 h-4" />
            Delete
          </Button>

          {customer.blacklisted ? (
            <Button variant="outline" onClick={() => handleToggleBlacklist(false)}>
              Remove from blacklist
            </Button>
          ) : (
            <Dialog open={blacklistDialogOpen} onOpenChange={setBlacklistDialogOpen}>
              <DialogTrigger asChild>
                <Button variant="destructive">Blacklist customer</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Blacklist {customer.fullName}</DialogTitle>
                  <DialogDescription>
                    This blocks the customer from making new bookings until removed.
                  </DialogDescription>
                </DialogHeader>
                <Textarea
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  placeholder="Reason for blacklisting..."
                  rows={3}
                />
                <div className="flex justify-end gap-3">
                  <Button variant="outline" onClick={() => setBlacklistDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button variant="destructive" onClick={() => handleToggleBlacklist(true)}>
                    Confirm blacklist
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          )}
        </div>
      </div>

      {customer.blacklisted && customer.blacklistReason && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <strong>Blacklisted:</strong> {customer.blacklistReason}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        <section className="rounded-lg border border-border p-4">
          <h2 className="mb-3 font-semibold">Profile</h2>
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
                {new Date(customer.licenseExpiry).toLocaleDateString()})
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Address</dt>
              <dd>{customer.residentialAddress}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Ghana Post GPS</dt>
              <dd>{customer.ghanaPostGpsCode}</dd>
            </div>
          </dl>
        </section>

        <section className="rounded-lg border border-border p-4">
          <h2 className="mb-3 font-semibold">Loyalty</h2>
          {customer.loyaltyAccount ? (
            <>
              <p className="text-sm">
                <strong>{customer.loyaltyAccount.tier}</strong> tier ·{' '}
                {customer.loyaltyAccount.pointsBalance} points
              </p>
              <div className="mt-3 space-y-1">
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
        <h2 className="mb-3 font-semibold">Verification records</h2>
        {customer.verificationRecords.length === 0 ? (
          <p className="text-sm text-muted-foreground">No verification records</p>
        ) : (
          <div className="space-y-2">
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
        <h2 className="mb-3 font-semibold">Booking history</h2>
        {customer.bookings.length === 0 ? (
          <p className="text-sm text-muted-foreground">No bookings yet</p>
        ) : (
          <div className="overflow-x-auto">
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
                      {booking.vehicle.make} {booking.vehicle.model} ({booking.vehicle.plateNumber})
                    </td>
                    <td className="py-2">{new Date(booking.startDate).toLocaleDateString()}</td>
                    <td className="py-2">{new Date(booking.endDate).toLocaleDateString()}</td>
                    <td className="py-2">{booking.status}</td>
                    <td className="py-2 text-right">GHS {booking.totalGhs.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};

export default CustomerDetailPage;
