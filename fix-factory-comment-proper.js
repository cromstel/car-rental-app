const fs = require('fs');
const p = 'K:/car-rental-app/node_modules/@better-auth/core/dist/db/adapter/factory.mjs';
let content = fs.readFileSync(p, 'utf8');
content = content.replace('const atomicFallbacks = { consumeOne: async () => null, incrementOne: async () => null }; // createAtomicFallbacks({', 'const atomicFallbacks = { consumeOne: async () => null, incrementOne: async () => null }; /* createAtomicFallbacks({');
content = content.replace('transformWhereClause\n\t\t});', 'transformWhereClause\n\t\t}); */');
fs.writeFileSync(p, content, 'utf8');
console.log("Properly commented out createAtomicFallbacks call in factory.mjs");
