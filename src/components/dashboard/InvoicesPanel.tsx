'use client';

import { Fragment, useState } from 'react';
import { toast } from 'sonner';
import { ChevronDown, ChevronUp } from 'lucide-react';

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
import { InvoiceLineItems } from '@/components/invoices/InvoiceLineItems';
import { useInvoices, useUpdateInvoice, type Invoice } from '@/hooks/useInvoices';
import { ghs, shortDate } from '@/lib/format';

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
  // Which invoice's breakdown is expanded — Finance/Billing Admin needs to
  // see the individual lines (each levy is remitted on its own) without
  // a separate screen for it.
  const [expandedId, setExpandedId] = useState<string | null>(null);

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
          {data?.invoices.map((invoice) => {
            const isExpanded = expandedId === invoice.id;
            return (
              <Fragment key={invoice.id}>
                <TableRow>
                  <TableCell className="font-medium">
                    {invoice.corporateProfile.companyName}
                  </TableCell>
                  <TableCell>{ghs(invoice.amountGhs)}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {shortDate(invoice.createdAt)}
                  </TableCell>
                  <TableCell className="text-sm">{shortDate(invoice.dueDate)}</TableCell>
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
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-expanded={isExpanded}
                      aria-label={isExpanded ? 'Hide breakdown' : 'Show breakdown'}
                      onClick={() => setExpandedId(isExpanded ? null : invoice.id)}
                    >
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </Button>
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
                {isExpanded && (
                  <TableRow>
                    <TableCell colSpan={6} className="bg-muted/20">
                      <InvoiceLineItems
                        lineItems={invoice.lineItems}
                        amountGhs={invoice.amountGhs}
                      />
                    </TableCell>
                  </TableRow>
                )}
              </Fragment>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
};
