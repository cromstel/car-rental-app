/**
 * Storage abstraction layer — Phase 1.1.
 *
 * Unified exports for the storage provider system.
 * Usage:
 *   import { getStorageProvider } from '@/lib/storage';
 *   const url = await getStorageProvider().save(key, buffer, 'image/webp');
 */

// Types
export type { StorageProvider, StorageFile, StorageProviderInterface } from './types';

// Provider implementations
export { createLocalStorageProvider, getDefaultLocalStorageProvider } from './local';

// Factory
export {
  getStorageProviderType,
  createStorageProvider,
  getStorageProvider,
  resetStorageProvider,
  type StorageProviderType,
} from './factory';
