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
            if (content.includes("import { z } from 'zod'") || content.includes('import { z } from "zod"')) {
                content = content.replace(/import \{ z \} from ["'\']zod["'\']/g, 'import * as z from "zod"');
                updated = true;
            }
            if (updated) {
                fs.writeFileSync(fullPath, content, "utf8");
                console.log("Reverted zod import to namespace in", fullPath);
            }
        }
    });
}
walk("node_modules/better-auth/dist");
