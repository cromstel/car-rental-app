import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { requireRole } from '@/lib/auth/require-staff-session';
import { BACKUP_DIR } from '@/lib/backup/manager';

/**
 * GET /api/admin/backups/download?filename=...
 */
export async function GET(request: Request) {
  try {
    await requireRole('ADMIN', 'FINANCE_ADMIN');
    const { searchParams } = new URL(request.url);
    const filename = searchParams.get('filename');
    if (!filename) {
      return NextResponse.json({ error: 'Filename is required' }, { status: 400 });
    }

    const filePath = path.join(BACKUP_DIR, filename);
    const resolved = path.resolve(filePath);
    if (!resolved.startsWith(path.resolve(BACKUP_DIR)) || !fs.existsSync(resolved)) {
      return NextResponse.json({ error: 'File not found' }, { status: 404 });
    }

    const fileBuffer = fs.readFileSync(resolved);
    const stat = fs.statSync(resolved);

    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        'Content-Type': filename.endsWith('.db') ? 'application/x-sqlite3' : 'application/json',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Content-Length': stat.size.toString(),
      },
    });
  } catch (error: unknown) {
    const err = error as Error;
    return NextResponse.json({ error: err.message || 'Download failed' }, { status: 500 });
  }
}
