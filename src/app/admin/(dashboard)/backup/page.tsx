import { requireRole } from '@/lib/auth/require-staff-session';
import { BackupManagerPanel } from '@/components/dashboard/BackupManagerPanel';

/**
 * System Backup & Restore Management page.
 * Requires GLOBAL_SUPER_ADMIN or FINANCE_ADMIN role.
 */
const BackupPage = async () => {
  await requireRole('FINANCE_ADMIN', 'GLOBAL_SUPER_ADMIN');

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="font-display text-xl font-semibold">System Backup & Restore Management</h1>
        <p className="text-sm text-muted-foreground">
          Comprehensive database and full system snapshots, automated daily/weekly/monthly
          schedules, and disaster recovery restoration.
        </p>
      </div>

      <BackupManagerPanel />
    </div>
  );
};

export default BackupPage;
