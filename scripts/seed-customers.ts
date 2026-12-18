import Database from 'better-sqlite3';

const db = new Database('./dev.db');

const customers = [
  { id: 'cuid_customer_01', email: 'kwame.mensah@example.com', fullName: 'Kwame Mensah', firstName: 'Kwame', lastName: 'Mensah', phone: '+233241234567' },
  { id: 'cuid_customer_02', email: 'abena.owusu@example.com', fullName: 'Abena Owusu', firstName: 'Abena', lastName: 'Owusu', phone: '+233209876543' }
];

for (const cust of customers) {
  const existing = db.prepare('SELECT id FROM "Customer" WHERE email = ?').get(cust.email);
  if (!existing) {
    db.prepare(`
      INSERT INTO "Customer" (id, email, fullName, firstName, lastName, phone, emailVerified, mfaEnabled, accountType, verificationStatus, dateOfBirth, residentialAddress, ghanaPostGpsCode, idType, idNumber, licenseNumber, licenseExpiry, failedLoginAttempts, createdAt, updatedAt)
      VALUES (?, ?, ?, ?, ?, ?, 1, 0, 'INDIVIDUAL', 'VERIFIED', '1990-01-01', 'Accra, Ghana', 'GA-123-4567', 'GHANA_CARD', 'GHA-123456789-0', 'DL-98765432', '2030-01-01', 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).run(cust.id, cust.email, cust.fullName, cust.firstName, cust.lastName, cust.phone);
    console.log(`Seeded customer: ${cust.fullName}`);
  }
}

db.close();
