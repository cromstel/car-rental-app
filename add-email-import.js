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
            // Instead of `import * as z from "zod"`, let us use `import * as z from "zod"; export { email } from "zod";` or patch the import
            if (content.includes("import * as z from \"zod\"")) {
                content = content.replace(/import \* as z from \"zod\"/g, 'import * as z from "zod";\nimport { email } from "zod";');
                updated = true;
            }
            if (content.includes("import * as z from 'zod'")) {
                content = content.replace(/import \* as z from 'zod'/g, "import * as z from 'zod';\nimport { email } from 'zod';");
                updated = true;
            }
            if (updated) {
                fs.writeFileSync(fullPath, content, "utf8");
                console.log("Added import { email } alongside import * as z in", fullPath);
            }
        }
    });
}
walk("node_modules/better-auth/dist");
