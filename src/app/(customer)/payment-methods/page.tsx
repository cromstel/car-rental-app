'use client';

import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { LogoIcon } from '@/components/ui/LogoIcon';
import { Badge } from '@/components/ui/badge';
import {
  Loader2,
  CreditCard,
  Smartphone,
  Shield,
  ArrowLeft,
  Trash2,
  Plus,
  CheckCircle,
} from 'lucide-react';
import { usePaymentMethods } from '@/hooks/usePaymentMethods';

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  CARD: 'Credit/Debit Card',
  MOMO: 'Mobile Money',
  CASH: 'Cash at Pickup',
  INVOICE: 'Corporate Invoice',
};

const PaymentMethodsPage = () => {
  const [showAddCard, setShowAddCard] = useState(false);
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvc, setCardCvc] = useState('');
  const [cardName, setCardName] = useState('');

  const { data, isLoading, error, refetch } = usePaymentMethods();

  if (isLoading && !data) {
    return (
      <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-2xl flex-col items-center px-4 py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="mt-4 text-muted-foreground">Loading payment methods…</p>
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

  const handleAddCard = async () => {
    // This would integrate with Paystack's tokenization in a real implementation
    // For now, show a placeholder
    toast.info("Card saving would use Paystack's secure tokenization. Not yet implemented.");
    setShowAddCard(false);
  };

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
      <div className="flex items-center justify-between">
        <Link
          href="/bookings"
          className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to bookings
        </Link>
        <LogoIcon size={32} />
      </div>

      <header className="text-center">
        <h1 className="font-display text-3xl font-semibold">Payment Methods</h1>
        <p className="mt-2 text-muted-foreground">
          Manage your saved payment methods for faster checkout
        </p>
      </header>

      {/* Saved Cards */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="h-5 w-5" />
            Saved Cards
          </CardTitle>
          <Button size="sm" variant="outline" onClick={() => setShowAddCard(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Add Card
          </Button>
        </CardHeader>
        <CardContent>
          {paymentMethods.cards.length === 0 ? (
            <div className="py-8 text-center">
              <CreditCard className="h-12 w-12 mx-auto text-muted-foreground/30" />
              <p className="mt-4 font-medium">No saved cards</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Save a card for faster checkout on future bookings
              </p>
              <Button className="mt-4" variant="outline" onClick={() => setShowAddCard(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Add Your First Card
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {paymentMethods.cards.map((card) => (
                <div
                  key={card.id}
                  className="flex items-center justify-between rounded-lg border border-border bg-card p-4"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <CreditCard className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="font-medium">
                        {card.brand} ending in {card.last4}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        Expires {card.expMonth}/{card.expYear} · {card.name || 'No name'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {card.isDefault && (
                      <Badge variant="secondary" className="gap-1">
                        <CheckCircle className="h-3 w-3" />
                        Default
                      </Badge>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDeleteMethod(card.id)}
                      disabled={card.isDefault}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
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
                Processed securely via Paystack. We never see your full card details.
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

      {/* Add Card Dialog */}
      {showAddCard && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle>Add New Card</CardTitle>
              <p className="text-sm text-muted-foreground">
                Card details are tokenized securely via Paystack. We only store the last 4 digits.
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="card-name">Name on Card</Label>
                <Input
                  id="card-name"
                  placeholder="John Doe"
                  value={cardName}
                  onChange={(e) => setCardName(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="card-number">Card Number</Label>
                <Input
                  id="card-number"
                  placeholder="4242 4242 4242 4242"
                  value={cardNumber}
                  onChange={(e) =>
                    setCardNumber(
                      e.target.value
                        .replace(/\s/g, '')
                        .replace(/(\d{4})/g, '$1 ')
                        .trim(),
                    )
                  }
                  maxLength={19}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="card-expiry">Expiry (MM/YY)</Label>
                  <Input
                    id="card-expiry"
                    placeholder="12/28"
                    value={cardExpiry}
                    onChange={(e) =>
                      setCardExpiry(
                        e.target.value
                          .replace(/\D/g, '')
                          .replace(/(\d{2})/, '$1/')
                          .slice(0, 5),
                      )
                    }
                    maxLength={5}
                  />
                </div>
                <div>
                  <Label htmlFor="card-cvc">CVC</Label>
                  <Input
                    id="card-cvc"
                    type="password"
                    placeholder="123"
                    value={cardCvc}
                    onChange={(e) => setCardCvc(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    maxLength={4}
                  />
                </div>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={() => setShowAddCard(false)}>
                  Cancel
                </Button>
                <Button
                  className="flex-1"
                  onClick={handleAddCard}
                  disabled={cardNumber.length < 19 || cardExpiry.length < 5 || cardCvc.length < 3}
                >
                  Save Card
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </main>
  );
};

export default PaymentMethodsPage;
