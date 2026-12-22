'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Loader2,
  Save,
  Globe,
  MessageSquare,
  Phone,
  Mail,
  Shield,
  Bell,
  Users,
  Cpu,
  Settings2,
} from 'lucide-react';

type SiteSettings = {
  facebookUrl: string;
  instagramUrl: string;
  whatsappNumber: string;
  whatsappMessage: string;
  supportPhone: string;
  supportEmail: string;
  aiModel: string;
  aiProvider: string;
  aiSystemGuardrails: string;
  ceoPhotoUrl: string;
  ceoName: string;
  ceoRole: string;
  ctoPhotoUrl: string;
  ctoName: string;
  ctoRole: string;
  fleetHeadPhotoUrl: string;
  fleetHeadName: string;
  fleetHeadRole: string;
  customerSuccessPhotoUrl: string | null;
  customerSuccessName: string | null;
  customerSuccessRole: string | null;
  appName: string;
  appLogoLight: string;
  appLogoDark: string;
  appLogoWhite: string;
  primaryCurrency: string;
  siteTagline: string;
  timezone: string;
  paystackWebhookSecret: string;
  smsProviderEnabled: boolean;
  emailProviderEnabled: boolean;
  staffMfaEnforced: boolean;
  sessionTimeoutMinutes: number;
  turnstileEnabled: boolean;
};

export const AdminSettingsHub = () => {
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState<SiteSettings>({
    facebookUrl: '',
    instagramUrl: '',
    whatsappNumber: '',
    whatsappMessage: '',
    supportPhone: '',
    supportEmail: '',
    aiModel: 'deepseek/deepseek-r1:free',
    aiProvider: 'openrouter',
    aiSystemGuardrails: '',
    ceoPhotoUrl: '/assets/teams/kwame-mensah.webp',
    ceoName: 'Kwame Mensah',
    ceoRole: 'Chief Executive Officer',
    ctoPhotoUrl: '/assets/teams/abena-serwaa.webp',
    ctoName: 'Dr. Abena Serwaa',
    ctoRole: 'Chief Technology Officer',
    fleetHeadPhotoUrl: '/assets/teams/kofi-boateng.webp',
    fleetHeadName: 'Kofi Boateng',
    fleetHeadRole: 'Head of Fleet & Safety Operations',
    customerSuccessPhotoUrl: '/assets/teams/ama-afriyie.webp',
    customerSuccessName: 'Ama Afriyie',
    customerSuccessRole: 'Head of Customer Success',
    appName: 'CIT Car Rentals',
    appLogoLight: '/assets/logo-light.svg',
    appLogoDark: '/assets/logo-dark.svg',
    appLogoWhite: '/assets/logo-white.svg',
    primaryCurrency: 'GHS',
    siteTagline: 'Premium Fleet & Car Rental Services across Ghana',
    timezone: 'Africa/Accra',
    paystackWebhookSecret: '',
    smsProviderEnabled: true,
    emailProviderEnabled: true,
    staffMfaEnforced: false,
    sessionTimeoutMinutes: 60,
    turnstileEnabled: true,
  });
  const [initialized, setInitialized] = useState(false);

  const { isLoading } = useQuery({
    queryKey: ['site-settings'],
    queryFn: async () => {
      const res = await fetch('/api/settings');
      if (!res.ok) throw new Error('Failed to fetch site settings');
      const data = (await res.json()) as { settings: SiteSettings };
      if (!initialized) {
        setFormData(data.settings);
        setInitialized(true);
      }
      return data.settings;
    },
  });

  const mutation = useMutation({
    mutationFn: async (updated: SiteSettings) => {
      const res = await fetch('/api/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updated),
      });
      if (!res.ok) throw new Error('Failed to update site settings');
      return res.json() as Promise<{ settings: SiteSettings }>;
    },
    onSuccess: () => {
      toast.success('Administration settings updated successfully');
      queryClient.invalidateQueries({ queryKey: ['site-settings'] });
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : 'Failed to update settings');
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
      <Tabs defaultValue="general" className="w-full">
        <TabsList className="grid grid-cols-2 md:grid-cols-5 h-auto p-1 gap-1 bg-muted">
          <TabsTrigger value="general" className="gap-1.5 py-2">
            <Settings2 className="w-4 h-4" /> General & Branding
          </TabsTrigger>
          <TabsTrigger value="social" className="gap-1.5 py-2">
            <MessageSquare className="w-4 h-4" /> Social & Contact
          </TabsTrigger>
          <TabsTrigger value="leadership" className="gap-1.5 py-2">
            <Users className="w-4 h-4" /> Our Team & Management
          </TabsTrigger>
          <TabsTrigger value="notifications" className="gap-1.5 py-2">
            <Bell className="w-4 h-4" /> Notifications & Webhooks
          </TabsTrigger>
          <TabsTrigger value="security" className="gap-1.5 py-2">
            <Shield className="w-4 h-4" /> Security & MFA
          </TabsTrigger>
        </TabsList>

        {/* 1. GENERAL & BRANDING SETTINGS */}
        <TabsContent value="general" className="space-y-6 mt-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Settings2 className="w-5 h-5 text-primary" /> General & Branding Settings
              </CardTitle>
              <CardDescription>
                Configure platform title, brand logo URLs, default currency, tagline, and regional
                time zone.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label htmlFor="app-name" className="text-sm font-medium text-foreground">
                    Application Name
                  </label>
                  <Input
                    id="app-name"
                    value={formData.appName}
                    onChange={(e) => setFormData({ ...formData, appName: e.target.value })}
                    placeholder="CIT Car Rentals"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="primary-currency" className="text-sm font-medium text-foreground">
                    Primary Currency
                  </label>
                  <select
                    id="primary-currency"
                    value={formData.primaryCurrency}
                    onChange={(e) => setFormData({ ...formData, primaryCurrency: e.target.value })}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  >
                    <option value="GHS">GHS (Ghanaian Cedi)</option>
                    <option value="USD">USD (US Dollar)</option>
                    <option value="EUR">EUR (Euro)</option>
                    <option value="GBP">GBP (British Pound)</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <label htmlFor="site-tagline" className="text-sm font-medium text-foreground">
                  Site Tagline / Subtitle
                </label>
                <Input
                  id="site-tagline"
                  value={formData.siteTagline}
                  onChange={(e) => setFormData({ ...formData, siteTagline: e.target.value })}
                  placeholder="Premium Fleet & Car Rental Services across Ghana"
                  required
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="timezone" className="text-sm font-medium text-foreground">
                  Default Timezone
                </label>
                <select
                  id="timezone"
                  value={formData.timezone}
                  onChange={(e) => setFormData({ ...formData, timezone: e.target.value })}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  <option value="Africa/Accra">Africa/Accra (GMT)</option>
                  <option value="Africa/Lagos">Africa/Lagos (GMT+1)</option>
                  <option value="UTC">UTC</option>
                  <option value="America/New_York">America/New_York (EST)</option>
                </select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-border">
                <div className="space-y-2">
                  <label htmlFor="logo-light" className="text-sm font-medium text-foreground">
                    Light Theme Logo URL
                  </label>
                  <Input
                    id="logo-light"
                    value={formData.appLogoLight}
                    onChange={(e) => setFormData({ ...formData, appLogoLight: e.target.value })}
                    placeholder="/assets/logo-light.svg"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="logo-dark" className="text-sm font-medium text-foreground">
                    Dark Theme Logo URL
                  </label>
                  <Input
                    id="logo-dark"
                    value={formData.appLogoDark}
                    onChange={(e) => setFormData({ ...formData, appLogoDark: e.target.value })}
                    placeholder="/assets/logo-dark.svg"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="logo-white" className="text-sm font-medium text-foreground">
                    White / Footer Logo URL
                  </label>
                  <Input
                    id="logo-white"
                    value={formData.appLogoWhite}
                    onChange={(e) => setFormData({ ...formData, appLogoWhite: e.target.value })}
                    placeholder="/assets/logo-white.svg"
                    required
                  />
                </div>
              </div>

              <div className="flex justify-start pt-4">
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
                      <Save className="w-4 h-4 mr-2" /> Save
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 2. SOCIAL & CONTACT SETTINGS */}
        <TabsContent value="social" className="space-y-6 mt-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-emerald-600" /> Social Links & Support
                Channels
              </CardTitle>
              <CardDescription>
                Configure Facebook, Instagram, WhatsApp click-to-chat channels, and official support
                contacts.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label htmlFor="facebook-url" className="text-sm font-medium text-foreground">
                    Facebook URL
                  </label>
                  <Input
                    id="facebook-url"
                    value={formData.facebookUrl}
                    onChange={(e) => setFormData({ ...formData, facebookUrl: e.target.value })}
                    placeholder="https://facebook.com/citcarrentals"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="instagram-url" className="text-sm font-medium text-foreground">
                    Instagram URL
                  </label>
                  <Input
                    id="instagram-url"
                    value={formData.instagramUrl}
                    onChange={(e) => setFormData({ ...formData, instagramUrl: e.target.value })}
                    placeholder="https://instagram.com/citcarrentals"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label htmlFor="whatsapp-number" className="text-sm font-medium text-foreground">
                    WhatsApp Number (+233...)
                  </label>
                  <Input
                    id="whatsapp-number"
                    value={formData.whatsappNumber}
                    onChange={(e) => setFormData({ ...formData, whatsappNumber: e.target.value })}
                    placeholder="+233302000000"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="whatsapp-message" className="text-sm font-medium text-foreground">
                    Default WhatsApp Greeting Message
                  </label>
                  <Input
                    id="whatsapp-message"
                    value={formData.whatsappMessage}
                    onChange={(e) => setFormData({ ...formData, whatsappMessage: e.target.value })}
                    placeholder="Hello CIT Car Rentals, I would like to inquire about..."
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-border">
                <div className="space-y-2">
                  <label
                    htmlFor="support-phone"
                    className="text-sm font-medium text-foreground flex items-center gap-1.5"
                  >
                    <Phone className="w-4 h-4 text-blue-600" /> Support Phone Number
                  </label>
                  <Input
                    id="support-phone"
                    value={formData.supportPhone}
                    onChange={(e) => setFormData({ ...formData, supportPhone: e.target.value })}
                    placeholder="+233 (0) 30 200 0000"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label
                    htmlFor="support-email"
                    className="text-sm font-medium text-foreground flex items-center gap-1.5"
                  >
                    <Mail className="w-4 h-4 text-purple-600" /> Support Email
                  </label>
                  <Input
                    id="support-email"
                    type="email"
                    value={formData.supportEmail}
                    onChange={(e) => setFormData({ ...formData, supportEmail: e.target.value })}
                    placeholder="support@citcarrentals.com"
                    required
                  />
                </div>
              </div>

              <div className="flex justify-start pt-4">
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
                      <Save className="w-4 h-4 mr-2" /> Save
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 4. LEADERSHIP TEAM PHOTOS */}
        <TabsContent value="leadership" className="space-y-6 mt-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="w-5 h-5 text-gold" /> Our Team & Management
              </CardTitle>
              <CardDescription>
                Manage the profile picture assets and information for executive team and management
                members shown on the About Us page and public portal.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {/* CEO */}
                <div className="space-y-4 p-5 rounded-2xl border border-border bg-card">
                  <h3 className="font-semibold text-sm text-primary flex items-center gap-2">
                    Member 1 (CEO)
                  </h3>
                  <div className="space-y-2">
                    <label htmlFor="ceo-name" className="text-xs font-medium text-foreground">
                      Name
                    </label>
                    <Input
                      id="ceo-name"
                      value={formData.ceoName}
                      onChange={(e) => setFormData({ ...formData, ceoName: e.target.value })}
                      placeholder="Kwame Mensah"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="ceo-role" className="text-xs font-medium text-foreground">
                      Role
                    </label>
                    <Input
                      id="ceo-role"
                      value={formData.ceoRole}
                      onChange={(e) => setFormData({ ...formData, ceoRole: e.target.value })}
                      placeholder="Chief Executive Officer"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="ceo-photo" className="text-xs font-medium text-foreground">
                      Photo URL
                    </label>
                    <Input
                      id="ceo-photo"
                      value={formData.ceoPhotoUrl}
                      onChange={(e) => setFormData({ ...formData, ceoPhotoUrl: e.target.value })}
                      placeholder="/assets/teams/kwame-mensah.webp"
                      required
                    />
                    {formData.ceoPhotoUrl && (
                      <div className="mt-2 relative w-16 h-16 rounded-full overflow-hidden border border-border">
                        <img
                          src={formData.ceoPhotoUrl}
                          alt="CEO"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* CTO */}
                <div className="space-y-4 p-5 rounded-2xl border border-border bg-card">
                  <h3 className="font-semibold text-sm text-primary flex items-center gap-2">
                    Member 2 (CTO)
                  </h3>
                  <div className="space-y-2">
                    <label htmlFor="cto-name" className="text-xs font-medium text-foreground">
                      Name
                    </label>
                    <Input
                      id="cto-name"
                      value={formData.ctoName}
                      onChange={(e) => setFormData({ ...formData, ctoName: e.target.value })}
                      placeholder="Dr. Abena Serwaa"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="cto-role" className="text-xs font-medium text-foreground">
                      Role
                    </label>
                    <Input
                      id="cto-role"
                      value={formData.ctoRole}
                      onChange={(e) => setFormData({ ...formData, ctoRole: e.target.value })}
                      placeholder="Chief Technology Officer"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="cto-photo" className="text-xs font-medium text-foreground">
                      Photo URL
                    </label>
                    <Input
                      id="cto-photo"
                      value={formData.ctoPhotoUrl}
                      onChange={(e) => setFormData({ ...formData, ctoPhotoUrl: e.target.value })}
                      placeholder="/assets/teams/abena-serwaa.webp"
                      required
                    />
                    {formData.ctoPhotoUrl && (
                      <div className="mt-2 relative w-16 h-16 rounded-full overflow-hidden border border-border">
                        <img
                          src={formData.ctoPhotoUrl}
                          alt="CTO"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* Fleet Head */}
                <div className="space-y-4 p-5 rounded-2xl border border-border bg-card">
                  <h3 className="font-semibold text-sm text-primary flex items-center gap-2">
                    Member 3 (Fleet Head)
                  </h3>
                  <div className="space-y-2">
                    <label htmlFor="fleet-name" className="text-xs font-medium text-foreground">
                      Name
                    </label>
                    <Input
                      id="fleet-name"
                      value={formData.fleetHeadName}
                      onChange={(e) => setFormData({ ...formData, fleetHeadName: e.target.value })}
                      placeholder="Kofi Boateng"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="fleet-role" className="text-xs font-medium text-foreground">
                      Role
                    </label>
                    <Input
                      id="fleet-role"
                      value={formData.fleetHeadRole}
                      onChange={(e) => setFormData({ ...formData, fleetHeadRole: e.target.value })}
                      placeholder="Head of Fleet & Safety Operations"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="fleet-photo" className="text-xs font-medium text-foreground">
                      Photo URL
                    </label>
                    <Input
                      id="fleet-photo"
                      value={formData.fleetHeadPhotoUrl}
                      onChange={(e) =>
                        setFormData({ ...formData, fleetHeadPhotoUrl: e.target.value })
                      }
                      placeholder="/assets/teams/kofi-boateng.webp"
                      required
                    />
                    {formData.fleetHeadPhotoUrl && (
                      <div className="mt-2 relative w-16 h-16 rounded-full overflow-hidden border border-border">
                        <img
                          src={formData.fleetHeadPhotoUrl}
                          alt="Fleet Head"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* Customer Success */}
                <div className="space-y-4 p-5 rounded-2xl border border-border bg-card">
                  <h3 className="font-semibold text-sm text-primary flex items-center gap-2">
                    Member 4 (Customer Success)
                  </h3>
                  <div className="space-y-2">
                    <label htmlFor="cs-name" className="text-xs font-medium text-foreground">
                      Name
                    </label>
                    <Input
                      id="cs-name"
                      value={formData.customerSuccessName || ''}
                      onChange={(e) =>
                        setFormData({ ...formData, customerSuccessName: e.target.value })
                      }
                      placeholder="Ama Afriyie"
                    />
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="cs-role" className="text-xs font-medium text-foreground">
                      Role
                    </label>
                    <Input
                      id="cs-role"
                      value={formData.customerSuccessRole || ''}
                      onChange={(e) =>
                        setFormData({ ...formData, customerSuccessRole: e.target.value })
                      }
                      placeholder="Head of Customer Success"
                    />
                  </div>
                  <div className="space-y-2">
                    <label
                      htmlFor="customer-success-photo"
                      className="text-xs font-medium text-foreground"
                    >
                      Photo URL
                    </label>
                    <Input
                      id="customer-success-photo"
                      value={formData.customerSuccessPhotoUrl || ''}
                      onChange={(e) =>
                        setFormData({ ...formData, customerSuccessPhotoUrl: e.target.value })
                      }
                      placeholder="/assets/teams/ama-afriyie.webp"
                    />
                    {formData.customerSuccessPhotoUrl && (
                      <div className="mt-2 relative w-16 h-16 rounded-full overflow-hidden border border-border">
                        <img
                          src={formData.customerSuccessPhotoUrl}
                          alt="Customer Success"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex justify-start pt-4">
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
                      <Save className="w-4 h-4 mr-2" /> Save
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 5. NOTIFICATIONS & WEBHOOKS */}
        <TabsContent value="notifications" className="space-y-6 mt-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Bell className="w-5 h-5 text-blue-600" /> Notifications & Webhooks Configuration
              </CardTitle>
              <CardDescription>
                Configure payment webhook secrets, SMS notification gateway status, and
                transactional email dispatch.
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
                  onChange={(e) =>
                    setFormData({ ...formData, paystackWebhookSecret: e.target.value })
                  }
                  placeholder="sk_live_..."
                />
                <p className="text-xs text-muted-foreground">
                  Used to verify incoming webhook signatures from Paystack for automated payment
                  confirmation.
                </p>
              </div>

              <div className="space-y-4 pt-4 border-t border-border">
                <div className="flex items-center space-x-3">
                  <Checkbox
                    id="sms-enabled"
                    checked={formData.smsProviderEnabled}
                    onCheckedChange={(checked) =>
                      setFormData({ ...formData, smsProviderEnabled: Boolean(checked) })
                    }
                  />
                  <label
                    htmlFor="sms-enabled"
                    className="text-sm font-medium text-foreground cursor-pointer"
                  >
                    Enable SMS Notification Provider (OTP, Booking Alerts)
                  </label>
                </div>

                <div className="flex items-center space-x-3">
                  <Checkbox
                    id="email-enabled"
                    checked={formData.emailProviderEnabled}
                    onCheckedChange={(checked) =>
                      setFormData({ ...formData, emailProviderEnabled: Boolean(checked) })
                    }
                  />
                  <label
                    htmlFor="email-enabled"
                    className="text-sm font-medium text-foreground cursor-pointer"
                  >
                    Enable Transactional Email Provider (Receipts, Confirmations)
                  </label>
                </div>
              </div>

              <div className="flex justify-start pt-4">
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
                      <Save className="w-4 h-4 mr-2" /> Save
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 6. SECURITY & MFA POLICIES */}
        <TabsContent value="security" className="space-y-6 mt-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="w-5 h-5 text-destructive" /> Security & MFA Policies
              </CardTitle>
              <CardDescription>
                Configure staff mandatory Multi-Factor Authentication, session inactivity timeouts,
                and Cloudflare Turnstile protection.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                <div className="flex items-center space-x-3">
                  <Checkbox
                    id="staff-mfa"
                    checked={formData.staffMfaEnforced}
                    onCheckedChange={(checked) =>
                      setFormData({ ...formData, staffMfaEnforced: Boolean(checked) })
                    }
                  />
                  <label
                    htmlFor="staff-mfa"
                    className="text-sm font-medium text-foreground cursor-pointer"
                  >
                    Enforce Mandatory MFA for All Staff and Administrators
                  </label>
                </div>

                <div className="flex items-center space-x-3">
                  <Checkbox
                    id="turnstile-enabled"
                    checked={formData.turnstileEnabled}
                    onCheckedChange={(checked) =>
                      setFormData({ ...formData, turnstileEnabled: Boolean(checked) })
                    }
                  />
                  <label
                    htmlFor="turnstile-enabled"
                    className="text-sm font-medium text-foreground cursor-pointer"
                  >
                    Enable Cloudflare Turnstile CAPTCHA on Registration and Login
                  </label>
                </div>
              </div>

              <div className="space-y-2 pt-4 border-t border-border">
                <label htmlFor="session-timeout" className="text-sm font-medium text-foreground">
                  Staff Session Inactivity Timeout (Minutes)
                </label>
                <Input
                  id="session-timeout"
                  type="number"
                  min={5}
                  max={1440}
                  value={formData.sessionTimeoutMinutes}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      sessionTimeoutMinutes: parseInt(e.target.value) || 60,
                    })
                  }
                  required
                />
                <p className="text-xs text-muted-foreground">
                  Automatically sign out staff members after the specified period of inactivity.
                </p>
              </div>

              <div className="flex justify-start pt-4">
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
                      <Save className="w-4 h-4 mr-2" /> Save
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </form>
  );
};
