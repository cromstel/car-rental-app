import Database from 'better-sqlite3';

const db = new Database('./prisma/dev.db');

// Insert a seeded admin user if not present
const adminEmail = 'admin@cit-car-rentals.example';
const existing = db.prepare('SELECT id FROM "User" WHERE email = ?').get(adminEmail);

if (!existing) {
  const id = 'cuid_admin_user_seed_01';
  db.prepare(`
    INSERT INTO "User" (id, fullName, role, department, email, emailVerified, mfaEnabled, failedLoginAttempts, active, createdAt, updatedAt)
    VALUES (?, ?, ?, ?, ?, 1, 0, 0, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
  `).run(id, 'System Administrator', 'ADMIN', 'EXECUTIVE', adminEmail);

  db.prepare(`
    INSERT INTO "StaffAccount" (id, userId, issuer, providerId, accountId, password, createdAt, updatedAt)
    VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
  `).run('cuid_staff_account_01', id, 'local:credential', 'credential', id, '$2a$10$dummyhashforseedpurposesonlyabcdefghijklmnopqrstu');

  console.log('Successfully seeded administrator into prisma/dev.db');
} else {
  console.log('Administrator already exists in prisma/dev.db');
}

db.close();
