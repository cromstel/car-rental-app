const fs = require('fs');
const p = 'K:/car-rental-app/node_modules/zod/index.js';
fs.writeFileSync(p, 'export * from "./index.d.ts";\nexport * from "./lib/index.js";\nimport * as z from "./lib/index.js";\nexport { z, z as default };\n', 'utf8');
console.log("Rewrote zod/index.js");
