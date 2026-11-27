import { NextResponse, type NextRequest } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';

/**
 * Serve files from local storage — Phase 1.3.
 *
 * Serves files stored by the local storage provider at /api/storage/[key].
 * The key is the storage path (e.g., "vehicles/abc123/full-1234567890-xyz.webp").
 */
export const GET = async (
  request: NextRequest,
  { params }: { params: Promise<{ key: string }> },
) => {
  const { key } = await params;
  const keyPath = key;

  if (!keyPath) {
    return NextResponse.json({ error: 'Missing storage key' }, { status: 400 });
  }

  const basePath = process.env.STORAGE_LOCAL_PATH ?? './storage/uploads';
  const resolvedBasePath = path.resolve(process.cwd(), basePath);
  const filePath = path.resolve(resolvedBasePath, keyPath);

  // Security: ensure the resolved path is within the base directory
  if (!filePath.startsWith(resolvedBasePath)) {
    return NextResponse.json({ error: 'Invalid storage key' }, { status: 400 });
  }

  try {
    await fs.access(filePath);
  } catch {
    return NextResponse.json({ error: 'File not found' }, { status: 404 });
  }

  // Determine content type from extension
  const ext = path.extname(filePath).toLowerCase();
  const contentTypeMap: Record<string, string> = {
    '.webp': 'image/webp',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.gif': 'image/gif',
  };
  const contentType = contentTypeMap[ext] ?? 'application/octet-stream';

  // Get file stats for caching headers
  const stats = await fs.stat(filePath);
  const etag = `"${stats.size}-${stats.mtimeMs}"`;

  // Check if client has cached version
  const ifNoneMatch = request.headers.get('if-none-match');
  if (ifNoneMatch === etag) {
    return new NextResponse(null, { status: 304 });
  }

  const fileBuffer = await fs.readFile(filePath);

  return new NextResponse(fileBuffer, {
    status: 200,
    headers: {
      'Content-Type': contentType,
      'Content-Length': String(stats.size),
      ETag: etag,
      'Cache-Control': 'public, max-age=31536000, immutable', // 1 year
    },
  });
};

export const dynamic = 'force-dynamic';
