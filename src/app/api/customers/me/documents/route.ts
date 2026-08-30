import { NextResponse, type NextRequest } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { getCustomerSessionOrNull } from '@/lib/auth/require-customer-session';
import { ImageValidationError, storeOptimizedImage, validateUpload } from '@/lib/image';

/**
 * ID / driver's licence document upload — PRD §6.1: "ID document upload
 * (Ghana Card / Passport / Voter's ID) + driver's license upload." Same
 * Sharp optimization pipeline as vehicle and inspection photos
 * (IMPLEMENT.md §9) — resize, WebP-convert, strip EXIF (removing embedded
 * GPS/device metadata is as much a Data Protection Act concern for a
 * customer's own ID photo as it is for a vehicle photo), thumbnail +
 * full-size, before the URL is ever attached to the Customer row.
 *
 * A successful upload does not itself set verificationStatus to VERIFIED
 * — that decision belongs to a human reviewer (the staff manual-review
 * queue, /admin/verifications), not to "a file arrived."
 *
 * Same honest gap as every other upload route in this project: no object
 * storage bucket is configured in any environment this was built in
 * (`IMAGE_STORAGE_BUCKET_URL` unset), so this responds 501 past
 * validation rather than pretending a document was saved when it wasn't.
 */
export const POST = async (request: NextRequest) => {
  const customer = await getCustomerSessionOrNull();
  if (!customer) {
    return NextResponse.json({ error: 'You need to sign in.' }, { status: 401 });
  }

  const formData = await request.formData();
  const file = formData.get('document');
  const documentType = formData.get('documentType');

  if (documentType !== 'ID' && documentType !== 'LICENSE') {
    return NextResponse.json({ error: 'documentType must be "ID" or "LICENSE"' }, { status: 400 });
  }
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: 'Attach a file under the "document" field' },
      { status: 400 },
    );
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
    const { fullUrl } = await storeOptimizedImage(buffer);
    const updated = await prisma.customer.update({
      where: { id: customer.id },
      data: documentType === 'ID' ? { idDocumentUrl: fullUrl } : { licenseDocumentUrl: fullUrl },
      select: { id: true, idDocumentUrl: true, licenseDocumentUrl: true },
    });
    return NextResponse.json({ customer: updated }, { status: 201 });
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
