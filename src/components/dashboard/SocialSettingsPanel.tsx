'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, Save, Globe, MessageSquare, Phone, Mail } from 'lucide-react';

type SiteSettings = {
  facebookUrl: string;
  instagramUrl: string;
  whatsappNumber: string;
  whatsappMessage: string;
  supportPhone: string;
  supportEmail: string;
  aiModel: string;
  aiProvider: string;
};

export const SocialSettingsPanel = () => {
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
      toast.success('Social & Contact settings updated successfully');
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
    <form onSubmit={handleSubmit} className="space-y-6 max-w-4xl">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="w-5 h-5 text-gold" /> Social Links & Contact Channels
          </CardTitle>
          <CardDescription>
            Configure the Facebook, Instagram, WhatsApp, and support channels shown across the
            floating widget and public website footer.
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
              <label
                htmlFor="whatsapp-number"
                className="text-sm font-medium text-foreground flex items-center gap-1.5"
              >
                <MessageSquare className="w-4 h-4 text-emerald-600" /> WhatsApp Number
                (International format)
              </label>
              <Input
                id="whatsapp-number"
                value={formData.whatsappNumber}
                onChange={(e) => setFormData({ ...formData, whatsappNumber: e.target.value })}
                placeholder="+233302000000"
                required
              />
              <p className="text-xs text-muted-foreground">
                Include country code without spaces or symbols (+ sign is OK).
              </p>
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

          <div className="flex justify-end pt-4">
            <Button
              type="submit"
              disabled={mutation.isPending}
              className="bg-gold text-ink hover:bg-gold/90 font-semibold"
            >
              {mutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Saving...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4 mr-2" /> Save Changes
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="w-5 h-5 text-accent" /> AI Support Agent Model & Provider Settings
          </CardTitle>
          <CardDescription>
            Configure active AI support models and providers to alternate when running out of tokens or testing new open-source models.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label htmlFor="ai-model" className="text-sm font-medium text-foreground">
                AI Model Identifier
              </label>
              <Input
                id="ai-model"
                value={formData.aiModel}
                onChange={(e) => setFormData({ ...formData, aiModel: e.target.value })}
                placeholder="deepseek/deepseek-r1:free"
                required
              />
              <p className="text-xs text-muted-foreground">
                e.g. deepseek/deepseek-r1:free, google/gemini-flash-1.5, meta-llama/llama-3.3-70b-instruct:free
              </p>
            </div>
            <div className="space-y-2">
              <label htmlFor="ai-provider" className="text-sm font-medium text-foreground">
                AI Provider / Gateway
              </label>
              <Input
                id="ai-provider"
                value={formData.aiProvider}
                onChange={(e) => setFormData({ ...formData, aiProvider: e.target.value })}
                placeholder="openrouter"
                required
              />
              <p className="text-xs text-muted-foreground">
                e.g. openrouter (with deepseek/deepseek-r1:free, google/gemini-flash-1.5, etc.), nvidia, openai-compatible
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </form>
  );
};
