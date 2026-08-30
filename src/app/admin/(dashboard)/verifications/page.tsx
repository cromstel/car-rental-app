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
import { Textarea } from '@/components/ui/textarea';
import {
  type PendingVerificationCustomer,
  useDecideVerification,
  useVerificationQueue,
} from '@/hooks/useVerificationQueue';

const DecideDialog = ({
  customer,
  status,
}: {
  customer: PendingVerificationCustomer;
  status: 'VERIFIED' | 'REJECTED';
}) => {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const decide = useDecideVerification();

  const handleSubmit = async () => {
    try {
      await decide.mutateAsync({ customerId: customer.id, status, note });
      toast.success(
        status === 'VERIFIED' ? `${customer.fullName} approved` : `${customer.fullName} rejected`,
      );
      setOpen(false);
      setNote('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to record decision');
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant={status === 'VERIFIED' ? 'default' : 'destructive'}>
          {status === 'VERIFIED' ? 'Approve' : 'Reject'}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {status === 'VERIFIED' ? 'Approve' : 'Reject'} {customer.fullName}
          </DialogTitle>
          <DialogDescription>
            {status === 'VERIFIED'
              ? 'The customer will be able to book once approved.'
              : 'The customer will be told to contact support.'}
          </DialogDescription>
        </DialogHeader>
        <Textarea
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder={
            status === 'VERIFIED'
              ? 'What was checked (e.g. ID matches licence, photo is clear)...'
              : 'Reason for rejection...'
          }
          rows={3}
        />
        <div className="flex justify-end gap-3">
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={decide.isPending || !note.trim()}
            variant={status === 'VERIFIED' ? 'default' : 'destructive'}
          >
            {decide.isPending
              ? 'Saving…'
              : `Confirm ${status === 'VERIFIED' ? 'approval' : 'rejection'}`}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

/**
 * Staff manual-review queue — PRD §6.1. Every row here has phone verified
 * and both documents uploaded (the default `readyOnly` filter) — a
 * customer who just registered and hasn't gotten that far isn't
 * "inconclusive," they're simply not ready for a human yet.
 */
const VerificationsPage = () => {
  const { data, isLoading, error } = useVerificationQueue();

  if (error) {
    return (
      <div className="p-4">
        <p className="text-red-600">Error loading verification queue: {error.message}</p>
      </div>
    );
  }

  const customers = data?.customers ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Identity Verification</h1>
        <p className="mt-2 text-muted-foreground">
          Customers with documents submitted, awaiting a decision
        </p>
      </div>

      {isLoading && <p className="text-muted-foreground">Loading...</p>}

      {!isLoading && customers.length === 0 && (
        <p className="py-8 text-center text-muted-foreground">Nothing awaiting review</p>
      )}

      {!isLoading &&
        customers.map((customer) => (
          <div key={customer.id} className="space-y-3 rounded-lg border border-border p-5">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="font-semibold">{customer.fullName}</h2>
                <p className="text-sm text-muted-foreground">
                  {customer.email} · {customer.phone} · {customer.accountType}
                </p>
              </div>
              <div className="flex gap-2">
                <DecideDialog customer={customer} status="REJECTED" />
                <DecideDialog customer={customer} status="VERIFIED" />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
              <div>
                <p className="font-medium">
                  {customer.idType} — {customer.idNumber}
                </p>
                {customer.idDocumentUrl ? (
                  <a
                    href={customer.idDocumentUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-primary hover:underline"
                  >
                    View document
                  </a>
                ) : (
                  <span className="text-muted-foreground">Not uploaded</span>
                )}
              </div>
              <div>
                <p className="font-medium">
                  Licence {customer.licenseNumber} (exp.{' '}
                  {new Date(customer.licenseExpiry).toLocaleDateString()})
                </p>
                {customer.licenseDocumentUrl ? (
                  <a
                    href={customer.licenseDocumentUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-primary hover:underline"
                  >
                    View document
                  </a>
                ) : (
                  <span className="text-muted-foreground">Not uploaded</span>
                )}
              </div>
            </div>

            {customer.verificationRecords.length > 0 && (
              <div className="border-t border-border pt-3">
                <p className="mb-1 text-xs font-medium text-muted-foreground">Previous records</p>
                {customer.verificationRecords.map((record) => (
                  <div key={record.id} className="text-xs text-muted-foreground">
                    {record.status} by {record.provider} — {record.result} (
                    {new Date(record.createdAt).toLocaleDateString()})
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
    </div>
  );
};

export default VerificationsPage;
