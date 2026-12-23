import Database from 'better-sqlite3';

const db = new Database('./prisma/dev.db');
const staffCount = db.prepare('SELECT COUNT(*) as count FROM "User"').get().count;
const customerCount = db.prepare('SELECT COUNT(*) as count FROM "Customer"').get().count;
const staffUsers = db.prepare('SELECT email, role, department FROM "User"').all();
const customers = db.prepare('SELECT email, fullName FROM "Customer"').all();
console.log(JSON.stringify({ staffCount, customerCount, staffUsers, customers }, null, 2));
db.close();
