import { requireRole } from '@/lib/auth/require-staff-session';
import { EmailConfigSettingsPanel } from '@/components/dashboard/EmailConfigSettingsPanel';

/**
 * Email Configuration Management — PRD §6 / IMPLEMENT.md.
 */
const EmailConfigPage = async () => {
  await requireRole('GLOBAL_SUPER_ADMIN', 'FINANCE_ADMIN');

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="font-display text-xl font-semibold">Email Configuration Management</h1>
        <p className="text-sm text-muted-foreground">
          Configure SMTP transport servers, sender addresses, TLS security, and test transactional
          template dispatch (PRD §6).
        </p>
      </div>

      <EmailConfigSettingsPanel />
    </div>
  );
};

export default EmailConfigPage;
