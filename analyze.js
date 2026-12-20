const fs = require("fs");
const path = require("path");
function walk(dir) {
    fs.readdirSync(dir).forEach(file => {
        const fullPath = path.join(dir, file);
        if (fs.statSync(fullPath).isDirectory()) {
            walk(fullPath);
        } else if (file.endsWith(".mjs") || file.endsWith(".js") || file.endsWith(".ts")) {
            let content = fs.readFileSync(fullPath, "utf8");
            let updated = false;
            // remove `import * as z from "zod"` and replace with `import { z } from "zod"` or similar? Wait, Webpack checks named exports from zod.
            // If Webpack says: Attempted import error: 'email' is not exported from 'zod' (imported as 'z').
            // This means Webpack static analysis is parsing `import * as z from "zod"` and seeing references to `z.email`, but `email` is not a named export of `zod`.
            // In ESM static analysis, `import * as z from "zod"` treats `z` as a namespace object, but bundlers sometimes check if properties used on namespace imports exist on the exported module!
            // If we replace `z.email` with `z.string()` in those files, Webpack won't look for `email` export on `zod`!
        }
    });
}
walk("node_modules/better-auth/dist");
