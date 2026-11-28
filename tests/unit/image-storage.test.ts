import { describe, expect, it } from 'vitest';
import { storeOptimizedImage } from '@/lib/image';

describe('storeOptimizedImage (Object Storage / Local Storage Built-in)', () => {
  it('throws when IMAGE_STORAGE_BUCKET_URL is not set', async () => {
    const oldEnv = process.env.IMAGE_STORAGE_BUCKET_URL;
    delete process.env.IMAGE_STORAGE_BUCKET_URL;

    await expect(storeOptimizedImage(Buffer.from('fake-image-data'))).rejects.toThrow(
      'IMAGE_STORAGE_BUCKET_URL is not set',
    );

    process.env.IMAGE_STORAGE_BUCKET_URL = oldEnv;
  });
});
