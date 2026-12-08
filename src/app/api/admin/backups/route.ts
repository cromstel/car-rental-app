import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/auth/require-staff-session';
import { getAvailableBackups, createBackup, deleteBackup } from '@/lib/backup/manager';

/**
 * GET /api/admin/backups — list available backups
 */
export async function GET() {
  try {
    await requireRole('ADMIN', 'FINANCE_ADMIN');
    const backups = getAvailableBackups();
    return NextResponse.json({ backups });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Unauthorized' }, { status: 401 });
  }
}

/**
 * POST /api/admin/backups — trigger a new backup immediately
 */
export async function POST() {
  try {
    await requireRole('ADMIN', 'FINANCE_ADMIN');
    const backup = await createBackup();
    return NextResponse.json({ success: true, backup });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to create backup' }, { status: 500 });
  }
}

/**
 * DELETE /api/admin/backups — delete a backup
 */
export async function DELETE(request: Request) {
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
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to delete backup' }, { status: 500 });
  }
}
