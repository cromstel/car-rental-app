import { requireRole } from '@/lib/auth/require-staff-session';
import { SocialSettingsPanel } from '@/components/dashboard/SocialSettingsPanel';

/**
 * Site Settings & Social Links Administration — allows administrators and
 * support managers to update Facebook, Instagram, WhatsApp numbers, and
 * contact channels site-wide.
 */
const SiteSettingsPage = async () => {
  await requireRole('GLOBAL_SUPER_ADMIN', 'CUSTOMER_SUPPORT', 'FINANCE_ADMIN');

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="font-display text-xl font-semibold">Social & Contact Settings</h1>
        <p className="text-sm text-muted-foreground">
          Configure social media URLs (Facebook, Instagram), WhatsApp click-to-chat numbers, and
          support contact details displayed across the floating widget and site footer.
        </p>
      </div>

      <SocialSettingsPanel />
    </div>
  );
};

export default SiteSettingsPage;
