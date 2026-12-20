const fs = require('fs');

const filePath = 'node_modules/better-auth/dist/plugins/two-factor/index.mjs';
let content = fs.readFileSync(filePath, 'utf8');
content = content.split('\n').map(line => {
    if (line.includes('const methodField = z.enum(["otp", "totp"]).default("totp").meta(')) {
        return '\t\tconst methodField = z.enum(["otp", "totp"]).default("totp");';
    }
    return line;
}).join('\n');
fs.writeFileSync(filePath, content, 'utf8');
console.log('Fixed successfully!');
