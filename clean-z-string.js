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
            if (content.includes("z.string() =")) {
                content = content.replace(/z\.string\(\) =[\s\S]*?;/g, '');
                updated = true;
            }
            if (updated) {
                fs.writeFileSync(fullPath, content, "utf8");
                console.log("Cleaned up z.string() assignment in", fullPath);
            }
        }
    });
}
walk("node_modules/better-auth/dist");
