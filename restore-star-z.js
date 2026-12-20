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
            // replace `import { z } from "zod"` with `import * as z from "zod"`
            if (content.includes('import { z } from "zod"')) {
                content = content.replace(/import \{ z \} from "zod"/g, 'import * as z from "zod"');
                updated = true;
            }
            if (content.includes("import { z } from 'zod'")) {
                content = content.replace(/import \{ z \} from 'zod'/g, "import * as z from 'zod'");
                updated = true;
            }
            if (updated) {
                fs.writeFileSync(fullPath, content, "utf8");
                console.log("Restored import * as z in", fullPath);
            }
        }
    });
}
walk("node_modules/better-auth/dist");
