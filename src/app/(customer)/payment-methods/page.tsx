'use client';

import Link from 'next/link';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { LogoIcon } from '@/components/ui/LogoIcon';
import {
  Loader2,
  CreditCard,
  Smartphone,
  Shield,
  ArrowLeft,
  ArrowRight,
  Trash2,
} from 'lucide-react';
import { usePaymentMethods } from '@/hooks/usePaymentMethods';

/**
 * Saved payment methods — PRD §6.6 / TODO-CHECKLIST.md §15.8.
 *
 * SECURITY: this page must never render an input for a raw card number,
 * expiry, or card security code. CIT has no saved-card feature — cards are
 * entered on Paystack's hosted checkout page at payment time (see
 * (customer)/bookings, which redirects to the authorizationUrl returned by
 * POST /api/payments). No card data is stored by this app at all, so the
 * page must not claim tokenization or "we only store the last 4 digits":
 * neither would be true.
 */
const PaymentMethodsPage = () => {
  const { data, isLoading, error, refetch } = usePaymentMethods();

  if (isLoading && !data) {
    return (
      <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-2xl flex-col items-center px-4 py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="mt-4 text-muted-foreground">Loading payment methods...</p>
      </main>
    );
  }

  if (error) {
    return (
      <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-2xl flex-col items-center px-4 py-12">
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-6 text-center">
          <p className="text-destructive">
            {error instanceof Error ? error.message : 'Could not load payment methods'}
          </p>
          <Button onClick={() => refetch()} className="mt-4">
            Try again
          </Button>
        </div>
      </main>
    );
  }

  const paymentMethods = data!;

  const handleDeleteMethod = async (methodId: string) => {
    try {
      const response = await fetch(`/api/payment-methods/${methodId}`, {
        method: 'DELETE',
      });
      if (!response.ok) throw new Error('Failed to delete payment method');
      toast.success('Payment method removed');
      refetch();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to remove payment method');
    }
  };

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-10">
      {/* Header */}
      <header className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary/15 via-primary/5 to-card border border-primary/20 p-8 shadow-sm text-center">
        <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-primary/10 blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col items-center gap-3">
          <div className="inline-flex items-center justify-center h-12 w-12 rounded-full bg-primary/20 text-primary shadow-xs">
            <CreditCard className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-display text-3xl font-bold tracking-tight">Payment Methods</h1>
            <p className="mt-1.5 text-sm text-muted-foreground max-w-md mx-auto">
              Mobile Money accounts saved for checkout. Card details are entered securely on
              Paystack when you pay.
            </p>
          </div>
        </div>
      </header>

      {/* Cards — CIT does not store card details; there is nothing to add here */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="h-5 w-5" />
            Cards
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="py-8 text-center">
            <CreditCard className="h-12 w-12 mx-auto text-muted-foreground/30" />
            <p className="mt-4 font-medium">No saved cards — by design</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
              CIT never stores card details. When you pay for a booking you are redirected to
              Paystack&rsquo;s secure hosted checkout and enter your card there. We never see or
              keep your full card number, expiry, or card security code.
            </p>
            <Button className="mt-4" variant="outline" asChild>
              <Link href="/bookings">
                Go to my bookings
                <ArrowRight className="h-4 w-4 ml-2" />
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Mobile Money */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Smartphone className="h-5 w-5" />
            Mobile Money Accounts
          </CardTitle>
        </CardHeader>
        <CardContent>
          {paymentMethods.momo.length === 0 ? (
            <div className="py-8 text-center">
              <Smartphone className="h-12 w-12 mx-auto text-muted-foreground/30" />
              <p className="mt-4 font-medium">No Mobile Money accounts saved</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Save MTN, AirtelTigo, or Telecel numbers for quick MoMo payments
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {paymentMethods.momo.map((momo) => (
                <div
                  key={momo.id}
                  className="flex items-center justify-between rounded-lg border border-border bg-card p-4"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-100 text-green-600">
                      <Smartphone className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="font-medium capitalize">{momo.provider} MoMo</p>
                      <p className="text-sm text-muted-foreground">•••• {momo.number.slice(-4)}</p>
                    </div>
                  </div>
                  <Button variant="ghost" size="icon" onClick={() => handleDeleteMethod(momo.id)}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Payment Info */}
      <Card className="border-primary/30 bg-primary/5">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-primary">
            <Shield className="h-5 w-5" />
            How payments work
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="flex items-start gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <CreditCard className="h-4 w-4" />
            </div>
            <div>
              <p className="font-medium">Card payments</p>
              <p className="text-muted-foreground">
                You enter your card on Paystack&rsquo;s secure hosted checkout page at payment time
                — never on this site. CIT never sees or stores your full card details.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Smartphone className="h-4 w-4" />
            </div>
            <div>
              <p className="font-medium">Mobile Money</p>
              <p className="text-muted-foreground">
                MTN MoMo, AirtelTigo Money, and Telecel Cash supported via Paystack.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Shield className="h-4 w-4" />
            </div>
            <div>
              <p className="font-medium">Cash at pickup</p>
              <p className="text-muted-foreground">
                Pay the driver/counter staff when you collect the vehicle. Deposit still required.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Shield className="h-4 w-4" />
            </div>
            <div>
              <p className="font-medium">Corporate Invoice</p>
              <p className="text-muted-foreground">
                Available only for approved corporate accounts. Billed on agreed payment terms.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </main>
  );
};

export default PaymentMethodsPage;
