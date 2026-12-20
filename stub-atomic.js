const fs = require('fs');
const p = 'K:/car-rental-app/node_modules/@better-auth/core/dist/db/adapter/atomic-fallback.mjs';
fs.writeFileSync(p, `import { BetterAuthError } from "../../error/index.mjs";
import * as z from "zod";
export const createAtomicFallbacks = () => ({});
`, 'utf8');
console.log("Completely stubbed out createAtomicFallbacks");
