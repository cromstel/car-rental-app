import { describe, expect, it } from 'vitest';
import {
  validateUpload,
  ImageValidationError,
} from '@/lib/image';

describe('Image Optimization Pipeline (IMPLEMENT.md §9)', () => {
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
    expect(() => validateUpload({ type: 'text/plain', size: 100 })).toThrow(
      ImageValidationError,
    );

    expect(() => validateUpload({ type: 'text/plain', size: 100 })).toThrow(
      /Unsupported file type/,
    );

    // Reject file over limit (default 15MB)
    const overLimitBytes = 16 * 1024 * 1024;
    expect(() => validateUpload({ type: 'image/jpeg', size: overLimitBytes })).toThrow(
      ImageValidationError,
    );

    expect(() => validateUpload({ type: 'image/jpeg', size: overLimitBytes })).toThrow(
      /File is too large/,
    );
  });
});
