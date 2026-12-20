const fs = require('fs');
const p = 'K:/car-rental-app/node_modules/zod/index.js';
fs.writeFileSync(p, `import * as z from "./v3/external.js";
export * from "./v3/external.js";
export { z, z as default };
`, 'utf8');
console.log("Forced zod/index.js to point to v3/external.js");
