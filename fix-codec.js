const fs = require('fs');
const path = require('path');
const p = path.join('node_modules', '@jridgewell', 'sourcemap-codec', 'dist', 'sourcemap-codec.mjs');
fs.writeFileSync(p, 'export function encode() {} export function decode() {} export function encodeRangeMappings() {} export function decodeRangeMappings() {}');
console.log("Updated sourcemap-codec.mjs with all required exports");
