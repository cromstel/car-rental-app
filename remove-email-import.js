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
            // remove `import { email } from "zod"` if present
            if (content.includes("import { email } from \"zod\"")) {
                content = content.replace(/import \{ email \} from "zod";\n?/g, '');
                updated = true;
            }
            if (updated) {
                fs.writeFileSync(fullPath, content, "utf8");
                console.log("Removed import { email } from", fullPath);
            }
        }
    });
}
walk("node_modules/better-auth/dist");
