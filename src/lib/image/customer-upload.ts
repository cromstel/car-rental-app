import sharp from 'sharp';
import fs from 'fs/promises';
import path from 'path';

const PROFILE_SIZE = 256;
const WEBP_QUALITY = 75;

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export class ImageValidationError extends Error {}

export const validateCustomerProfileImage = (file: { type: string; size: number }): void => {
  const maxBytes = 2 * 1024 * 1024; // 2MB limit for customer profile avatars
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new ImageValidationError(
      `Only JPEG, PNG and WebP images are accepted (received ${file.type})`,
    );
  }
  if (file.size > maxBytes) {
    throw new ImageValidationError(
      `File is too large (${(file.size / 1024 / 1024).toFixed(2)}MB) — max allowed size is 2MB`,
    );
  }
};

export const storeCustomerProfileImage = async (
  fileBuffer: Buffer,
  mimeType: string,
  customer: { fullName: string; id: string },
): Promise<{ fullUrl: string; thumbnailUrl: string }> => {
  validateCustomerProfileImage({ type: mimeType, size: fileBuffer.length });

  const sanitizedName = customer.fullName.replace(/[^a-zA-Z0-9_-]/g, '_');
  const folderName = `${sanitizedName}_${customer.id}`;
  const uploadDir = path.join(
    process.cwd(),
    'public',
    'uploads',
    'customers',
    folderName,
    'profile',
  );
  await fs.mkdir(uploadDir, { recursive: true });

  const base = sharp(fileBuffer)
    .rotate()
    .resize(PROFILE_SIZE, PROFILE_SIZE, {
      fit: 'cover',
      position: 'entropy',
    })
    .sharpen({ sigma: 1.2, m1: 1.0, m2: 0.4 });

  const timestamp = Date.now();
  const randomSuffix = Math.random().toString(36).substring(2, 8);
  const fullFilename = `avatar_${timestamp}_${randomSuffix}.webp`;
  const thumbFilename = `avatar_${timestamp}_${randomSuffix}_thumb.webp`;

  const [full, thumbnail] = await Promise.all([
    base.clone().webp({ quality: WEBP_QUALITY, effort: 6 }).toBuffer(),
    base
      .clone()
      .resize(64, 64, { fit: 'cover' })
      .webp({ quality: WEBP_QUALITY, effort: 4 })
      .toBuffer(),
  ]);

  await fs.writeFile(path.join(uploadDir, fullFilename), full);
  await fs.writeFile(path.join(uploadDir, thumbFilename), thumbnail);

  return {
    fullUrl: `/uploads/customers/${folderName}/profile/${fullFilename}`,
    thumbnailUrl: `/uploads/customers/${folderName}/profile/${thumbFilename}`,
  };
};
