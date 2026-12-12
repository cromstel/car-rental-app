import { NextResponse, type NextRequest } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { requireRole } from '@/lib/auth/require-staff-session';
import { ImageValidationError, storeOptimizedImage, validateUpload } from '@/lib/image';

/**
 * Vehicle photo upload — PRD §6.3, IMPLEMENT.md §9. Every photo goes
 * through the Sharp optimization pipeline (resize, WebP-convert, strip
 * EXIF, thumbnail + full-size) before it's ever persisted to
 * `Vehicle.photos` — never a raw upload path.
 *
 * HONEST GAP (see PROGRESS.md, src/lib/image/index.ts): no object storage
 * bucket is configured in any environment this was built in
 * (`IMAGE_STORAGE_BUCKET_URL` unset), so `storeOptimizedImage` always
 * throws past validation. This route still does real, useful work up to
 * that point — MIME/size validation happens before anything else — and
 * responds 501 rather than pretending a photo was saved when it wasn't.
 */
export const POST = async (
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
  await requireRole('FLEET_MANAGER', 'GLOBAL_SUPER_ADMIN');
  const { id } = await params;

  const formData = await request.formData();
  const file = formData.get('photo');
  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'Attach a photo under the "photo" field' }, { status: 400 });
  }

  try {
    validateUpload({ type: file.type, size: file.size });
  } catch (error) {
    if (error instanceof ImageValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    throw error;
  }

  const buffer = Buffer.from(await file.arrayBuffer());

  try {
    const { fullUrl, thumbnailUrl } = await storeOptimizedImage(buffer);
    const vehicle = await prisma.vehicle.findUniqueOrThrow({ where: { id } });
    const existingPhotos = Array.isArray(vehicle.photos) ? (vehicle.photos as string[]) : [];
    const updated = await prisma.vehicle.update({
      where: { id },
      data: { photos: [...existingPhotos, fullUrl, thumbnailUrl] },
    });
    return NextResponse.json({ vehicle: updated }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'Image storage is not configured — see IMAGE_STORAGE_BUCKET_URL in .env.example',
      },
      { status: 501 },
    );
  }
};
