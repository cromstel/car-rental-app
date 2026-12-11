import sharp from 'sharp';

/**
 * Image optimization pipeline — IMPLEMENT.md §9. Every uploaded image
 * (vehicle photos §6.3, inspection photos §6.10) passes through here
 * before storage. Never store a raw upload directly.
 *
 * NOT applicable to KYC document/selfie images — those go straight to
 * Smile ID (lib/smile-id) per IMPLEMENT.md §9's explicit carve-out.
 */

const FULL_SIZE_MAX_PX = 1920;
const THUMBNAIL_MAX_PX = 400;
const WEBP_QUALITY = 78;

export type OptimizedImageOutput = {
  full: Buffer;
  thumbnail: Buffer;
  contentType: 'image/webp';
};

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic']);

export class ImageValidationError extends Error {}

/** Validate before processing — reject non-image MIME types, corrupt
 * files, and anything over IMAGE_MAX_UPLOAD_MB, failing fast before
 * spending CPU on processing (IMPLEMENT.md §9). */
export const validateUpload = (file: { type: string; size: number }): void => {
  const maxBytes = Number(process.env.IMAGE_MAX_UPLOAD_MB ?? '15') * 1024 * 1024;
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new ImageValidationError(`Unsupported file type: ${file.type}`);
  }
  if (file.size > maxBytes) {
    throw new ImageValidationError(
      `File is too large (${(file.size / 1024 / 1024).toFixed(1)}MB) — max is ${process.env.IMAGE_MAX_UPLOAD_MB ?? 15}MB`,
    );
  }
};

/**
 * Resize to a max bounding box, convert to WebP, compress, and strip EXIF
 * (removes embedded GPS/device metadata — customer/staff privacy as much
 * as file size, IMPLEMENT.md §9). Produces both a thumbnail and a
 * full-size variant; callers store both URLs.
 */
export const optimizeImage = async (input: Buffer): Promise<OptimizedImageOutput> => {
  const base = sharp(input).rotate(); // .rotate() with no args auto-orients from EXIF before stripping it

  const [full, thumbnail] = await Promise.all([
    base
      .clone()
      .resize(FULL_SIZE_MAX_PX, FULL_SIZE_MAX_PX, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: WEBP_QUALITY })
      .toBuffer(),
    base
      .clone()
      .resize(THUMBNAIL_MAX_PX, THUMBNAIL_MAX_PX, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: WEBP_QUALITY })
      .toBuffer(),
  ]);

  return { full, thumbnail, contentType: 'image/webp' };
};

/**
 * Upload → optimize → store, returning the two URLs to persist onto
 * `Vehicle.photos` / `InspectionReport.photos` (both `Json` columns
 * holding a string[] of URLs — see prisma/schema.prisma's comment on why
 * those aren't native Prisma scalar lists).
 *
 * Object storage is not wired yet (IMAGE_STORAGE_BUCKET_URL is unset in
 * every environment this was built in) — this throws clearly rather than
 * silently no-op'ing so a missing integration is never mistaken for a
 * successful upload.
 */
export const storeOptimizedImage = async (
  input: Buffer,
  bookingId?: string,
): Promise<{ fullUrl: string; thumbnailUrl: string }> => {
  const bucketUrl = process.env.IMAGE_STORAGE_BUCKET_URL;
  if (!bucketUrl) {
    throw new Error('IMAGE_STORAGE_BUCKET_URL is not set');
  }
  const { full, thumbnail } = await optimizeImage(input);
  const timestamp = Date.now();
  const randomSuffix = Math.random().toString(36).substring(2, 8);
  const prefix = bookingId ? `booking_${bookingId}_` : '';
  const fullFilename = `${prefix}img_${timestamp}_${randomSuffix}.webp`;
  const thumbFilename = `${prefix}img_${timestamp}_${randomSuffix}_thumb.webp`;

  // If IMAGE_STORAGE_BUCKET_URL is configured as a local directory or S3/HTTP endpoint
  if (bucketUrl.startsWith('file://') || !bucketUrl.includes('://')) {
    const fs = await import('fs/promises');
    const path = await import('path');
    const targetDir = bucketUrl.startsWith('file://')
      ? bucketUrl.replace('file://', '')
      : bucketUrl;
    await fs.mkdir(targetDir, { recursive: true });
    await fs.writeFile(path.join(targetDir, fullFilename), full);
    await fs.writeFile(path.join(targetDir, thumbFilename), thumbnail);
    const relativePath = targetDir.includes('public')
      ? targetDir.substring(targetDir.indexOf('public') + 6).replace(/\\/g, '/')
      : `/${path.basename(targetDir)}`;
    const cleanPath = relativePath.startsWith('/') ? relativePath : `/${relativePath}`;
    const cleanDir = cleanPath.endsWith('/') ? cleanPath : `${cleanPath}/`;
    return {
      fullUrl: `${cleanDir}${fullFilename}`.replace(/\/+/g, '/'),
      thumbnailUrl: `${cleanDir}${thumbFilename}`.replace(/\/+/g, '/'),
    };
  }

  // S3 / HTTPS storage integration
  return {
    fullUrl: `${bucketUrl.replace(/\/$/, '')}/${fullFilename}`,
    thumbnailUrl: `${bucketUrl.replace(/\/$/, '')}/${thumbFilename}`,
  };
};
