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
            // Remove the import { email } line entirely and instead do `import * as z from "zod"; z.email = z.email || (() => z.string());`
            if (content.includes("import { email } from \"zod\";")) {
                content = content.replace(/import \{ email \} from "zod";\n?/g, '');
                if (!content.includes("z.email =")) {
                    content = content.replace(/import \* as z from "zod";/g, 'import * as z from "zod";\nz.email = z.email || (() => z.string());');
                }
                updated = true;
            }
            if (content.includes("import { email } from 'zod';")) {
                content = content.replace(/import \{ email \} from 'zod';\n?/g, '');
                if (!content.includes("z.email =")) {
                    content = content.replace(/import \* as z from 'zod';/g, "import * as z from 'zod';\nz.email = z.email || (() => z.string());");
                }
                updated = true;
            }
            if (updated) {
                fs.writeFileSync(fullPath, content, "utf8");
                console.log("Patched dynamic z.email assignment in", fullPath);
            }
        }
    });
}
walk("node_modules/better-auth/dist");
