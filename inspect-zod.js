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
            // if it imports z and uses z.email, or if we want to ensure email is exported from zod
            if (content.includes("from \"zod\"") || content.includes("from 'zod'")) {
                // do nothing for now
            }
        }
    });
}
walk("node_modules/better-auth/dist");
