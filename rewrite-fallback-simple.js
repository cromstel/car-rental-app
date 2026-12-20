const fs = require('fs');
const p = 'K:/car-rental-app/node_modules/@better-auth/core/dist/db/adapter/atomic-fallback.mjs';
fs.writeFileSync(p, `import { BetterAuthError } from "../../error/index.mjs";
import * as zNamespace from "zod";
const z = zNamespace.default || zNamespace;
const MAX_ATTEMPTS = 5;
const scalar = z.union([
	z.string(),
	z.number(),
	z.boolean(),
	z.date()
]).nullable();
const readSchema = z.record(z.string(), z.unknown()).nullish();
const setSchema = z.record(z.string(), z.unknown()).transform((values) => {
	const assignments = {};
	for (const [field, value] of Object.entries(values)) if (value !== void 0) assignments[field] = value;
	return assignments;
});
const mutationSchema = z.object({
	increment: z.record(z.string(), z.number()),
	set: setSchema.optional()
});
const counterSchema = z.number().nullish();
`, 'utf8');
console.log("Rewrote atomic-fallback with standard z namespace extraction");
