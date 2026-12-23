import Database from 'better-sqlite3';

const db = new Database('./dev.db', { readonly: true });
const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
console.log('Tables:', tables.map(t => t.name));
try {
  const staffCount = db.prepare('SELECT COUNT(*) as count FROM "User"').get().count;
  const customerCount = db.prepare('SELECT COUNT(*) as count FROM "Customer"').get().count;
  const staffUsers = db.prepare('SELECT email, role, department FROM "User"').all();
  const customers = db.prepare('SELECT email, fullName FROM "Customer"').all();
  console.log(JSON.stringify({ staffCount, customerCount, staffUsers, customers }, null, 2));
} catch (e) {
  console.log('Error querying tables:', e.message);
}
db.close();
