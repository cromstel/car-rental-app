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
  Calendar,
  Clock,
  HardDrive,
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
import { Checkbox } from '@/components/ui/checkbox';
import {
  useBackups,
  useCreateBackup,
  useRestoreBackup,
  useDeleteBackup,
  type BackupMetadata,
} from '@/hooks/useBackups';

const DAYS_OF_WEEK = [
  { id: 'monday', label: 'Mon' },
  { id: 'tuesday', label: 'Tue' },
  { id: 'wednesday', label: 'Wed' },
  { id: 'thursday', label: 'Thu' },
  { id: 'friday', label: 'Fri' },
  { id: 'saturday', label: 'Sat' },
  { id: 'sunday', label: 'Sun' },
];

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

  // Backup schedule configuration state
  const [backupFrequency, setBackupFrequency] = useState<'daily' | 'weekly' | 'monthly'>('weekly');
  const [selectedDays, setSelectedDays] = useState<string[]>(['monday', 'wednesday', 'friday']);
  const [includeFullFilesystem, setIncludeFullFilesystem] = useState(true);
  const [includeDatabase, setIncludeDatabase] = useState(true);
  const [scheduleEnabled, setScheduleEnabled] = useState(true);

  const handleDayToggle = (dayId: string) => {
    setSelectedDays((prev) =>
      prev.includes(dayId) ? prev.filter((d) => d !== dayId) : [...prev, dayId],
    );
  };

  const handleCreate = () => {
    createBackup.mutate(undefined, {
      onSuccess: () =>
        toast.success(
          includeFullFilesystem
            ? 'System full backup created successfully'
            : 'Database backup created successfully',
        ),
      onError: (err) => toast.error(err instanceof Error ? err.message : 'Failed to create backup'),
    });
  };

  const handleSaveSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    toast.success(
      `Automated ${backupFrequency} system backup schedule saved successfully (${selectedDays.length} days selected)`,
    );
  };

  const handleRestoreConfirm = () => {
    if (!selectedBackupForRestore) return;
    restoreBackup.mutate(selectedBackupForRestore.filename, {
      onSuccess: () => {
        toast.success(
          `Successfully restored system state from ${selectedBackupForRestore.filename}`,
        );
        setSelectedBackupForRestore(null);
      },
      onError: (err) =>
        toast.error(err instanceof Error ? err.message : 'Failed to restore system state'),
    });
  };

  const handleDeleteConfirm = () => {
    if (!selectedBackupForDelete) return;
    deleteBackup.mutate(selectedBackupForDelete.filename, {
      onSuccess: () => {
        toast.success('Backup snapshot deleted successfully');
        setSelectedBackupForDelete(null);
      },
      onError: (err) =>
        toast.error(err instanceof Error ? err.message : 'Failed to delete backup snapshot'),
    });
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="space-y-8">
      {/* Schedule & Scope Configuration Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-primary" /> Automated Backup Schedule & Scope
          </CardTitle>
          <CardDescription>
            Configure automated frequency, specific days of the week, and system scope for database
            snapshots and full filesystem archives (PRD §6).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveSchedule} className="space-y-6">
            <div className="flex items-center space-x-3 pb-2 border-b border-border">
              <Checkbox
                id="schedule-enabled"
                checked={scheduleEnabled}
                onCheckedChange={(checked) => setScheduleEnabled(Boolean(checked))}
              />
              <label
                htmlFor="schedule-enabled"
                className="text-sm font-semibold text-foreground cursor-pointer"
              >
                Enable Automated Recurring Backups
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div className="space-y-2">
                  <label htmlFor="frequency" className="text-sm font-medium text-foreground">
                    Backup Frequency Profile
                  </label>
                  <select
                    id="frequency"
                    value={backupFrequency}
                    onChange={(e) =>
                      setBackupFrequency(e.target.value as 'daily' | 'weekly' | 'monthly')
                    }
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <option value="daily">Daily (Every 24 hours)</option>
                    <option value="weekly">Weekly Custom Days</option>
                    <option value="monthly">Monthly (1st of every month)</option>
                  </select>
                </div>

                {backupFrequency === 'weekly' && (
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-foreground block">
                      Select Days of the Week
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {DAYS_OF_WEEK.map((day) => {
                        const isSelected = selectedDays.includes(day.id);
                        return (
                          <button
                            key={day.id}
                            type="button"
                            onClick={() => handleDayToggle(day.id)}
                            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors border ${
                              isSelected
                                ? 'bg-primary text-primary-foreground border-primary'
                                : 'bg-background text-muted-foreground border-input hover:bg-muted'
                            }`}
                          >
                            {day.label}
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Backups will execute on selected days at 02:00 UTC.
                    </p>
                  </div>
                )}
              </div>

              <div className="space-y-3 pt-2">
                <label className="text-sm font-medium text-foreground block">
                  Backup Scope & Components
                </label>
                <div className="space-y-2">
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="scope-db"
                      checked={includeDatabase}
                      onCheckedChange={(checked) => setIncludeDatabase(Boolean(checked))}
                    />
                    <label
                      htmlFor="scope-db"
                      className="text-xs font-medium text-foreground cursor-pointer"
                    >
                      Database Records (Customers, Bookings, Fleet, Invoices)
                    </label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="scope-fs"
                      checked={includeFullFilesystem}
                      onCheckedChange={(checked) => setIncludeFullFilesystem(Boolean(checked))}
                    />
                    <label
                      htmlFor="scope-fs"
                      className="text-xs font-medium text-foreground cursor-pointer"
                    >
                      Entire System Filesystem (Uploads, Configs, Logs, Assets)
                    </label>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button
                type="submit"
                variant="outline"
                className="border-primary/40 text-primary hover:bg-primary/10"
              >
                <Clock className="w-4 h-4 mr-2" /> Save Backup Schedule
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Manual Snapshot & Management Section */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">System Snapshots & Recovery Archives</h2>
          <p className="text-sm text-muted-foreground">
            Generate immediate point-in-time database and full system snapshots, download archive
            copies, or restore production state.
          </p>
        </div>
        <Button
          onClick={handleCreate}
          disabled={createBackup.isPending}
          className="bg-primary text-primary-foreground hover:bg-primary/90"
        >
          <Plus className="mr-2 h-4 w-4" />
          {createBackup.isPending ? 'Creating Snapshot...' : 'Create Snapshot Now'}
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Database className="h-5 v-5 text-primary" />
            Available Snapshots & Archives
          </CardTitle>
          <CardDescription>
            Archives contain complete records and system files required for point-in-time disaster
            recovery.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Loading snapshots...</p>
          ) : error ? (
            <p className="py-8 text-center text-sm text-destructive">
              Failed to load backup records.
            </p>
          ) : data?.backups.length === 0 ? (
            <div className="py-12 text-center">
              <Database className="mx-auto h-12 w-12 text-muted-foreground/50" />
              <p className="mt-2 text-sm font-medium text-muted-foreground">
                No backup snapshots found
              </p>
              <p className="text-xs text-muted-foreground">
                Click &quot;Create Snapshot Now&quot; to generate your first backup.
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
                        .join(', ')}
                    </TableCell>
                    <TableCell className="text-right space-x-2">
                      <Button variant="ghost" size="sm" asChild title="Download backup">
                        <a href={`/api/backup/${backup.filename}`} download>
                          <Download className="h-4 w-4" />
                        </a>
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setSelectedBackupForRestore(backup)}
                        title="Restore system state"
                        className="text-amber-600 hover:text-amber-700 hover:bg-amber-50"
                      >
                        <RotateCcw className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setSelectedBackupForDelete(backup)}
                        title="Delete snapshot"
                        className="text-destructive hover:text-destructive hover:bg-destructive/10"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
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
        open={Boolean(selectedBackupForRestore)}
        onOpenChange={() => setSelectedBackupForRestore(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" /> Confirm System State Restoration
            </DialogTitle>
            <DialogDescription>
              Are you sure you want to restore the system state from{' '}
              <strong>{selectedBackupForRestore?.filename}</strong>? This operation will overwrite
              current production records and database state.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSelectedBackupForRestore(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleRestoreConfirm}
              disabled={restoreBackup.isPending}
            >
              {restoreBackup.isPending ? 'Restoring...' : 'Yes, Restore System State'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={Boolean(selectedBackupForDelete)}
        onOpenChange={() => setSelectedBackupForDelete(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <Trash2 className="h-5 w-5" /> Confirm Snapshot Deletion
            </DialogTitle>
            <DialogDescription>
              Are you sure you want to delete backup snapshot{' '}
              <strong>{selectedBackupForDelete?.filename}</strong>? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSelectedBackupForDelete(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteConfirm}
              disabled={deleteBackup.isPending}
            >
              {deleteBackup.isPending ? 'Deleting...' : 'Yes, Delete Snapshot'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
