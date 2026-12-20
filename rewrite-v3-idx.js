const fs = require('fs');
const p = 'K:/car-rental-app/node_modules/zod/v3/index.js';
fs.writeFileSync(p, `export * from "./external.js";
import * as z from "./external.js";
export { z, z as default };
`, 'utf8');
console.log("Updated zod/v3/index.js to export default z");
