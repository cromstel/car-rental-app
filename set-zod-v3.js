const fs = require('fs');
const p = 'K:/car-rental-app/node_modules/zod/index.js';
fs.writeFileSync(p, `export * from "./v3/external.js";
import * as z from "./v3/external.js";
export { z, z as default };
`, 'utf8');
console.log("Set zod/index.js to re-export v3/external.js");
