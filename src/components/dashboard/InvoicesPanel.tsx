'use client';

import { toast } from 'sonner';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useInvoices, useUpdateInvoice, type Invoice } from '@/hooks/useInvoices';

const ghs = (value: string) =>
  `GHS ${Number(value).toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const day = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });

/**
 * Corporate invoices — PRD §6.6, Finance/Billing Admin only.
 *
 * Marking an invoice paid is not just a status flip: it updates the
 * account's on-time payment streak and recalculates overdue escalation
 * (lib/payments/invoice.ts). The response carries what changed, and this
 * panel surfaces it as a toast — a credit-review flag that only ever lands
 * in a database column is a flag nobody acts on.
 */
export const InvoicesPanel = () => {
  const { data, isLoading } = useInvoices();
  const updateInvoice = useUpdateInvoice();

  const markPaid = (invoice: Invoice) =>
    updateInvoice.mutate(
      { id: invoice.id, markPaid: true },
      {
        onError: (error) =>
          toast.error(error instanceof Error ? error.message : 'Could not update the invoice'),
        onSuccess: (result) => {
          toast.success(
            result.paidOnTime
              ? `Paid on time — streak now ${result.onTimePaymentStreak}`
              : `Recorded as paid late — streak reset to ${result.onTimePaymentStreak}`,
          );
          if (result.flaggedForCreditReview) {
            toast.warning(
              `${invoice.corporateProfile.companyName} has 3 consecutive on-time payments and is eligible for a credit-limit review. Increases stay a manual decision.`,
              { duration: 10000 },
            );
          }
          if (result.invoiceSuspended) {
            toast.error(
              `Invoice billing is suspended for ${invoice.corporateProfile.companyName}: ${result.escalationReason}`,
              { duration: 10000 },
            );
          }
        },
      },
    );

  const clearSuspension = (invoice: Invoice) =>
    updateInvoice.mutate(
      { id: invoice.id, clearSuspension: true },
      {
        onError: (error) =>
          toast.error(error instanceof Error ? error.message : 'Could not clear the suspension'),
        onSuccess: () =>
          toast.success(`Invoice billing re-enabled for ${invoice.corporateProfile.companyName}`),
      },
    );

  const suspendedCount = new Set(
    data?.invoices
      .filter((i) => i.corporateProfile.invoiceSuspended)
      .map((i) => i.corporateProfile.id),
  ).size;

  return (
    <div className="flex flex-col gap-4">
      {suspendedCount > 0 && (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm">
          <p className="font-medium">
            {suspendedCount} corporate account(s) have invoice billing suspended.
          </p>
          <p className="text-muted-foreground">
            They cannot make further invoice-billed bookings until you clear the suspension — a
            deliberate manual step (PRD §6.6).
          </p>
        </div>
      )}

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Company</TableHead>
            <TableHead>Amount</TableHead>
            <TableHead>Issued</TableHead>
            <TableHead>Due</TableHead>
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
          {!isLoading && data?.invoices.length === 0 && (
            <TableRow>
              <TableCell colSpan={6} className="text-center text-muted-foreground">
                No invoices issued yet.
              </TableCell>
            </TableRow>
          )}
          {data?.invoices.map((invoice) => (
            <TableRow key={invoice.id}>
              <TableCell className="font-medium">{invoice.corporateProfile.companyName}</TableCell>
              <TableCell>{ghs(invoice.amountGhs)}</TableCell>
              <TableCell className="text-sm text-muted-foreground">
                {day(invoice.createdAt)}
              </TableCell>
              <TableCell className="text-sm">{day(invoice.dueDate)}</TableCell>
              <TableCell>
                {invoice.status === 'PAID' ? (
                  <Badge variant="success">Paid</Badge>
                ) : (
                  <Badge variant={invoice.overdue ? 'destructive' : 'warning'}>
                    {invoice.overdue ? 'Overdue' : 'Issued'}
                  </Badge>
                )}
              </TableCell>
              <TableCell className="flex gap-1">
                {invoice.status !== 'PAID' && (
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={updateInvoice.isPending}
                    onClick={() => markPaid(invoice)}
                  >
                    Mark paid
                  </Button>
                )}
                {invoice.corporateProfile.invoiceSuspended && (
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={updateInvoice.isPending}
                    onClick={() => clearSuspension(invoice)}
                  >
                    Clear suspension
                  </Button>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
};
