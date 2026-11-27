/**
 * Local filesystem storage provider — Phase 1.1.
 *
 * Stores files under a configurable base directory (STORAGE_LOCAL_PATH,
 * defaults to ./storage/uploads) and serves them via the Next.js
 * /api/storage/[key] route.
 *
 * This is the default provider for development environments.
 */

import { promises as fs } from 'fs';
import path from 'path';
import { StorageProviderInterface } from './types';

/**
 * Local storage provider configuration.
 */
interface LocalStorageConfig {
  /** Base directory for file storage. Resolves relative to process.cwd(). */
  basePath: string;
  /** Base URL for serving files (e.g., '/api/storage'). */
  publicBaseUrl: string;
}

/**
 * Create a local filesystem storage provider.
 *
 * @param config - Configuration with basePath and publicBaseUrl
 * @returns StorageProviderInterface implementation
 */
export function createLocalStorageProvider(config: LocalStorageConfig): StorageProviderInterface {
  const { basePath, publicBaseUrl } = config;

  // Ensure base directory exists
  const ensureBaseDir = async (): Promise<void> => {
    try {
      await fs.mkdir(basePath, { recursive: true });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') {
        throw error;
      }
    }
  };

  return {
    name: 'local' as const,

    async save(key: string, data: Buffer, contentType: string): Promise<string> {
      await ensureBaseDir();

      const filePath = path.join(basePath, key);
      const dir = path.dirname(filePath);

      // Create parent directories if needed
      await fs.mkdir(dir, { recursive: true });

      // Write the file
      await fs.writeFile(filePath, data);

      // Return public URL
      return `${publicBaseUrl}/${key}`;
    },

    async delete(key: string): Promise<void> {
      const filePath = path.join(basePath, key);

      try {
        await fs.unlink(filePath);
      } catch (error) {
        // If file doesn't exist, that's fine — idempotent delete
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
          throw error;
        }
      }
    },

    async getUrl(key: string): Promise<string | null> {
      const filePath = path.join(basePath, key);

      try {
        await fs.access(filePath);
        return `${publicBaseUrl}/${key}`;
      } catch {
        return null;
      }
    },

    async exists(key: string): Promise<boolean> {
      const filePath = path.join(basePath, key);

      try {
        await fs.access(filePath);
        return true;
      } catch {
        return false;
      }
    },
  };
}

/**
 * Default local storage provider using environment variables.
 * Reads STORAGE_LOCAL_PATH (defaults to ./storage/uploads) and
 * serves via /api/storage/[key].
 */
export function getDefaultLocalStorageProvider(): StorageProviderInterface {
  const basePath = process.env.STORAGE_LOCAL_PATH ?? './storage/uploads';
  const publicBaseUrl = '/api/storage';

  return createLocalStorageProvider({
    basePath: path.resolve(process.cwd(), basePath), // turbopackIgnore: true
    publicBaseUrl,
  });
}
