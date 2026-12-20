const fs = require('fs');
const path = require('path');
const p = path.join('node_modules', '@better-auth', 'core', 'dist', 'db', 'adapter', 'atomic-fallback.mjs');
if (fs.existsSync(p)) {
  let content = fs.readFileSync(p, 'utf8');
  content = content.replace('import * as z from "zod";', 'import * as z from "../../../../../zod/index.js";');
  fs.writeFileSync(p, content, 'utf8');
  console.log("Written successfully with relative path");
}
