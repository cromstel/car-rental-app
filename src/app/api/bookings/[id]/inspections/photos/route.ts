import { NextResponse, type NextRequest } from 'next/server';

import { requireRole } from '@/lib/auth/require-staff-session';
import { ImageValidationError, storeOptimizedImage, validateUpload } from '@/lib/image';

/**
 * Inspection photo upload — PRD §6.10, IMPLEMENT.md §9. Same Sharp
 * optimization pipeline as vehicle photos (src/app/api/vehicles/[id]/
 * photos/route.ts): resize, WebP-convert, strip EXIF, thumbnail +
 * full-size, before the URL is ever attached to an InspectionReport.
 *
 * Returns the stored URLs rather than writing them anywhere itself — the
 * caller collects one or more of these across a pickup/return session and
 * submits the full `photos` array with the inspection report itself.
 *
 * Same honest gap as vehicle photos: no object storage bucket is
 * configured in any environment this was built in
 * (`IMAGE_STORAGE_BUCKET_URL` unset), so this responds 501 past
 * validation rather than pretending a photo was saved when it wasn't.
 */
export const POST = async (
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
  await requireRole('STAFF', 'BRANCH_MANAGER', 'FLEET_MANAGER', 'ADMIN');
  await params; // bookingId isn't needed here — validated by the inspection-create route itself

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
    return NextResponse.json({ fullUrl, thumbnailUrl }, { status: 201 });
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
