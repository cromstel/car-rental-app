/**
 * Storage abstraction — Phase 1.1.
 *
 * Single interface for object storage so the rest of the app does not
 * care whether files live on the local filesystem (dev) or in S3 (prod).
 *
 * IMPLEMENT.md §4: every env var is in src/lib/env/registry.ts;
 * STORAGE_PROVIDER and STORAGE_LOCAL_PATH are registered there.
 */

export type StorageProvider = 'local' | 's3';

export interface StorageFile {
  /** Publicly accessible URL for the stored file. */
  url: string;
  /** The storage key (path) used to reference this file. */
  key: string;
  /** MIME type of the stored content. */
  contentType: string;
  /** File size in bytes. */
  size: number;
  /** When the file was uploaded. */
  uploadedAt: Date;
}

export interface StorageProviderInterface {
  /** The provider name ('local' | 's3'). */
  readonly name: StorageProvider;

  /**
   * Save a file to storage.
   * @param key - The storage key (path) for the file
   * @param data - File content as Buffer
   * @param contentType - MIME type of the file
   * @returns Public URL to access the file
   */
  save(key: string, data: Buffer, contentType: string): Promise<string>;

  /**
   * Delete a file from storage.
   * @param key - The storage key (path) of the file to delete
   */
  delete(key: string): Promise<void>;

  /**
   * Get the public URL for a file.
   * @param key - The storage key (path) of the file
   * @returns Public URL, or null if file doesn't exist
   */
  getUrl(key: string): Promise<string | null>;

  /**
   * Check if a file exists in storage.
   * @param key - The storage key (path) to check
   * @returns true if file exists, false otherwise
   */
  exists(key: string): Promise<boolean>;
}
