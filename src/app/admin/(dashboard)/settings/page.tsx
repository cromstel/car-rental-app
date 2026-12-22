import { requireRole } from '@/lib/auth/require-staff-session';
import { AdminSettingsHub } from '@/components/dashboard/SocialSettingsPanel';

/**
 * Comprehensive Administrative Settings Hub — supports 6 distinct sub-tabs:
 * 1. General / Branding Settings
 * 2. Social & Contact Settings
 * 3. AI Support & LLM Configuration
 * 4. Leadership Team Photos
 * 5. Notifications & Webhooks
 * 6. Security & MFA Policies
 */
const SiteSettingsPage = async () => {
  await requireRole('GLOBAL_SUPER_ADMIN', 'CUSTOMER_SUPPORT', 'FINANCE_ADMIN');

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="font-display text-xl font-semibold">Administrative Settings Hub</h1>
        <p className="text-sm text-muted-foreground">
          Configure platform branding, social channels, AI support models, leadership team photos,
          notification webhooks, and security policies.
        </p>
      </div>

      <AdminSettingsHub />
    </div>
  );
};

export default SiteSettingsPage;
