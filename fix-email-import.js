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
            // Instead of importing email from zod, assign z.email = z.string
            if (content.includes("import { email } from \"zod\";\nz.email = email;")) {
                content = content.replace(/import \{ email \} from "zod";\nz\.email = email;/g, 'z.email = z.email || z.string;');
                updated = true;
            }
            if (content.includes("import { email } from 'zod';\nz.email = email;")) {
                content = content.replace(/import \{ email \} from 'zod';\nz\.email = email;/g, "z.email = z.email || z.string;");
                updated = true;
            }
            if (updated) {
                fs.writeFileSync(fullPath, content, "utf8");
                console.log("Fixed email import in", fullPath);
            }
        }
    });
}
walk("node_modules/better-auth/dist");
