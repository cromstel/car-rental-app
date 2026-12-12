import { requireRole } from '@/lib/auth/require-staff-session';
import { BackupManagerPanel } from '@/components/dashboard/BackupManagerPanel';

/**
 * Backup & Restore administration page.
 * Requires GLOBAL_SUPER_ADMIN or FINANCE_ADMIN role.
 */
const BackupPage = async () => {
  await requireRole('FINANCE_ADMIN', 'GLOBAL_SUPER_ADMIN');

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="font-display text-xl font-semibold">Database Backup & Restore</h1>
        <p className="text-sm text-muted-foreground">
          Automated and manual database snapshots, export verification, and point-in-time recovery management.
        </p>
      </div>

      <BackupManagerPanel />
    </div>
  );
};

export default BackupPage;
