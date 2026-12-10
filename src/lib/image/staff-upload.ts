import sharp from 'sharp';
import fs from 'fs/promises';
import path from 'path';

const PROFILE_SIZE = 256;
const WEBP_QUALITY = 75; // Compressed WebP quality

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png']);

export class ImageValidationError extends Error {}

export const validateStaffProfileImage = (file: { type: string; size: number }): void => {
  const maxBytes = 1 * 1024 * 1024; // 1MB limit per user requirement
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new ImageValidationError(`Only JPEG and PNG images are accepted (received ${file.type})`);
  }
  if (file.size > maxBytes) {
    throw new ImageValidationError(`File is too large (${(file.size / 1024 / 1024).toFixed(2)}MB) — max allowed size is 1MB`);
  }
};

export const storeStaffProfileImage = async (
  fileBuffer: Buffer,
  mimeType: string,
): Promise<{ fullUrl: string; thumbnailUrl: string }> => {
  validateStaffProfileImage({ type: mimeType, size: fileBuffer.length });

  // Dedicated storage folder for staff profile images
  const uploadDir = path.join(process.cwd(), 'public', 'uploads', 'staff');
  await fs.mkdir(uploadDir, { recursive: true });

  // Auto orient, strip EXIF, resize to exact 256x256, sharpen/enhance if blurry, and compress
  const base = sharp(fileBuffer)
    .rotate()
    .resize(PROFILE_SIZE, PROFILE_SIZE, {
      fit: 'cover',
      position: 'entropy',
    })
    .sharpen({ sigma: 1.2, m1: 1.0, m2: 0.4 }); // Enhance clarity / sharpness if blurry

  const timestamp = Date.now();
  const randomSuffix = Math.random().toString(36).substring(2, 8);
  const fullFilename = `staff_${timestamp}_${randomSuffix}.webp`;
  const thumbFilename = `staff_${timestamp}_${randomSuffix}_thumb.webp`;

  const [full, thumbnail] = await Promise.all([
    base
      .clone()
      .webp({ quality: WEBP_QUALITY, effort: 6 })
      .toBuffer(),
    base
      .clone()
      .resize(64, 64, { fit: 'cover' })
      .webp({ quality: WEBP_QUALITY, effort: 4 })
      .toBuffer(),
  ]);

  await fs.writeFile(path.join(uploadDir, fullFilename), full);
  await fs.writeFile(path.join(uploadDir, thumbFilename), thumbnail);

  return {
    fullUrl: `/uploads/staff/${fullFilename}`,
    thumbnailUrl: `/uploads/staff/${thumbFilename}`,
  };
};
