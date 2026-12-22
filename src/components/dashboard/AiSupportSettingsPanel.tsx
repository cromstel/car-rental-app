'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, Save, Cpu } from 'lucide-react';

type AiSettings = {
  aiModel: string;
  aiProvider: string;
  aiSystemGuardrails: string;
};

export const AiSupportSettingsPanel = () => {
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState<AiSettings>({
    aiModel: 'deepseek/deepseek-r1:free',
    aiProvider: 'openrouter',
    aiSystemGuardrails: '',
  });
  const [initialized, setInitialized] = useState(false);

  const { isLoading } = useQuery({
    queryKey: ['site-settings'],
    queryFn: async () => {
      const res = await fetch('/api/settings');
      if (!res.ok) throw new Error('Failed to fetch AI settings');
      const data = (await res.json()) as { settings: AiSettings };
      if (!initialized) {
        setFormData({
          aiModel: data.settings.aiModel || 'deepseek/deepseek-r1:free',
          aiProvider: data.settings.aiProvider || 'openrouter',
          aiSystemGuardrails: data.settings.aiSystemGuardrails || '',
        });
        setInitialized(true);
      }
      return data.settings;
    },
  });

  const mutation = useMutation({
    mutationFn: async (updated: AiSettings) => {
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
      if (!res.ok) throw new Error('Failed to update AI support configuration');
      return res.json() as Promise<{ settings: AiSettings }>;
    },
    onSuccess: () => {
      toast.success('AI support configuration updated successfully');
      queryClient.invalidateQueries({ queryKey: ['site-settings'] });
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : 'Failed to update AI settings');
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
            <Cpu className="w-5 h-5 text-primary" /> AI Support Agent & LLM Configuration
          </CardTitle>
          <CardDescription>
            Configure the AI provider, model identifier, and prompt guardrails for customer support
            conversations (PRD §6.16).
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
                  else if (provider === 'huggingface')
                    defaultModel = 'meta-llama/Llama-3.3-70B-Instruct';
                  setFormData({ ...formData, aiProvider: provider, aiModel: defaultModel });
                }}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <option value="openrouter">OpenRouter (Free & Open Models)</option>
                <option value="nvidia">NVIDIA NIM (High-Performance Enterprise & Free Tier)</option>
                <option value="groq">Groq Cloud (Ultra-Fast Free Inference)</option>
                <option value="google">Google AI Studio / Gemini Direct</option>
                <option value="huggingface">HuggingFace Inference API (Serverless)</option>
              </select>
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
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="ai-guardrails" className="text-sm font-medium text-foreground">
              AI System Guardrails & Instructions
            </label>
            <Textarea
              id="ai-guardrails"
              rows={4}
              value={formData.aiSystemGuardrails}
              onChange={(e) => setFormData({ ...formData, aiSystemGuardrails: e.target.value })}
              placeholder="Enter system prompt guardrails..."
              required
            />
            <p className="text-xs text-muted-foreground">
              These instructions govern safety, tone, and strict customer PII privacy guardrails for
              the AI assistant.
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
                  <Save className="w-4 h-4 mr-2" /> Save AI Configuration
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    </form>
  );
};
