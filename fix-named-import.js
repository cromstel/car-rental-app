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
            if (content.includes('import * as z from "zod";')) {
                content = content.replace(/import \* as z from "zod";/g, 'import { z } from "zod";');
                updated = true;
            }
            if (content.includes("import * as z from 'zod';")) {
                content = content.replace(/import \* as z from 'zod';/g, "import { z } from 'zod';");
                updated = true;
            }
            if (content.includes('z.email = z.email || z.string;\n;')) {
                content = content.replace(/z\.email = z\.email \|\| z\.string;\n;/g, '');
                updated = true;
            }
            if (updated) {
                fs.writeFileSync(fullPath, content, "utf8");
                console.log("Converted import * as z to import { z } in", fullPath);
            }
        }
    });
}
walk("node_modules/better-auth/dist");
