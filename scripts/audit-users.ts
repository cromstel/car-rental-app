import Database from 'better-sqlite3';

const db = new Database('./dev.db', { readonly: true });

try {
  const staffUsers = db.prepare('SELECT email, role, department, \"fullName\" FROM \"User\"').all();
  const customers = db.prepare('SELECT email, \"fullName\" FROM \"Customer\"').all();

  console.log(`=== DATABASE SEED AUDIT ===`);
  console.log(`Staff Users Count: ${staffUsers.length}`);
  console.log(`Customer Accounts Count: ${customers.length}`);

  console.log('\n--- Staff / Admin Users ---');
  if (staffUsers.length === 0) {
    console.log('No staff users found.');
  } else {
    staffUsers.forEach((user: any, idx: number) => {
      console.log(`${idx + 1}. Name: ${user.fullName} | Email: ${user.email} | Role: ${user.role} | Department: ${user.department}`);
    });
  }

  console.log('\n--- Customer Accounts ---');
  if (customers.length === 0) {
    console.log('No customer accounts found.');
  } else {
    customers.forEach((cust: any, idx: number) => {
      console.log(`${idx + 1}. Name: ${cust.fullName} | Email: ${cust.email}`);
    });
  }
} catch (e: any) {
  console.error('Error querying database:', e.message);
} finally {
  db.close();
}
