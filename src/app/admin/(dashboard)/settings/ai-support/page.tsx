import { requireRole } from '@/lib/auth/require-staff-session';
import { AiSupportSettingsPanel } from '@/components/dashboard/AiSupportSettingsPanel';

/**
 * AI Support & LLM Settings Page (accessible via /admin/settings/ai-support).
 */
const AiSupportSettingsPage = async () => {
  await requireRole('GLOBAL_SUPER_ADMIN', 'CUSTOMER_SUPPORT', 'FINANCE_ADMIN');

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="font-display text-xl font-semibold">AI Support Agent & LLM Configuration</h1>
        <p className="text-sm text-muted-foreground">
          Configure the AI provider, model identifier, and prompt guardrails for customer support
          conversations.
        </p>
      </div>

      <AiSupportSettingsPanel />
    </div>
  );
};

export default AiSupportSettingsPage;
