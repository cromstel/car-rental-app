const fs = require('fs');
const p = 'K:/car-rental-app/node_modules/@better-auth/core/dist/db/adapter/atomic-fallback.mjs';
let content = fs.readFileSync(p, 'utf8');
content = content.replace('import * as z from "zod";', 'import * as z from "zod/index.js";');
fs.writeFileSync(p, content, 'utf8');
console.log("Written using absolute path");
