/**
 * S3-compatible storage provider — Phase 1.1.
 *
 * Uses AWS SDK v3 for S3-compatible object storage (AWS S3, Cloudflare R2,
 * MinIO, etc.). Reads IMAGE_STORAGE_BUCKET_URL for the public base URL
 * and standard AWS credentials from environment.
 *
 * This is the recommended provider for production environments.
 */

import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
  GetObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { StorageProviderInterface } from './types';

/**
 * S3 storage provider configuration.
 */
interface S3StorageConfig {
  /** S3 bucket name. */
  bucket: string;
  /** S3 region. */
  region: string;
  /** Public base URL for the bucket (e.g., from IMAGE_STORAGE_BUCKET_URL). */
  publicBaseUrl: string;
  /** Optional custom endpoint (for R2, MinIO, etc.). */
  endpoint?: string;
  /** Force path-style URLs (needed for MinIO, some S3-compatible services). */
  forcePathStyle?: boolean;
  /** Credentials — if omitted, uses default credential chain. */
  credentials?: {
    accessKeyId: string;
    secretAccessKey: string;
  };
}

/**
 * Create an S3-compatible storage provider.
 *
 * @param config - S3 configuration
 * @returns StorageProviderInterface implementation
 */
export function createS3StorageProvider(config: S3StorageConfig): StorageProviderInterface {
  const { bucket, region, publicBaseUrl, endpoint, forcePathStyle, credentials } = config;

  const client = new S3Client({
    region,
    endpoint,
    forcePathStyle,
    credentials,
  });

  return {
    name: 's3' as const,

    async save(key: string, data: Buffer, contentType: string): Promise<string> {
      await client.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: key,
          Body: data,
          ContentType: contentType,
        }),
      );

      // Return public URL
      return `${publicBaseUrl.replace(/\/$/, '')}/${key}`;
    },

    async delete(key: string): Promise<void> {
      await client.send(
        new DeleteObjectCommand({
          Bucket: bucket,
          Key: key,
        }),
      );
    },

    async getUrl(key: string): Promise<string | null> {
      try {
        // Check if object exists first
        await client.send(
          new HeadObjectCommand({
            Bucket: bucket,
            Key: key,
          }),
        );

        return `${publicBaseUrl.replace(/\/$/, '')}/${key}`;
      } catch (error) {
        // If not found, return null
        if (
          (error as Error).name === 'NotFound' ||
          (error as any).$metadata?.httpStatusCode === 404
        ) {
          return null;
        }
        throw error;
      }
    },

    async exists(key: string): Promise<boolean> {
      try {
        await client.send(
          new HeadObjectCommand({
            Bucket: bucket,
            Key: key,
          }),
        );
        return true;
      } catch (error) {
        if (
          (error as Error).name === 'NotFound' ||
          (error as any).$metadata?.httpStatusCode === 404
        ) {
          return false;
        }
        throw error;
      }
    },
  };
}

/**
 * Default S3 storage provider using environment variables.
 * Requires:
 * - IMAGE_STORAGE_BUCKET_URL: Public base URL (e.g., https://bucket.s3.region.amazonaws.com)
 * - AWS_REGION: S3 region
 * - AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY: Credentials (or use default chain)
 * - Optional: S3_ENDPOINT for R2/MinIO, S3_FORCE_PATH_STYLE for MinIO
 */
export function getDefaultS3StorageProvider(): StorageProviderInterface {
  const bucketUrl = process.env.IMAGE_STORAGE_BUCKET_URL;
  const region = process.env.AWS_REGION ?? 'us-east-1';
  const endpoint = process.env.S3_ENDPOINT;
  const forcePathStyle = process.env.S3_FORCE_PATH_STYLE === 'true';

  if (!bucketUrl) {
    throw new Error('IMAGE_STORAGE_BUCKET_URL is not set (required for S3 storage)');
  }

  // Extract bucket name from URL if possible, or require separate env var
  // Expected format: https://bucket.s3.region.amazonaws.com or https://bucket.endpoint
  let bucket: string;
  try {
    const url = new URL(bucketUrl);
    // For virtual-hosted style: bucket.s3.region.amazonaws.com
    // For path-style: s3.region.amazonaws.com/bucket
    const hostname = url.hostname;
    if (hostname.includes('.s3.') || hostname.includes('.r2.cloudflarestorage.com')) {
      bucket = hostname.split('.')[0];
    } else {
      // Path-style or custom endpoint — bucket is first path segment
      bucket = url.pathname.split('/').filter(Boolean)[0] ?? '';
    }
  } catch {
    throw new Error('Invalid IMAGE_STORAGE_BUCKET_URL format');
  }

  if (!bucket) {
    throw new Error('Could not determine bucket name from IMAGE_STORAGE_BUCKET_URL');
  }

  const credentials =
    process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY
      ? {
          accessKeyId: process.env.AWS_ACCESS_KEY_ID,
          secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
        }
      : undefined;

  return createS3StorageProvider({
    bucket,
    region,
    publicBaseUrl: bucketUrl,
    endpoint,
    forcePathStyle,
    credentials,
  });
}
