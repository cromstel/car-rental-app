'use client';

import { useState } from 'react';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import {
  useApproveCorporateAccount,
  useCorporateAccounts,
  useRejectCorporateAccount,
} from '@/hooks/useCorporateAccounts';

type ApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

const STATUS_BADGE_CLASS: Record<ApprovalStatus, string> = {
  APPROVED: 'bg-green-50 text-green-700',
  REJECTED: 'bg-red-50 text-red-700',
  PENDING: 'bg-yellow-50 text-yellow-700',
};

/**
 * Corporate account approval — PRD §6.1/§6.6. Nothing could set a
 * CorporateProfile to APPROVED before this existed, so the invoice
 * billing, credit limits and streak logic built in §6 had no way to be
 * exercised end to end. Finance/Billing Admin only, enforced again
 * server-side in each route under app/api/corporate-accounts/.
 */
const CorporateAccountsPage = () => {
  const [page, setPage] = useState(1);
  const [selectedStatus, setSelectedStatus] = useState<ApprovalStatus>('PENDING');
  const [approveDialogId, setApproveDialogId] = useState<string | null>(null);
  const [rejectDialogId, setRejectDialogId] = useState<string | null>(null);
  const [creditLimit, setCreditLimit] = useState('');
  const [paymentTerms, setPaymentTerms] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');

  const { data, isLoading, error } = useCorporateAccounts(selectedStatus, page);
  const approve = useApproveCorporateAccount();
  const reject = useRejectCorporateAccount();

  const handleApprove = async (customerId: string) => {
    try {
      await approve.mutateAsync({
        customerId,
        creditLimitGhs: creditLimit ? Number(creditLimit) : undefined,
        paymentTermsDays: paymentTerms ? Number(paymentTerms) : undefined,
      });
      toast.success('Corporate account approved');
      setApproveDialogId(null);
      setCreditLimit('');
      setPaymentTerms('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to approve account');
    }
  };

  const handleReject = async (customerId: string) => {
    try {
      await reject.mutateAsync({ customerId, reason: rejectionReason });
      toast.success('Corporate account rejected');
      setRejectDialogId(null);
      setRejectionReason('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to reject account');
    }
  };

  if (error) {
    return (
      <div className="p-4">
        <p className="text-red-600">Error loading corporate accounts: {error.message}</p>
      </div>
    );
  }

  const accounts = data?.accounts ?? [];
  const pagination = data?.pagination ?? { page: 1, limit: 20, total: 0, pages: 1 };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Corporate Accounts</h1>
        <p className="mt-2 text-muted-foreground">Manage corporate account approvals</p>
      </div>

      <Tabs
        defaultValue="PENDING"
        onValueChange={(value) => {
          setSelectedStatus(value as ApprovalStatus);
          setPage(1);
        }}
      >
        <TabsList>
          <TabsTrigger value="PENDING">Pending</TabsTrigger>
          <TabsTrigger value="APPROVED">Approved</TabsTrigger>
          <TabsTrigger value="REJECTED">Rejected</TabsTrigger>
        </TabsList>

        <TabsContent value={selectedStatus} className="space-y-4">
          {isLoading && <p className="text-muted-foreground">Loading...</p>}
          {!isLoading && accounts.length === 0 && (
            <p className="py-8 text-center text-muted-foreground">
              No {selectedStatus.toLowerCase()} corporate accounts
            </p>
          )}
          {!isLoading && accounts.length > 0 && (
            <>
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full">
                  <thead className="bg-muted/50">
                    <tr>
                      <th className="px-4 py-3 text-left text-sm font-medium">Company</th>
                      <th className="px-4 py-3 text-left text-sm font-medium">Contact</th>
                      <th className="px-4 py-3 text-left text-sm font-medium">TIN</th>
                      <th className="px-4 py-3 text-left text-sm font-medium">Credit Limit</th>
                      <th className="px-4 py-3 text-left text-sm font-medium">Status</th>
                      <th className="px-4 py-3 text-right text-sm font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {accounts.map((account) => (
                      <tr key={account.id} className="border-t border-border hover:bg-muted/30">
                        <td className="px-4 py-3 text-sm font-medium">
                          {account.corporateProfile.companyName}
                        </td>
                        <td className="px-4 py-3 text-sm">
                          <div>{account.fullName}</div>
                          <div className="text-xs text-muted-foreground">{account.email}</div>
                        </td>
                        <td className="px-4 py-3 text-sm">{account.corporateProfile.tin}</td>
                        <td className="px-4 py-3 text-sm">
                          GHS {account.corporateProfile.creditLimitGhs.toLocaleString()}
                        </td>
                        <td className="px-4 py-3 text-sm">
                          <span
                            className={`inline-block rounded px-2 py-1 text-xs font-medium ${STATUS_BADGE_CLASS[account.corporateProfile.approvalStatus]}`}
                          >
                            {account.corporateProfile.approvalStatus}
                          </span>
                        </td>
                        <td className="space-x-2 px-4 py-3 text-right">
                          {account.corporateProfile.approvalStatus === 'PENDING' && (
                            <>
                              <Dialog
                                open={approveDialogId === account.id}
                                onOpenChange={(open) =>
                                  setApproveDialogId(open ? account.id : null)
                                }
                              >
                                <DialogTrigger asChild>
                                  <Button size="sm" variant="outline">
                                    Approve
                                  </Button>
                                </DialogTrigger>
                                <DialogContent>
                                  <DialogHeader>
                                    <DialogTitle>Approve Corporate Account</DialogTitle>
                                    <DialogDescription>
                                      {account.corporateProfile.companyName}
                                    </DialogDescription>
                                  </DialogHeader>
                                  <div className="space-y-4">
                                    <div>
                                      <Label htmlFor="credit-limit">Credit Limit (GHS)</Label>
                                      <Input
                                        id="credit-limit"
                                        type="number"
                                        className="[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                        value={creditLimit}
                                        onChange={(event) => setCreditLimit(event.target.value)}
                                        placeholder={String(
                                          account.corporateProfile.creditLimitGhs,
                                        )}
                                      />
                                    </div>
                                    <div>
                                      <Label htmlFor="payment-terms">Payment Terms (days)</Label>
                                      <Input
                                        id="payment-terms"
                                        type="number"
                                        value={paymentTerms}
                                        onChange={(event) => setPaymentTerms(event.target.value)}
                                        placeholder={String(
                                          account.corporateProfile.paymentTermsDays,
                                        )}
                                      />
                                    </div>
                                  </div>
                                  <div className="flex justify-end gap-3">
                                    <Button
                                      variant="outline"
                                      onClick={() => setApproveDialogId(null)}
                                    >
                                      Cancel
                                    </Button>
                                    <Button
                                      onClick={() => handleApprove(account.id)}
                                      disabled={approve.isPending}
                                    >
                                      {approve.isPending ? 'Approving…' : 'Approve'}
                                    </Button>
                                  </div>
                                </DialogContent>
                              </Dialog>

                              <Dialog
                                open={rejectDialogId === account.id}
                                onOpenChange={(open) => setRejectDialogId(open ? account.id : null)}
                              >
                                <DialogTrigger asChild>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="text-red-600 hover:text-red-700"
                                  >
                                    Reject
                                  </Button>
                                </DialogTrigger>
                                <DialogContent>
                                  <DialogHeader>
                                    <DialogTitle>Reject Corporate Account</DialogTitle>
                                    <DialogDescription>
                                      {account.corporateProfile.companyName}
                                    </DialogDescription>
                                  </DialogHeader>
                                  <div className="space-y-4">
                                    <div>
                                      <Label htmlFor="rejection-reason">Reason for rejection</Label>
                                      <Textarea
                                        id="rejection-reason"
                                        value={rejectionReason}
                                        onChange={(event) => setRejectionReason(event.target.value)}
                                        placeholder="Explain why this corporate account is being rejected..."
                                        rows={4}
                                      />
                                    </div>
                                  </div>
                                  <div className="flex justify-end gap-3">
                                    <Button
                                      variant="outline"
                                      onClick={() => setRejectDialogId(null)}
                                    >
                                      Cancel
                                    </Button>
                                    <Button
                                      onClick={() => handleReject(account.id)}
                                      disabled={reject.isPending}
                                      variant="destructive"
                                    >
                                      {reject.isPending ? 'Rejecting…' : 'Reject'}
                                    </Button>
                                  </div>
                                </DialogContent>
                              </Dialog>
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {pagination.pages > 1 && (
                <div className="flex items-center justify-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setPage(Math.max(1, page - 1))}
                    disabled={page === 1}
                  >
                    Previous
                  </Button>
                  <span className="text-sm text-muted-foreground">
                    Page {page} of {pagination.pages}
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setPage(Math.min(pagination.pages, page + 1))}
                    disabled={page === pagination.pages}
                  >
                    Next
                  </Button>
                </div>
              )}
            </>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default CorporateAccountsPage;
