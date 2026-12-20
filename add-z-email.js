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
            // replace `import * as z from "zod"` with `import * as z from "zod"; import { email } from "zod"; z.email = email;`
            if (content.includes("import * as z from \"zod\"") && !content.includes("z.email = email")) {
                content = content.replace(/import \* as z from \"zod\"/g, 'import * as z from "zod";\nimport { email } from "zod";\nz.email = email;');
                updated = true;
            }
            if (content.includes("import * as z from 'zod'") && !content.includes("z.email = email")) {
                content = content.replace(/import \* as z from '\''zod'\''/g, "import * as z from 'zod';\nimport { email } from 'zod';\nz.email = email;");
                updated = true;
            }
            if (updated) {
                fs.writeFileSync(fullPath, content, "utf8");
                console.log("Added z.email binding to", fullPath);
            }
        }
    });
}
walk("node_modules/better-auth/dist");
