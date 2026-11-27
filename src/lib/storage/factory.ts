import { StorageProviderInterface } from './types';
import { getDefaultLocalStorageProvider } from './local';

export type StorageProviderType = 'local' | 's3';

export const getStorageProviderType = (): StorageProviderType => {
  const env = process.env.STORAGE_PROVIDER;
  if (env === 's3') return 's3';
  return 'local';
};

export function createStorageProvider(): StorageProviderInterface {
  const providerType = getStorageProviderType();

  switch (providerType) {
    case 's3':
      throw new Error('S3 storage provider requires optional packages');
    case 'local':
    default:
      return getDefaultLocalStorageProvider();
  }
}

let _storageProvider: StorageProviderInterface | null = null;

export const getStorageProvider = (): StorageProviderInterface => {
  if (!_storageProvider) {
    _storageProvider = createStorageProvider();
  }
  return _storageProvider;
};

export const resetStorageProvider = (): void => {
  _storageProvider = null;
};
