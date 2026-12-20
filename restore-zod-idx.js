const fs = require('fs');
const p = 'K:/car-rental-app/node_modules/zod/index.js';
fs.writeFileSync(p, `export * from "./lib/index.js";
import * as z from "./lib/index.js";
export { z, z as default };
`, 'utf8');
console.log("Restored zod/index.js to lib/index.js");
