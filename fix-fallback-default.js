const fs = require('fs');
const p = 'node_modules/@better-auth/core/dist/db/adapter/atomic-fallback.mjs';
if (fs.existsSync(p)) {
  let content = fs.readFileSync(p, 'utf8');
  content = content.replace('import * as z from "zod";', 'import z from "zod";');
  fs.writeFileSync(p, content, 'utf8');
  console.log("Successfully replaced import * as z with import z in atomic-fallback.mjs");
}
