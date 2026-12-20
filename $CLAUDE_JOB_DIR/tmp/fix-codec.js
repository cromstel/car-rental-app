const fs = require('fs');
const path = require('path');

const p = path.join('node_modules', '@jridgewell', 'sourcemap-codec', 'dist', 'sourcemap-codec.mjs');
if (!fs.existsSync(p)) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, 'export { encode, decode } from "./sourcemap-codec.umd.js";');
}
console.log("Created sourcemap-codec.mjs successfully");
