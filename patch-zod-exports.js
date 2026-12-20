const fs = require('fs');
const path = require('path');
const zodPkgPath = path.join('node_modules', 'zod', 'package.json');
if (fs.existsSync(zodPkgPath)) {
  let pkg = JSON.parse(fs.readFileSync(zodPkgPath, 'utf8'));
  pkg.exports["./v4/classic/external.js"] = "./v3/index.js";
  fs.writeFileSync(zodPkgPath, JSON.stringify(pkg, null, 2));
  console.log("Updated zod package.json to point to v3/index.js");
}
