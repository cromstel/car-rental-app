const fs = require('fs');
const path = require('path');
const v3IndexPath = path.join('node_modules', 'zod', 'v3', 'index.js');
fs.writeFileSync(v3IndexPath, `export * from "./external.js";
import * as z from "./external.js";
export { z };
export default z;
`);
console.log("Updated zod/v3/index.js");
