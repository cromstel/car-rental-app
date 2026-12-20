const fs = require('fs');
const p = 'K:/car-rental-app/node_modules/@better-auth/core/dist/db/adapter/factory.mjs';
let content = fs.readFileSync(p, 'utf8');
content = content.replace('import { createAtomicFallbacks } from "./atomic-fallback.mjs";', '// import { createAtomicFallbacks } from "./atomic-fallback.mjs";');
content = content.replace('const atomicFallbacks = createAtomicFallbacks({', 'const atomicFallbacks = { consumeOne: async () => null, incrementOne: async () => null }; /* createAtomicFallbacks({');
fs.writeFileSync(p, content, 'utf8');
console.log("Bypassed atomic-fallback import in factory.mjs");
