import { NextResponse, type NextRequest } from 'next/server';
import { requireRole } from '@/lib/auth/require-staff-session';
import {
  getAvailableBackups,
  createBackup,
  deleteBackup,
  restoreBackup,
} from '@/lib/backup/manager';

/**
 * GET /api/admin/backup — list available backups
 */
export async function GET() {
  try {
    await requireRole('ADMIN', 'FINANCE_ADMIN');
    const backups = getAvailableBackups();
    return NextResponse.json({ backups });
  } catch (error: unknown) {
    const err = error as Error;
    return NextResponse.json({ error: err.message || 'Unauthorized' }, { status: 401 });
  }
}

/**
 * POST /api/admin/backup — trigger a new backup or restore from snapshot
 */
export async function POST(request: NextRequest) {
  try {
    await requireRole('ADMIN', 'FINANCE_ADMIN');
    const body = await request.json().catch(() => ({}));
    const { action, filename } = body;

    if (action === 'restore') {
      if (!filename) {
        return NextResponse.json({ error: 'Filename is required for restore' }, { status: 400 });
      }
      await restoreBackup(filename);
      return NextResponse.json({
        success: true,
        message: `Successfully restored database from ${filename}`,
      });
    }

    // Default action: create backup
    const backup = await createBackup();
    return NextResponse.json({ success: true, backup });
  } catch (error: unknown) {
    const err = error as Error;
    return NextResponse.json(
      { error: err.message || 'Failed to process backup request' },
      { status: 500 },
    );
  }
}

/**
 * DELETE /api/admin/backup — delete a backup
 */
export async function DELETE(request: NextRequest) {
  try {
    await requireRole('ADMIN', 'FINANCE_ADMIN');
    const { searchParams } = new URL(request.url);
    const filename = searchParams.get('filename');
    if (!filename) {
      return NextResponse.json({ error: 'Filename is required' }, { status: 400 });
    }

    const deleted = deleteBackup(filename);
    if (!deleted) {
      return NextResponse.json({ error: 'Backup not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    const err = error as Error;
    return NextResponse.json(
      { error: err.message || 'Failed to delete backup' },
      { status: 500 },
    );
  }
}
