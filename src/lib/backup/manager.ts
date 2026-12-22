import fs from 'fs';
import path from 'path';
import { prisma } from '@/lib/db/prisma';

export const BACKUP_DIR = path.join(process.cwd(), 'backups');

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

/**
 * Ensure backup directory exists.
 */
export const ensureBackupDir = () => {
  if (!fs.existsSync(BACKUP_DIR)) {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
  }
};

/**
 * List all available backups with metadata.
 */
export const getAvailableBackups = (): BackupMetadata[] => {
  ensureBackupDir();
  const files = fs.readdirSync(BACKUP_DIR);
  const backups: BackupMetadata[] = [];

  for (const file of files) {
    if (file.endsWith('.db') || file.endsWith('.json')) {
      const filePath = path.join(BACKUP_DIR, file);
      const stats = fs.statSync(filePath);

      let recordCounts = {
        customers: 0,
        bookings: 0,
        vehicles: 0,
        payments: 0,
        invoices: 0,
        incidents: 0,
      };
      if (file.endsWith('.json')) {
        try {
          const content = fs.readFileSync(filePath, 'utf-8');
          const data = JSON.parse(content);
          if (data && data.recordCounts) {
            recordCounts = data.recordCounts;
          }
        } catch {
          // ignore parse errors
        }
      }

      backups.push({
        filename: file,
        sizeBytes: stats.size,
        createdAt: stats.birthtime.toISOString(),
        type: file.endsWith('.db') ? 'sqlite' : 'json',
        recordCounts,
      });
    }
  }

  // Sort by newest first
  return backups.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
};

/**
 * Create a full database backup (SQLite file copy + comprehensive JSON export).
 */
export async function createBackup(): Promise<BackupMetadata> {
  ensureBackupDir();
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');

  const [customers, bookings, vehicles, payments, invoices, incidents] = await Promise.all([
    prisma.customer.findMany(),
    prisma.booking.findMany(),
    prisma.vehicle.findMany(),
    prisma.payment.findMany(),
    prisma.invoice.findMany(),
    prisma.incident.findMany(),
  ]);

  const recordCounts = {
    customers: customers.length,
    bookings: bookings.length,
    vehicles: vehicles.length,
    payments: payments.length,
    invoices: invoices.length,
    incidents: incidents.length,
  };

  const jsonSnapshot = {
    version: '1.0',
    createdAt: new Date().toISOString(),
    recordCounts,
    data: {
      customers,
      bookings,
      vehicles,
      payments,
      invoices,
      incidents,
    },
  };

  const jsonFilename = `backup-${timestamp}.json`;
  const jsonPath = path.join(BACKUP_DIR, jsonFilename);
  fs.writeFileSync(jsonPath, JSON.stringify(jsonSnapshot, null, 2), 'utf-8');

  const dbUrl = process.env.DATABASE_URL || '';
  if (dbUrl.startsWith('file:')) {
    const dbFilePath = dbUrl.replace('file:', '').trim();
    const resolvedDbPath = path.resolve(/* turbopackIgnore: true */ process.cwd(), dbFilePath);
    if (fs.existsSync(resolvedDbPath)) {
      const sqliteFilename = `backup-${timestamp}.db`;
      const sqlitePath = path.join(BACKUP_DIR, sqliteFilename);
      fs.copyFileSync(resolvedDbPath, sqlitePath);
    }
  }

  const stats = fs.statSync(jsonPath);
  return {
    filename: jsonFilename,
    sizeBytes: stats.size,
    createdAt: new Date().toISOString(),
    type: 'json',
    recordCounts,
  };
}

/**
 * Restore database from a backup file (JSON snapshot or SQLite file).
 */
export async function restoreBackup(filename: string): Promise<boolean> {
  ensureBackupDir();
  const filePath = path.join(BACKUP_DIR, filename);
  const resolved = path.resolve(filePath);
  if (!resolved.startsWith(path.resolve(BACKUP_DIR)) || !fs.existsSync(resolved)) {
    throw new Error('Backup file not found');
  }

  if (filename.endsWith('.json')) {
    const content = fs.readFileSync(resolved, 'utf-8');
    const snapshot = JSON.parse(content);
    if (!snapshot || !snapshot.data) {
      throw new Error('Invalid JSON backup format');
    }

    const {
      customers = [],
      vehicles = [],
      bookings = [],
      payments = [],
      invoices = [],
      incidents = [],
    } = snapshot.data;

    // Perform restoration inside a Prisma transaction or ordered upserts/creations
    await prisma.$transaction(async (tx) => {
      // Clear dependent tables first or upsert records
      // To ensure a clean restore matching snapshot, we can upsert or create records safely.
      // Since foreign keys exist, let's upsert records in dependency order:
      // 1. Customers, Vehicles
      // 2. Bookings, Invoices, Incidents
      // 3. Payments

      for (const c of customers) {
        const fixedC = {
          ...c,
          accountType: c.accountType === 'INDIVIDUAL' ? 'PRIVATE' : c.accountType,
        };
        await tx.customer.upsert({
          where: { id: fixedC.id },
          create: fixedC,
          update: fixedC,
        });
      }

      for (const v of vehicles) {
        await tx.vehicle.upsert({
          where: { id: v.id },
          create: v,
          update: v,
        });
      }

      for (const b of bookings) {
        await tx.booking.upsert({
          where: { id: b.id },
          create: b,
          update: b,
        });
      }

      for (const inv of invoices) {
        await tx.invoice.upsert({
          where: { id: inv.id },
          create: inv,
          update: inv,
        });
      }

      for (const inc of incidents) {
        await tx.incident.upsert({
          where: { id: inc.id },
          create: inc,
          update: inc,
        });
      }

      for (const p of payments) {
        await tx.payment.upsert({
          where: { id: p.id },
          create: p,
          update: p,
        });
      }
    });

    return true;
  }
  if (filename.endsWith('.db')) {
    // SQLite file restore: replace dev.db if DATABASE_URL points to it
    const dbUrl = process.env.DATABASE_URL || '';
    if (!dbUrl.startsWith('file:')) {
      throw new Error('SQLite file restore is only supported for SQLite databases');
    }
    const dbFilePath = dbUrl.replace('file:', '').trim();
    const resolvedDbPath = path.resolve(/* turbopackIgnore: true */ process.cwd(), dbFilePath);

    // Disconnect prisma connection before replacing file if needed, or copy file over
    fs.copyFileSync(resolved, resolvedDbPath);
    return true;
  }

  throw new Error('Unsupported backup file format');
}

/**
 * Delete a backup file.
 */
export const deleteBackup = (filename: string): boolean => {
  ensureBackupDir();
  const filePath = path.join(BACKUP_DIR, filename);
  const resolved = path.resolve(filePath);
  if (!resolved.startsWith(path.resolve(BACKUP_DIR))) {
    throw new Error('Invalid backup path');
  }
  if (fs.existsSync(resolved)) {
    fs.unlinkSync(resolved);
    return true;
  }
  return false;
};

/**
 * Save an uploaded backup file.
 */
export async function saveUploadedBackup(file: File): Promise<BackupMetadata> {
  ensureBackupDir();
  const safeName = file.name.replace(/[^a-zA-Z0-9_.-]/g, '_');
  const filename =
    safeName.endsWith('.json') || safeName.endsWith('.db') ? safeName : `${safeName}.json`;
  const filePath = path.join(BACKUP_DIR, filename);
  const buffer = Buffer.from(await file.arrayBuffer());
  fs.writeFileSync(filePath, buffer);

  const stats = fs.statSync(filePath);
  let recordCounts = {
    customers: 0,
    bookings: 0,
    vehicles: 0,
    payments: 0,
    invoices: 0,
    incidents: 0,
  };
  if (filename.endsWith('.json')) {
    try {
      const content = fs.readFileSync(filePath, 'utf-8');
      const data = JSON.parse(content);
      if (data && data.recordCounts) {
        recordCounts = data.recordCounts;
      }
    } catch {
      // ignore parse errors
    }
  }

  return {
    filename,
    sizeBytes: stats.size,
    createdAt: stats.birthtime.toISOString(),
    type: filename.endsWith('.db') ? 'sqlite' : 'json',
    recordCounts,
  };
}
