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
            if (content.includes('import * as z from "zod";\nimport { email } from "zod";\nz.email = email;')) {
                content = content.replace(/import \* as z from "zod";\nimport \{ email \} from "zod";\nz\.email = email;;?/g, 'import * as z from "zod";');
                updated = true;
            }
            if (content.includes('import * as z from "zod"')) {
                // replace import * as z with import z from "zod" or custom export
                content = content.replace(/import \* as z from "zod"/g, 'import z from "zod"');
                updated = true;
            }
            if (updated) {
                fs.writeFileSync(fullPath, content, "utf8");
                console.log("Updated import in", fullPath);
            }
        }
    });
}
walk("node_modules/better-auth/dist");
