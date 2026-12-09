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
  ceoPhotoUrl: string;
  ctoPhotoUrl: string;
  fleetHeadPhotoUrl: string;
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
    ceoPhotoUrl: '/assets/teams/kwame-mensah.webp',
    ctoPhotoUrl: '/assets/teams/abena-serwaa.webp',
    fleetHeadPhotoUrl: '/assets/teams/kofi-boateng.webp',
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
            Configure active AI support models and providers to alternate when running out of tokens or testing free-tier/open models.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label htmlFor="ai-provider" className="text-sm font-medium text-foreground">
                AI Provider / Gateway
              </label>
              <select
                id="ai-provider"
                value={formData.aiProvider}
                onChange={(e) => {
                  const provider = e.target.value;
                  let defaultModel = formData.aiModel;
                  if (provider === 'openrouter') defaultModel = 'deepseek/deepseek-r1:free';
                  else if (provider === 'nvidia') defaultModel = 'meta/llama-3.1-405b-instruct';
                  else if (provider === 'groq') defaultModel = 'llama-3.3-70b-versatile';
                  else if (provider === 'google') defaultModel = 'gemini-1.5-flash';
                  else if (provider === 'huggingface') defaultModel = 'meta-llama/Llama-3.3-70B-Instruct';
                  setFormData({ ...formData, aiProvider: provider, aiModel: defaultModel });
                }}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <option value="openrouter">OpenRouter (Free & Open Models)</option>
                <option value="nvidia">NVIDIA NIM (High-Performance Enterprise & Free Tier)</option>
                <option value="groq">Groq Cloud (Ultra-Fast Free Inference)</option>
                <option value="google">Google AI Studio / Gemini Direct</option>
                <option value="huggingface">HuggingFace Inference API (Serverless)</option>
              </select>
              <p className="text-xs text-muted-foreground">
                Select your preferred AI cloud provider or free-tier gateway.
              </p>
            </div>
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
                Presets:
                {formData.aiProvider === 'openrouter' && ' deepseek/deepseek-r1:free, google/gemini-flash-1.5, meta-llama/llama-3.3-70b-instruct:free'}
                {formData.aiProvider === 'nvidia' && ' meta/llama-3.1-405b-instruct, deepseek-ai/deepseek-r1'}
                {formData.aiProvider === 'groq' && ' llama-3.3-70b-versatile, mixtral-8x7b-32768'}
                {formData.aiProvider === 'google' && ' gemini-1.5-flash, gemini-1.5-pro'}
                {formData.aiProvider === 'huggingface' && ' meta-llama/Llama-3.3-70B-Instruct'}
              </p>
            </div>
          </div>

          <div className="rounded-lg bg-muted p-4 text-xs text-muted-foreground space-y-1.5">
            <p className="font-semibold text-foreground">Quick Provider Guide & Free Tiers:</p>
            <ul className="list-disc pl-4 space-y-1">
              <li><strong>OpenRouter:</strong> Access to DeepSeek R1 Free, Gemini Flash 1.5, Llama 3.3 70B Free, Mistral 7B.</li>
              <li><strong>NVIDIA NIM:</strong> Enterprise-grade accelerated inference including Llama 3.1 405B and DeepSeek R1.</li>
              <li><strong>Groq Cloud:</strong> Extremely fast token generation with Llama 3.3 70B and Mixtral.</li>
              <li><strong>Google AI Studio:</strong> Direct access to Gemini 1.5 Flash and Pro models.</li>
              <li><strong>HuggingFace:</strong> Serverless inference API for broad open-weights model selection.</li>
            </ul>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="w-5 h-5 text-gold" /> Leadership Team Photos
          </CardTitle>
          <CardDescription>
            Manage the profile picture assets for executive team members shown on the About Us page. You can replace these with custom image URLs or paths.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="space-y-2">
              <label htmlFor="ceo-photo" className="text-sm font-medium text-foreground">
                Kwame Mensah (CEO) Photo URL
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
                  <img src={formData.ceoPhotoUrl} alt="CEO" className="w-full h-full object-cover" />
                </div>
              )}
            </div>
            <div className="space-y-2">
              <label htmlFor="cto-photo" className="text-sm font-medium text-foreground">
                Dr. Abena Serwaa (CTO) Photo URL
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
                  <img src={formData.ctoPhotoUrl} alt="CTO" className="w-full h-full object-cover" />
                </div>
              )}
            </div>
            <div className="space-y-2">
              <label htmlFor="fleet-photo" className="text-sm font-medium text-foreground">
                Kofi Boateng (Fleet Head) Photo URL
              </label>
              <Input
                id="fleet-photo"
                value={formData.fleetHeadPhotoUrl}
                onChange={(e) => setFormData({ ...formData, fleetHeadPhotoUrl: e.target.value })}
                placeholder="/assets/teams/kofi-boateng.webp"
                required
              />
              {formData.fleetHeadPhotoUrl && (
                <div className="mt-2 relative w-16 h-16 rounded-full overflow-hidden border border-border">
                  <img src={formData.fleetHeadPhotoUrl} alt="Fleet Head" className="w-full h-full object-cover" />
                </div>
              )}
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
                  <Save className="w-4 h-4 mr-2" /> Save Team Photos
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    </form>
  );
};
