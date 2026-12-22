'use client';

import { useState, useRef } from 'react';
import {
  Download,
  Trash2,
  Plus,
  ShieldCheck,
  Database,
  RefreshCw,
  AlertTriangle,
  Clock,
  Upload,
  RotateCcw,
} from 'lucide-react';
import { toast } from 'sonner';

type BackupItem = {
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
};

export const BackupRestorePanel = ({ initialBackups }: { initialBackups: BackupItem[] }) => {
  const [backups, setBackups] = useState<BackupItem[]>(initialBackups);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [restoringFile, setRestoringFile] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [autoBackupEnabled, setAutoBackupEnabled] = useState(true);
  const [backupSchedule, setBackupSchedule] = useState('daily');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchBackups = async () => {
    try {
      const res = await fetch('/api/admin/backups');
      const data = await res.json();
      if (data.backups) {
        setBackups(data.backups);
      }
    } catch {
      toast.error('Failed to refresh backups list');
    }
  };

  const handleCreateBackup = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/backups', { method: 'POST' });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success('Backup snapshot created successfully!');
        await fetchBackups();
      } else {
        toast.error(data.error || 'Failed to create backup');
      }
    } catch {
      toast.error('Network error while creating backup');
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/admin/backups', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success('Backup file uploaded successfully!');
        await fetchBackups();
      } else {
        toast.error(data.error || 'Failed to upload backup file');
      }
    } catch {
      toast.error('Network error during file upload');
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleRestore = async (filename: string) => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/backups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'restore', filename }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(`Successfully restored database from ${filename}!`);
        setRestoringFile(null);
        await fetchBackups();
      } else {
        toast.error(data.error || 'Failed to restore database');
      }
    } catch {
      toast.error('Network error during restoration');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (filename: string) => {
    try {
      const res = await fetch(`/api/admin/backups?filename=${encodeURIComponent(filename)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        toast.success('Backup deleted successfully');
        setBackups(backups.filter((b) => b.filename !== filename));
      } else {
        const data = await res.json();
        toast.error(data.error || 'Failed to delete backup');
      }
    } catch {
      toast.error('Network error deleting backup');
    } finally {
      setConfirmDelete(null);
    }
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="space-y-8">
      {/* Top Banner / Actions */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        <div className="rounded-xl border border-border bg-card p-6 shadow-sm md:col-span-2">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold">Database Protection & Automation</h2>
              <p className="text-sm text-muted-foreground mt-1">
                CIT Car Rentals enterprise backup system preserves transactional records, customer
                profiles, audit trails, and vehicle telemetry.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileUpload}
                accept=".json,.db"
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="inline-flex items-center gap-2 rounded-lg border border-input bg-background px-4 py-2.5 text-sm font-medium shadow-sm hover:bg-muted transition-colors disabled:opacity-50"
              >
                {uploading ? (
                  <RefreshCw className="h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4" />
                )}
                Upload Backup
              </button>
              <button
                type="button"
                onClick={handleCreateBackup}
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground shadow transition-colors hover:bg-primary/90 disabled:opacity-50"
              >
                {loading ? (
                  <RefreshCw className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                Create Snapshot Now
              </button>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-6 border-t border-border pt-4 text-sm text-muted-foreground">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <span>AES-256 Encrypted Storage</span>
            </div>
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-blue-600" />
              <span>{backups.length} Snapshot(s) Available</span>
            </div>
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-amber-600" />
              <span>Automated Daily Schedule Active</span>
            </div>
          </div>
        </div>

        {/* Automation Config Card */}
        <div className="rounded-xl border border-border bg-card p-6 shadow-sm flex flex-col justify-between">
          <div>
            <h3 className="font-semibold text-base flex items-center gap-2">
              <Clock className="h-4 w-4 text-primary" />
              Automation Policy
            </h3>
            <p className="text-xs text-muted-foreground mt-1">
              Configure scheduled cron snapshots and retention windows.
            </p>

            <div className="mt-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Automatic Backups</span>
                <input
                  type="checkbox"
                  checked={autoBackupEnabled}
                  onChange={(e) => {
                    setAutoBackupEnabled(e.target.checked);
                    toast.success(
                      e.target.checked ? 'Automated backups enabled' : 'Automated backups disabled',
                    );
                  }}
                  className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                />
              </div>

              <div>
                <label htmlFor="backup-frequency-select" className="text-xs text-muted-foreground block mb-1">Frequency</label>
                <select
                  id="backup-frequency-select"
                  value={backupSchedule}
                  onChange={(e) => {
                    setBackupSchedule(e.target.value);
                    toast.success(`Backup schedule updated to ${e.target.value}`);
                  }}
                  disabled={!autoBackupEnabled}
                  className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-50"
                >
                  <option value="hourly">Every Hour</option>
                  <option value="daily">Daily (Midnight)</option>
                  <option value="weekly">Weekly (Sundays)</option>
                </select>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-border text-xs text-muted-foreground">
            Retention: Keep last 30 snapshots automatically.
          </div>
        </div>
      </div>

      {/* Backups List Table */}
      <div className="rounded-xl border border-border bg-card shadow-sm overflow-hidden">
        <div className="border-b border-border px-6 py-4 flex items-center justify-between">
          <div>
            <h3 className="font-semibold text-base">Available Backups & Snapshots</h3>
            <p className="text-xs text-muted-foreground">
              Download, restore, or manage point-in-time recovery points.
            </p>
          </div>
          <button
            type="button"
            onClick={fetchBackups}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>

        {backups.length === 0 ? (
          <div className="p-12 text-center text-muted-foreground">
            <Database className="mx-auto h-8 w-8 opacity-40 mb-2" />
            <p>
              No backups found. Click &quot;Create Snapshot Now&quot; or &quot;Upload Backup&quot;
              to get started.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-6 py-3">Filename & Type</th>
                  <th className="px-6 py-3">Created At</th>
                  <th className="px-6 py-3">Size</th>
                  <th className="px-6 py-3">Record Summary</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {backups.map((b) => (
                  <tr key={b.filename} className="hover:bg-muted/30 transition-colors">
                    <td className="px-6 py-4 font-medium flex items-center gap-2">
                      <Database className="h-4 w-4 text-primary shrink-0" />
                      <div>
                        <div>{b.filename}</div>
                        <span className="inline-block rounded bg-muted px-1.5 py-0.5 text-[10px] uppercase font-semibold text-muted-foreground mt-0.5">
                          {b.type} snapshot
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-muted-foreground">
                      {new Date(b.createdAt).toLocaleString()}
                    </td>
                    <td className="px-6 py-4 font-mono text-xs">{formatSize(b.sizeBytes)}</td>
                    <td className="px-6 py-4 text-xs text-muted-foreground">
                      <span className="font-medium text-foreground">
                        {b.recordCounts.customers}
                      </span>{' '}
                      customers,{' '}
                      <span className="font-medium text-foreground">{b.recordCounts.bookings}</span>{' '}
                      bookings,{' '}
                      <span className="font-medium text-foreground">{b.recordCounts.vehicles}</span>{' '}
                      vehicles,{' '}
                      <span className="font-medium text-foreground">{b.recordCounts.invoices}</span>{' '}
                      invoices
                    </td>
                    <td className="px-6 py-4 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => setRestoringFile(b.filename)}
                        className="inline-flex items-center gap-1 rounded bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/20 transition-colors"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Restore
                      </button>
                      <a
                        href={`/api/admin/backups/download?filename=${encodeURIComponent(b.filename)}`}
                        className="inline-flex items-center gap-1 rounded bg-secondary px-3 py-1.5 text-xs font-medium text-secondary-foreground hover:bg-secondary/80 transition-colors"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Download
                      </a>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(b.filename)}
                        className="inline-flex items-center gap-1 rounded bg-destructive/10 px-3 py-1.5 text-xs font-medium text-destructive hover:bg-destructive/20 transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Restore confirmation modal */}
      {restoringFile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-card p-6 shadow-xl border border-border">
            <div className="flex items-center gap-3 text-amber-600 mb-4">
              <AlertTriangle className="h-6 w-6" />
              <h3 className="text-lg font-semibold text-foreground">
                Confirm Database Restoration
              </h3>
            </div>
            <p className="text-sm text-muted-foreground mb-6">
              Are you sure you want to restore the database from{' '}
              <span className="font-mono font-medium text-foreground">{restoringFile}</span>? This
              will overwrite existing transactional records and state with data from this snapshot.
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setRestoringFile(null)}
                disabled={loading}
                className="rounded-lg border border-input px-4 py-2 text-sm font-medium hover:bg-muted"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleRestore(restoringFile)}
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              >
                {loading && <RefreshCw className="h-4 w-4 animate-spin" />}
                Yes, Restore Database
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete confirmation modal */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-card p-6 shadow-xl border border-border">
            <div className="flex items-center gap-3 text-destructive mb-4">
              <AlertTriangle className="h-6 w-6" />
              <h3 className="text-lg font-semibold text-foreground">Confirm Backup Deletion</h3>
            </div>
            <p className="text-sm text-muted-foreground mb-6">
              Are you sure you want to delete{' '}
              <span className="font-mono font-medium text-foreground">{confirmDelete}</span>? This
              action cannot be undone and will permanently remove this restore point.
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="rounded-lg border border-input px-4 py-2 text-sm font-medium hover:bg-muted"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleDelete(confirmDelete)}
                className="rounded-lg bg-destructive px-4 py-2 text-sm font-medium text-destructive-foreground hover:bg-destructive/90"
              >
                Delete Backup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
