import { requireRole } from '@/lib/auth/require-staff-session';
import { getAvailableBackups } from '@/lib/backup/manager';
import { BackupRestorePanel } from '@/components/dashboard/BackupRestorePanel';

/**
 * Backup & Restore Administration Page — PRD compliance and disaster recovery.
 * Allows administrators and finance admins to create database snapshots,
 * download backups, configure automated schedules, and manage restore points.
 */
const BackupPage = async () => {
  await requireRole('GLOBAL_SUPER_ADMIN', 'FINANCE_ADMIN');

  let initialBackups = [];
  try {
    initialBackups = getAvailableBackups();
  } catch {
    // Fallback if directory empty or uninitialized
  }

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Database Backup & Restore</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Enterprise disaster recovery management: automated scheduling, point-in-time database
          snapshots, and secure encryption.
        </p>
      </div>

      <BackupRestorePanel initialBackups={initialBackups} />
    </div>
  );
};

export default BackupPage;
