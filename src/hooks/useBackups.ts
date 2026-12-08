'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

export interface BackupMetadata {
  filename: string;
  sizeBytes: number;
  createdAt: string;
  type: 'sqlite' | 'json';
  recordCounts: {
    customers: number;
    bookings: number;
    vehicles: number;
    payments: number;
    invoices: number;
    incidents: number;
  };
}

const fetchBackups = async (): Promise<{ backups: BackupMetadata[] }> => {
  const response = await fetch('/api/admin/backup');
  if (!response.ok) throw new Error('Failed to load backups');
  return response.json();
};

export const useBackups = () =>
  useQuery({ queryKey: ['admin-backups'], queryFn: fetchBackups, refetchInterval: 10000 });

export const useCreateBackup = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const response = await fetch('/api/admin/backup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'backup' }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error || 'Failed to create backup');
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-backups'] });
    },
  });
};

export const useRestoreBackup = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (filename: string) => {
      const response = await fetch('/api/admin/backup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'restore', filename }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error || 'Failed to restore backup');
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-backups'] });
    },
  });
};

export const useDeleteBackup = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (filename: string) => {
      const response = await fetch(`/api/admin/backup?filename=${encodeURIComponent(filename)}`, {
        method: 'DELETE',
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error || 'Failed to delete backup');
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-backups'] });
    },
  });
};
