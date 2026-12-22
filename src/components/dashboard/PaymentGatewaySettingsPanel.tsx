'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, Save, CreditCard, ShieldCheck } from 'lucide-react';

type GatewaySettings = {
  paystackWebhookSecret: string;
  primaryCurrency: string;
};

export const PaymentGatewaySettingsPanel = () => {
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState<GatewaySettings>({
    paystackWebhookSecret: '',
    primaryCurrency: 'GHS',
  });
  const [initialized, setInitialized] = useState(false);

  const { isLoading } = useQuery({
    queryKey: ['site-settings'],
    queryFn: async () => {
      const res = await fetch('/api/settings');
      if (!res.ok) throw new Error('Failed to fetch gateway settings');
      const data = (await res.json()) as { settings: GatewaySettings };
      if (!initialized) {
        setFormData({
          paystackWebhookSecret: data.settings.paystackWebhookSecret || '',
          primaryCurrency: data.settings.primaryCurrency || 'GHS',
        });
        setInitialized(true);
      }
      return data.settings;
    },
  });

  const mutation = useMutation({
    mutationFn: async (updated: GatewaySettings) => {
      // Fetch full settings first so we merge correctly
      const getRes = await fetch('/api/settings');
      if (!getRes.ok) throw new Error('Failed to fetch current settings');
      const currentData = await getRes.json();

      const res = await fetch('/api/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...currentData.settings,
          ...updated,
        }),
      });
      if (!res.ok) throw new Error('Failed to update payment gateway settings');
      return res.json() as Promise<{ settings: GatewaySettings }>;
    },
    onSuccess: () => {
      toast.success('Payment gateway configuration updated successfully');
      queryClient.invalidateQueries({ queryKey: ['site-settings'] });
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : 'Failed to update gateway settings');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    mutation.mutate(formData);
  };

  if (isLoading && !initialized) {
    return (
      <div className="flex justify-center p-12">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-primary" /> Paystack & Mobile Money Gateway
            Configuration
          </CardTitle>
          <CardDescription>
            Configure secure webhook HMAC signing secrets, primary billing currency, and payment
            gateway routing for CIT Car Rentals (PRD §6.6).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <label htmlFor="paystack-secret" className="text-sm font-medium text-foreground">
              Paystack Webhook Secret (HMAC)
            </label>
            <Input
              id="paystack-secret"
              type="password"
              value={formData.paystackWebhookSecret}
              onChange={(e) => setFormData({ ...formData, paystackWebhookSecret: e.target.value })}
              placeholder="sk_live_..."
            />
            <p className="text-xs text-muted-foreground">
              Required for verifying incoming webhook signatures from Paystack. Unset webhook
              secrets cause automated payments to remain pending by design.
            </p>
          </div>

          <div className="space-y-2">
            <label htmlFor="primary-currency" className="text-sm font-medium text-foreground">
              Primary Gateway Settlement Currency
            </label>
            <select
              id="primary-currency"
              value={formData.primaryCurrency}
              onChange={(e) => setFormData({ ...formData, primaryCurrency: e.target.value })}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <option value="GHS">GHS (Ghanaian Cedi — Primary)</option>
              <option value="USD">USD (US Dollar)</option>
              <option value="EUR">EUR (Euro)</option>
              <option value="GBP">GBP (British Pound)</option>
            </select>
            <p className="text-xs text-muted-foreground">
              Default currency used for Paystack card and Mobile Money transactions.
            </p>
          </div>

          <div className="rounded-xl border border-border/60 bg-muted/30 p-4 space-y-2 text-sm">
            <div className="flex items-center gap-2 font-medium text-foreground">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>Security & Compliance Note</span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              CIT Car Rentals never stores raw card numbers, CVVs, or expiration dates on server
              disks. All payment card transactions are securely tokenized and processed via
              Paystack&rsquo;s hosted checkout.
            </p>
          </div>

          <div className="flex justify-end pt-4">
            <Button
              type="submit"
              disabled={mutation.isPending}
              className="bg-primary text-primary-foreground hover:bg-primary/90 font-semibold"
            >
              {mutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Saving...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4 mr-2" /> Save Gateway Settings
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    </form>
  );
};
