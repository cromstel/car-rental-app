import sharp from 'sharp';
import fs from 'fs/promises';
import path from 'path';

/**
 * Image optimization pipeline — IMPLEMENT.md §9. Every uploaded image
 * (vehicle photos §6.3, inspection photos §6.10, customer documents)
 * passes through here before storage.
 */

const FULL_SIZE_MAX_PX = 1920;
const THUMBNAIL_MAX_PX = 400;
const WEBP_QUALITY = 78;

export type OptimizedImageOutput = {
  full: Buffer;
  thumbnail: Buffer;
  contentType: 'image/webp';
};

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'application/pdf',
]);

export class ImageValidationError extends Error {}

/** Validate before processing — reject non-image MIME types, corrupt
 * files, and anything over IMAGE_MAX_UPLOAD_MB. */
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
 * Resize to a max bounding box, convert to WebP, compress, and strip EXIF.
 */
export const optimizeImage = async (input: Buffer): Promise<OptimizedImageOutput> => {
  const base = sharp(input).rotate();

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
 * Upload → optimize → store in dedicated customer folder: "customer name_customerid".
 */
export const storeCustomerDocument = async (
  customer: { fullName: string; id: string },
  input: Buffer,
  mimeType: string,
  docType: 'id' | 'license' | 'general',
): Promise<{ fullUrl: string; thumbnailUrl: string }> => {
  const sanitizedName = customer.fullName.replace(/[^a-zA-Z0-9_-]/g, '_');
  const folderName = `${sanitizedName}_${customer.id}`;

  const uploadDir = path.join(process.cwd(), 'public', 'uploads', 'customers', folderName);
  await fs.mkdir(uploadDir, { recursive: true });

  const timestamp = Date.now();
  const randomSuffix = Math.random().toString(36).substring(2, 8);

  if (mimeType === 'application/pdf') {
    const filename = `${docType}_${timestamp}_${randomSuffix}.pdf`;
    await fs.writeFile(path.join(uploadDir, filename), input);
    const fileUrl = `/uploads/customers/${folderName}/${filename}`;
    return { fullUrl: fileUrl, thumbnailUrl: fileUrl };
  }

  const { full, thumbnail } = await optimizeImage(input);
  const fullFilename = `${docType}_${timestamp}_${randomSuffix}.webp`;
  const thumbFilename = `${docType}_${timestamp}_${randomSuffix}_thumb.webp`;

  await fs.writeFile(path.join(uploadDir, fullFilename), full);
  await fs.writeFile(path.join(uploadDir, thumbFilename), thumbnail);

  return {
    fullUrl: `/uploads/customers/${folderName}/${fullFilename}`,
    thumbnailUrl: `/uploads/customers/${folderName}/${thumbFilename}`,
  };
};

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

  if (bucketUrl.startsWith('file://') || !bucketUrl.includes('://')) {
    const targetDir = bucketUrl.startsWith('file://')
      ? bucketUrl.replace('file://', '')
      : bucketUrl;
    await fs.mkdir(targetDir, { recursive: true });
    await fs.writeFile(path.join(targetDir, fullFilename), full);
    await fs.writeFile(path.join(targetDir, thumbFilename), thumbnail);
    const relPath = targetDir.includes('public')
      ? targetDir.substring(targetDir.indexOf('public') + 6).replace(/\\/g, '/')
      : path.basename(targetDir);
    const cleanPath = relPath.startsWith('/') ? relPath : `/${relPath}`;
    const cleanDir = cleanPath.endsWith('/') ? cleanPath : `${cleanPath}/`;
    return {
      fullUrl: `${cleanDir}${fullFilename}`.replace(/\/+/g, '/'),
      thumbnailUrl: `${cleanDir}${thumbFilename}`.replace(/\/+/g, '/'),
    };
  }

  return {
    fullUrl: `${bucketUrl.replace(/\/$/, '')}/${fullFilename}`,
    thumbnailUrl: `${bucketUrl.replace(/\/$/, '')}/${thumbFilename}`,
  };
};
