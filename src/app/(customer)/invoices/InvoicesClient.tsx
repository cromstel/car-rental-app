'use client';

import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { LogoIcon } from '@/components/ui/LogoIcon';
import {
  Loader2,
  FileText,
  Calendar,
  AlertTriangle,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useMyInvoices } from '@/hooks/useMyInvoices';
import { InvoiceLineItems } from '@/components/invoices/InvoiceLineItems';
import { ghs, shortDate } from '@/lib/format';

const INVOICE_STATUS_VARIANT: Record<
  string,
  'success' | 'warning' | 'destructive' | 'default' | 'secondary'
> = {
  ISSUED: 'default',
  PAID: 'success',
  OVERDUE: 'destructive',
  CANCELLED: 'secondary',
  DRAFT: 'warning',
};

const InvoicesClient = () => {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const { data, isLoading, error, refetch } = useMyInvoices({ page, pageSize });

  if (isLoading && !data) {
    return (
      <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-3xl flex-col items-center px-4 py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="mt-4 text-muted-foreground">Loading your invoices...</p>
      </main>
    );
  }

  if (error) {
    return (
      <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-3xl flex-col items-center px-4 py-12">
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-6 text-center">
          <p className="text-destructive">
            {error instanceof Error ? error.message : 'Could not load invoices'}
          </p>
          <Button onClick={() => refetch()} className="mt-4">
            Try again
          </Button>
        </div>
      </main>
    );
  }

  const { invoices, total } = data!;

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-10">
      {/* Header */}
      <header className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary/15 via-primary/5 to-card border border-primary/20 p-8 shadow-sm text-center">
        <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-primary/10 blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col items-center gap-3">
          <div className="inline-flex items-center justify-center h-12 w-12 rounded-full bg-primary/20 text-primary shadow-xs">
            <FileText className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-display text-3xl font-bold tracking-tight">Corporate Invoices</h1>
            <p className="mt-1.5 text-sm text-muted-foreground max-w-md mx-auto">
              Track corporate and direct-billed invoices, review payment terms, due dates, and line
              items.
            </p>
          </div>
        </div>
      </header>

      {invoices.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <FileText className="h-12 w-12 mx-auto text-muted-foreground/30" />
            <p className="mt-4 font-medium">No invoices yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Invoices appear here when you book as a corporate account or when staff issue an
              invoice for your booking.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {invoices.map((invoice) => {
            const isOverdue = invoice.status === 'ISSUED' && new Date(invoice.dueDate) < new Date();
            const status = isOverdue ? 'OVERDUE' : invoice.status;

            return (
              <Card
                key={invoice.id}
                className={`transition-all ${
                  status === 'OVERDUE' ? 'border-destructive/30 bg-destructive/5' : ''
                }`}
              >
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-3">
                        <FileText className="h-5 w-5 text-muted-foreground" />
                        <span className="font-mono text-sm text-muted-foreground">
                          {invoice.id.slice(0, 8)}
                        </span>
                        <Badge
                          variant={INVOICE_STATUS_VARIANT[status] ?? 'default'}
                          className="text-xs"
                        >
                          {status}
                        </Badge>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Calendar className="h-4 w-4" />
                          Due: <span className="font-medium">{shortDate(invoice.dueDate)}</span>
                        </span>
                        <span>
                          Issued:{' '}
                          <span className="font-medium">{shortDate(invoice.createdAt)}</span>
                        </span>
                        {invoice.corporateProfile && (
                          <span>{invoice.corporateProfile.companyName}</span>
                        )}
                      </div>
                      {isOverdue && (
                        <div className="mt-2 flex items-center gap-2 text-sm text-destructive">
                          <AlertTriangle className="h-4 w-4" />
                          <span>Overdue — payment required to avoid account suspension</span>
                        </div>
                      )}
                    </div>
                    <div className="flex flex-col items-end gap-2 shrink-0">
                      <span className="font-display font-semibold text-lg">
                        {ghs(invoice.amountGhs)}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setExpandedId(expandedId === invoice.id ? null : invoice.id)}
                      >
                        {expandedId === invoice.id ? (
                          <ChevronUp className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                      </Button>
                    </div>
                  </div>

                  {expandedId === invoice.id && (
                    <div className="mt-4 pt-4 border-t border-border space-y-3">
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <p className="text-xs text-muted-foreground">Invoice ID</p>
                          <p className="font-mono text-sm">{invoice.id}</p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">Booking ID</p>
                          <p className="font-mono text-sm">{invoice.bookingId}</p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">Amount</p>
                          <p className="font-semibold">{ghs(invoice.amountGhs)}</p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">Status</p>
                          <Badge variant={INVOICE_STATUS_VARIANT[status] ?? 'default'}>
                            {status}
                          </Badge>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">Due Date</p>
                          <p className="font-medium">{shortDate(invoice.dueDate)}</p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">Issued</p>
                          <p className="font-medium">{shortDate(invoice.createdAt)}</p>
                        </div>
                      </div>
                      <InvoiceLineItems
                        lineItems={invoice.lineItems}
                        amountGhs={invoice.amountGhs}
                      />
                      {invoice.corporateProfile && (
                        <div className="rounded-lg bg-muted/50 p-3">
                          <p className="text-xs text-muted-foreground">Corporate Account</p>
                          <p className="font-medium">{invoice.corporateProfile.companyName}</p>
                          <p className="text-xs text-muted-foreground">
                            TIN: {invoice.corporateProfile.tin || 'Not provided'}
                          </p>
                        </div>
                      )}
                      {status === 'OVERDUE' && (
                        <Button
                          className="w-full"
                          variant="destructive"
                          onClick={() => toast.info('Contact CIT billing to arrange payment')}
                        >
                          Pay Now (Contact Billing)
                        </Button>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}

          {/* Pagination */}
          {total > pageSize && (
            <div className="flex items-center justify-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
              >
                Previous
              </Button>
              <span className="text-sm text-muted-foreground">
                Page {page} of {Math.ceil(total / pageSize)}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= Math.ceil(total / pageSize)}
                onClick={() => setPage(page + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </div>
      )}
    </main>
  );
};

export default InvoicesClient;
