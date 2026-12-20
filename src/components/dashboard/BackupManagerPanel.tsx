'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import {
  Database,
  Download,
  RotateCcw,
  Trash2,
  Plus,
  AlertTriangle,
  ShieldCheck,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import {
  useBackups,
  useCreateBackup,
  useRestoreBackup,
  useDeleteBackup,
  type BackupMetadata,
} from '@/hooks/useBackups';

export const BackupManagerPanel = () => {
  const { data, isLoading, error } = useBackups();
  const createBackup = useCreateBackup();
  const restoreBackup = useRestoreBackup();
  const deleteBackup = useDeleteBackup();

  const [selectedBackupForRestore, setSelectedBackupForRestore] = useState<BackupMetadata | null>(
    null,
  );
  const [selectedBackupForDelete, setSelectedBackupForDelete] = useState<BackupMetadata | null>(
    null,
  );

  const handleCreate = () => {
    createBackup.mutate(undefined, {
      onSuccess: () => toast.success('Database backup created successfully'),
      onError: (err) => toast.error(err instanceof Error ? err.message : 'Failed to create backup'),
    });
  };

  const handleRestoreConfirm = () => {
    if (!selectedBackupForRestore) return;
    restoreBackup.mutate(selectedBackupForRestore.filename, {
      onSuccess: () => {
        toast.success(`Successfully restored database from ${selectedBackupForRestore.filename}`);
        setSelectedBackupForRestore(null);
      },
      onError: (err) =>
        toast.error(err instanceof Error ? err.message : 'Failed to restore database'),
    });
  };

  const handleDeleteConfirm = () => {
    if (!selectedBackupForDelete) return;
    deleteBackup.mutate(selectedBackupForDelete.filename, {
      onSuccess: () => {
        toast.success('Backup deleted successfully');
        setSelectedBackupForDelete(null);
      },
      onError: (err) => toast.error(err instanceof Error ? err.message : 'Failed to delete backup'),
    });
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Database Backups & Snapshots</h2>
          <p className="text-sm text-muted-foreground">
            Generate secure point-in-time snapshots, download archive copies, or restore production
            state.
          </p>
        </div>
        <Button onClick={handleCreate} disabled={createBackup.isPending}>
          <Plus className="mr-2 h-4 w-4" />
          {createBackup.isPending ? 'Creating Backup...' : 'Create Backup Now'}
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Database className="h-5 v-5 text-primary" />
            Available Backups
          </CardTitle>
          <CardDescription>
            Backups include complete records for customers, bookings, vehicles, payments, invoices,
            and incidents.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Loading backups...</p>
          ) : error ? (
            <p className="py-8 text-center text-sm text-destructive">
              Failed to load backup records.
            </p>
          ) : data?.backups.length === 0 ? (
            <div className="py-12 text-center">
              <Database className="mx-auto h-12 w-12 text-muted-foreground/50" />
              <p className="mt-2 text-sm font-medium text-muted-foreground">No backups found</p>
              <p className="text-xs text-muted-foreground">
                Click &quot;Create Backup Now&quot; to generate your first snapshot.
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Filename</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Size</TableHead>
                  <TableHead>Created At</TableHead>
                  <TableHead>Records Summary</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data?.backups.map((backup) => (
                  <TableRow key={backup.filename}>
                    <TableCell className="font-medium text-foreground">{backup.filename}</TableCell>
                    <TableCell>
                      <Badge variant={backup.type === 'sqlite' ? 'secondary' : 'outline'}>
                        {backup.type.toUpperCase()}
                      </Badge>
                    </TableCell>
                    <TableCell>{formatSize(backup.sizeBytes)}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {new Date(backup.createdAt).toLocaleString()}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {Object.entries(backup.recordCounts)
                        .map(([k, v]) => `${k}: ${v}`)
                        .join(' · ')}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button variant="outline" size="sm" asChild>
                          <a
                            href={`/api/admin/backups/download?filename=${encodeURIComponent(backup.filename)}`}
                            download
                          >
                            <Download className="mr-1 h-3.5 w-3.5" />
                            Download
                          </a>
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setSelectedBackupForRestore(backup)}
                        >
                          <RotateCcw className="mr-1 h-3.5 w-3.5" />
                          Restore
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                          onClick={() => setSelectedBackupForDelete(backup)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Restore Confirmation Dialog */}
      <Dialog
        open={selectedBackupForRestore !== null}
        onOpenChange={(open) => !open && setSelectedBackupForRestore(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              Confirm Database Restore
            </DialogTitle>
            <DialogDescription>
              You are about to restore the database state from{' '}
              <span className="font-semibold text-foreground">
                {selectedBackupForRestore?.filename}
              </span>
              .
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive-foreground space-y-2">
            <p className="font-medium">
              Warning: This will overwrite current database records with snapshot data.
            </p>
            <p className="text-xs">
              Ensure you have created a fresh backup before proceeding with a restoration.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSelectedBackupForRestore(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={restoreBackup.isPending}
              onClick={handleRestoreConfirm}
            >
              {restoreBackup.isPending ? 'Restoring...' : 'Proceed with Restore'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={selectedBackupForDelete !== null}
        onOpenChange={(open) => !open && setSelectedBackupForDelete(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Backup File</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete{' '}
              <span className="font-semibold text-foreground">
                {selectedBackupForDelete?.filename}
              </span>
              ? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSelectedBackupForDelete(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={deleteBackup.isPending}
              onClick={handleDeleteConfirm}
            >
              {deleteBackup.isPending ? 'Deleting...' : 'Delete Backup'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
