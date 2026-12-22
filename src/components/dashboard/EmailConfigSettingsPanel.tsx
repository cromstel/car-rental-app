'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Loader2, Save, Mail, Send, ShieldCheck, Server, CheckCircle2 } from 'lucide-react';

type EmailSettings = {
  emailProviderEnabled: boolean;
  smtpHost: string;
  smtpPort: number;
  smtpUser: string;
  smtpPassword: string;
  smtpSenderEmail: string;
  smtpTlsEnabled: boolean;
};

export const EmailConfigSettingsPanel = () => {
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState<EmailSettings>({
    emailProviderEnabled: true,
    smtpHost: '',
    smtpPort: 587,
    smtpUser: '',
    smtpPassword: '',
    smtpSenderEmail: 'support@citcarrentals.com',
    smtpTlsEnabled: true,
  });
  const [testRecipient, setTestRecipient] = useState('');
  const [testing, setTesting] = useState(false);
  const [initialized, setInitialized] = useState(false);

  const { isLoading } = useQuery({
    queryKey: ['site-settings'],
    queryFn: async () => {
      const res = await fetch('/api/settings');
      if (!res.ok) throw new Error('Failed to fetch email settings');
      const data = (await res.json()) as { settings: EmailSettings };
      if (!initialized) {
        setFormData({
          emailProviderEnabled: data.settings.emailProviderEnabled ?? true,
          smtpHost: data.settings.smtpHost || '',
          smtpPort: data.settings.smtpPort || 587,
          smtpUser: data.settings.smtpUser || '',
          smtpPassword: data.settings.smtpPassword || '',
          smtpSenderEmail: data.settings.smtpSenderEmail || 'support@citcarrentals.com',
          smtpTlsEnabled: data.settings.smtpTlsEnabled ?? true,
        });
        setInitialized(true);
      }
      return data.settings;
    },
  });

  const mutation = useMutation({
    mutationFn: async (updated: EmailSettings) => {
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
      if (!res.ok) throw new Error('Failed to update email configuration');
      return res.json() as Promise<{ settings: EmailSettings }>;
    },
    onSuccess: () => {
      toast.success('Email configuration updated successfully');
      queryClient.invalidateQueries({ queryKey: ['site-settings'] });
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : 'Failed to update email settings');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    mutation.mutate(formData);
  };

  const handleTestDispatch = async () => {
    if (!testRecipient) {
      toast.error('Please enter a recipient email address for testing');
      return;
    }
    setTesting(true);
    try {
      const res = await fetch('/api/settings/email-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipient: testRecipient,
          ...formData,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to dispatch test email');
      toast.success(data.message || 'Test email dispatched successfully');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Test dispatch failed');
    } finally {
      setTesting(false);
    }
  };

  if (isLoading && !initialized) {
    return (
      <div className="flex justify-center p-12">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Server className="w-5 h-5 text-primary" /> SMTP Transport & Sender Configuration
            </CardTitle>
            <CardDescription>
              Configure outbound SMTP server host, authentication credentials, sender address, and
              TLS encryption for transactional emails (PRD §6).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center space-x-3 pb-2 border-b border-border">
              <Checkbox
                id="email-provider-enabled"
                checked={formData.emailProviderEnabled}
                onCheckedChange={(checked) =>
                  setFormData({ ...formData, emailProviderEnabled: Boolean(checked) })
                }
              />
              <label
                htmlFor="email-provider-enabled"
                className="text-sm font-semibold text-foreground cursor-pointer"
              >
                Enable Transactional Email Dispatcher Service
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="space-y-2 md:col-span-2">
                <label htmlFor="smtp-host" className="text-sm font-medium text-foreground">
                  SMTP Host Server
                </label>
                <Input
                  id="smtp-host"
                  value={formData.smtpHost}
                  onChange={(e) => setFormData({ ...formData, smtpHost: e.target.value })}
                  placeholder="smtp.sendgrid.net or smtp.mailgun.org"
                  required={formData.emailProviderEnabled}
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="smtp-port" className="text-sm font-medium text-foreground">
                  SMTP Port
                </label>
                <Input
                  id="smtp-port"
                  type="number"
                  value={formData.smtpPort}
                  onChange={(e) =>
                    setFormData({ ...formData, smtpPort: parseInt(e.target.value) || 587 })
                  }
                  placeholder="587"
                  required={formData.emailProviderEnabled}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label htmlFor="smtp-user" className="text-sm font-medium text-foreground">
                  SMTP Username / API Key Identifier
                </label>
                <Input
                  id="smtp-user"
                  value={formData.smtpUser}
                  onChange={(e) => setFormData({ ...formData, smtpUser: e.target.value })}
                  placeholder="apikey or username@domain.com"
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="smtp-password" className="text-sm font-medium text-foreground">
                  SMTP Password / Secret
                </label>
                <Input
                  id="smtp-password"
                  type="password"
                  value={formData.smtpPassword}
                  onChange={(e) => setFormData({ ...formData, smtpPassword: e.target.value })}
                  placeholder="••••••••••••••••"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label htmlFor="smtp-sender" className="text-sm font-medium text-foreground">
                  Default Sender Email Address
                </label>
                <Input
                  id="smtp-sender"
                  type="email"
                  value={formData.smtpSenderEmail}
                  onChange={(e) => setFormData({ ...formData, smtpSenderEmail: e.target.value })}
                  placeholder="support@citcarrentals.com"
                  required={formData.emailProviderEnabled}
                />
                <p className="text-xs text-muted-foreground">
                  Appears as the &quot;From&quot; address on booking confirmations, receipts, and
                  OTP verification emails.
                </p>
              </div>

              <div className="flex items-center space-x-3 pt-6">
                <Checkbox
                  id="smtp-tls"
                  checked={formData.smtpTlsEnabled}
                  onCheckedChange={(checked) =>
                    setFormData({ ...formData, smtpTlsEnabled: Boolean(checked) })
                  }
                />
                <label
                  htmlFor="smtp-tls"
                  className="text-sm font-medium text-foreground cursor-pointer"
                >
                  Require STARTTLS / SSL Secure Connection
                </label>
              </div>
            </div>

            <div className="rounded-xl border border-border/60 bg-muted/30 p-4 space-y-2 text-sm">
              <div className="flex items-center gap-2 font-medium text-foreground">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>Transactional Email Templates</span>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                CIT Car Rentals automatically renders and dispatches branded templates for Booking
                Confirmations, Payment Receipts, Account Verification (OTP), and Corporate Invoices.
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
                    <Save className="w-4 h-4 mr-2" /> Save Email Configuration
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>

      {/* Test Template Dispatch Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Mail className="w-5 h-5 text-purple-600" /> Test Template Dispatch
          </CardTitle>
          <CardDescription>
            Verify your SMTP connection and template rendering engine by sending a live test
            dispatch to any email address.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1">
              <Input
                type="email"
                value={testRecipient}
                onChange={(e) => setTestRecipient(e.target.value)}
                placeholder="Enter recipient email (e.g. admin@citcarrentals.com)"
              />
            </div>
            <Button
              type="button"
              onClick={handleTestDispatch}
              disabled={testing || !testRecipient}
              variant="outline"
              className="gap-2 shrink-0 border-primary/40 text-primary hover:bg-primary/10"
            >
              {testing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Dispatching Test...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" /> Send Test Email
                </>
              )}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            Test dispatches include sample booking receipt markup and TLS handshake verification.
          </p>
        </CardContent>
      </Card>
    </div>
  );
};
