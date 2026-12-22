import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import sharp from 'sharp';
import {
  validateUpload,
  optimizeImage,
  storeOptimizedImage,
  ImageValidationError,
} from '@/lib/image';

describe('Image Optimization Pipeline (IMPLEMENT.md §9)', () => {
  let tempDir: string;
  let originalBucketUrl: string | undefined;

  beforeEach(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'cit-img-test-'));
    originalBucketUrl = process.env.IMAGE_STORAGE_BUCKET_URL;
  });

  afterEach(async () => {
    if (originalBucketUrl === undefined) {
      delete process.env.IMAGE_STORAGE_BUCKET_URL;
    } else {
      process.env.IMAGE_STORAGE_BUCKET_URL = originalBucketUrl;
    }
    try {
      await fs.rm(tempDir, { recursive: true, force: true });
    } catch {
      // ignore cleanup errors
    }
  });

  it('validateUpload accepts valid image types and sizes, and rejects invalid ones', () => {
    // Valid JPEG under 15MB
    expect(() => validateUpload({ type: 'image/jpeg', size: 2 * 1024 * 1024 })).not.toThrow();

    // Valid PNG under 15MB
    expect(() => validateUpload({ type: 'image/png', size: 5 * 1024 * 1024 })).not.toThrow();

    // Valid WebP under 15MB
    expect(() => validateUpload({ type: 'image/webp', size: 1024 })).not.toThrow();

    // Valid HEIC under 15MB
    expect(() => validateUpload({ type: 'image/heic', size: 4 * 1024 * 1024 })).not.toThrow();

    // Valid PDF (for document uploads) under 15MB
    expect(() => validateUpload({ type: 'application/pdf', size: 1024 })).not.toThrow();

    // Reject non-image / unsupported MIME type
    expect(() => validateUpload({ type: 'text/plain', size: 100 })).toThrow(ImageValidationError);

    // Reject file over limit (default 15MB)
    const overLimitBytes = 16 * 1024 * 1024;
    expect(() => validateUpload({ type: 'image/jpeg', size: overLimitBytes })).toThrow(
      ImageValidationError,
    );

    expect(() => validateUpload({ type: 'image/jpeg', size: overLimitBytes })).toThrow(
      /File is too large/,
    );
  });

  it('optimizeImage converts to WebP, resizes full & thumbnail correctly, and strips EXIF/GPS metadata', async () => {
    // Generate a synthetic high-res image (2400x1600) carrying EXIF metadata including GPS tags
    const rawInput = await sharp({
      create: {
        width: 2400,
        height: 1600,
        channels: 3,
        background: { r: 100, g: 150, b: 200 },
      },
    })
      .jpeg()
      .withMetadata({
        exif: {
          IFD0: { Artist: 'CIT-CarRentals-Test', ImageDescription: 'Vehicle Inspection Photo' },
          IFD3: {
            GPSVersionID: '2.3.0.0',
            GPSLatitudeRef: 'N',
            GPSLatitude: '51/1 30/1 3230/100',
            GPSLongitudeRef: 'W',
            GPSLongitude: '0/1 7/1 4366/100',
          },
        },
      })
      .toBuffer();

    // Verify input has EXIF metadata before optimization
    const inputMeta = await sharp(rawInput).metadata();
    expect(inputMeta.exif).toBeDefined();

    // Run optimization pipeline
    const result = await optimizeImage(rawInput);

    // 1. Content type assertion
    expect(result.contentType).toBe('image/webp');
    expect(Buffer.isBuffer(result.full)).toBe(true);
    expect(Buffer.isBuffer(result.thumbnail)).toBe(true);

    // Read metadata of outputs back using sharp
    const fullMeta = await sharp(result.full).metadata();
    const thumbMeta = await sharp(result.thumbnail).metadata();

    // 2. Format assertion (WebP)
    expect(fullMeta.format).toBe('webp');
    expect(thumbMeta.format).toBe('webp');

    // 3. Dimension assertions (full variant fits within 1920x1920, thumbnail within 400x400)
    expect(fullMeta.width).toBeLessThanOrEqual(1920);
    expect(fullMeta.height).toBeLessThanOrEqual(1920);
    expect(fullMeta.width).toBe(1920); // 2400x1600 scaled down inside 1920x1920 maintaining aspect ratio -> 1920x1280
    expect(fullMeta.height).toBe(1280);

    expect(thumbMeta.width).toBeLessThanOrEqual(400);
    expect(thumbMeta.height).toBeLessThanOrEqual(400);
    expect(thumbMeta.width).toBe(400); // 2400x1600 scaled down inside 400x400 -> 400x267

    // 4. Thumbnail is strictly smaller in pixel dimensions than full variant
    const fullPixels = (fullMeta.width ?? 0) * (fullMeta.height ?? 0);
    const thumbPixels = (thumbMeta.width ?? 0) * (thumbMeta.height ?? 0);
    expect(thumbPixels).toBeLessThan(fullPixels);

    // 5. EXIF stripped — output metadata must not contain EXIF/GPS data
    expect(fullMeta.exif).toBeUndefined();
    expect(thumbMeta.exif).toBeUndefined();
  });

  it('storeOptimizedImage writes both full and thumbnail files to local directory and returns correct URLs', async () => {
    process.env.IMAGE_STORAGE_BUCKET_URL = tempDir;

    const rawInput = await sharp({
      create: {
        width: 800,
        height: 600,
        channels: 3,
        background: { r: 50, g: 50, b: 50 },
      },
    })
      .jpeg()
      .toBuffer();

    const { fullUrl, thumbnailUrl } = await storeOptimizedImage(rawInput);

    const relPath = tempDir.includes('public')
      ? tempDir.substring(tempDir.indexOf('public') + 6).replace(/\\/g, '/')
      : path.basename(tempDir);
    const expectedPrefix = `/${relPath}/`.replace(/\/+/g, '/');

    expect(fullUrl).toMatch(
      new RegExp(
        `^${expectedPrefix.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}img_\\d+_[a-z0-9]+\\.webp$`,
      ),
    );
    expect(thumbnailUrl).toMatch(
      new RegExp(
        `^${expectedPrefix.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}img_\\d+_[a-z0-9]+_thumb\\.webp$`,
      ),
    );

    // Verify files were actually written to tempDir
    const files = await fs.readdir(tempDir);
    expect(files).toHaveLength(2);

    const fullFilename = path.basename(fullUrl);
    const thumbFilename = path.basename(thumbnailUrl);

    expect(files).toContain(fullFilename);
    expect(files).toContain(thumbFilename);

    // Verify files are valid WebP images on disk
    const fullBuffer = await fs.readFile(path.join(tempDir, fullFilename));
    const thumbBuffer = await fs.readFile(path.join(tempDir, thumbFilename));

    const fullMeta = await sharp(fullBuffer).metadata();
    const thumbMeta = await sharp(thumbBuffer).metadata();

    expect(fullMeta.format).toBe('webp');
    expect(thumbMeta.format).toBe('webp');
  });

  it('storeOptimizedImage supports file:// prefix for local directory', async () => {
    process.env.IMAGE_STORAGE_BUCKET_URL = `file://${tempDir}`;

    const rawInput = await sharp({
      create: {
        width: 600,
        height: 400,
        channels: 3,
        background: { r: 10, g: 20, b: 30 },
      },
    })
      .jpeg()
      .toBuffer();

    const result = await storeOptimizedImage(rawInput);
    const relPath = tempDir.includes('public')
      ? tempDir.substring(tempDir.indexOf('public') + 6).replace(/\\/g, '/')
      : path.basename(tempDir);
    expect(result.fullUrl).toContain(`/${relPath}/`);

    const files = await fs.readdir(tempDir);
    expect(files.length).toBe(2);
  });
});
