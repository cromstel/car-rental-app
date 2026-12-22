import { NextResponse, type NextRequest } from 'next/server';
import { requireSweepAccess } from '@/lib/auth/sweep-auth';
import {
  getAvailableBackups,
  createBackup,
  deleteBackup,
  restoreBackup,
  saveUploadedBackup,
} from '@/lib/backup/manager';
import { getLogger } from '@/lib/logger';

/**
 * GET /api/admin/backups — list available backups
 */
export async function GET(request: NextRequest) {
  try {
    const { denied } = await requireSweepAccess(
      request,
      '/api/admin/backups',
      'GLOBAL_SUPER_ADMIN',
      'FINANCE_ADMIN',
    );
    if (denied) return denied;

    const backups = getAvailableBackups();
    return NextResponse.json({ backups });
  } catch (error: unknown) {
    const err = error as Error & { message: string };
    const logger = getLogger();
    logger.error({ error: err.message, context: 'Backups GET error' });
    return NextResponse.json({ error: err.message || 'Unauthorized' }, { status: 401 });
  }
}

/**
 * POST /api/admin/backups — create backup, restore backup, or upload backup file
 */
export async function POST(request: NextRequest) {
  try {
    const { denied } = await requireSweepAccess(
      request,
      '/api/admin/backups',
      'GLOBAL_SUPER_ADMIN',
      'FINANCE_ADMIN',
    );
    if (denied) return denied;

    const contentType = request.headers.get('content-type') || '';

    // Check if multipart form data (file upload)
    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      const file = formData.get('file');
      if (!(file instanceof File)) {
        return NextResponse.json(
          { error: 'Attach a backup file under the "file" field' },
          { status: 400 },
        );
      }

      const backup = await saveUploadedBackup(file);
      return NextResponse.json({ success: true, backup, message: 'Backup uploaded successfully' });
    }

    // Check if JSON request with action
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

    // Default action: create backup snapshot
    const backup = await createBackup();
    return NextResponse.json({ success: true, backup });
  } catch (error: unknown) {
    const err = error as Error & { message: string };
    const logger = getLogger();
    logger.error({ error: err.message, context: 'Backups POST error' });
    return NextResponse.json(
      { error: err.message || 'Failed to process backup request' },
      { status: 500 },
    );
  }
}

/**
 * DELETE /api/admin/backups — delete a backup
 */
export async function DELETE(request: NextRequest) {
  try {
    const { denied } = await requireSweepAccess(
      request,
      '/api/admin/backups',
      'GLOBAL_SUPER_ADMIN',
      'FINANCE_ADMIN',
    );
    if (denied) return denied;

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
    const err = error as Error & { message: string };
    const logger = getLogger();
    logger.error({ error: err.message, context: 'Backups DELETE error' });
    return NextResponse.json({ error: err.message || 'Failed to delete backup' }, { status: 500 });
  }
}
