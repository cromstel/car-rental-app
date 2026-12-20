const fs = require('fs');
const p = 'K:/car-rental-app/node_modules/@better-auth/core/dist/db/adapter/atomic-fallback.mjs';
fs.writeFileSync(p, `import { BetterAuthError } from "../../error/index.mjs";
import * as zNamespace from "zod/v3/index.js";
const z = zNamespace.default || zNamespace;
const MAX_ATTEMPTS = 5;
const union = z.union;
const string = z.string;
const number = z.number;
const boolean = z.boolean;
const date = z.date;
const record = z.record;
const unknown = z.unknown;
const object = z.object;

const scalar = union([
	string(),
	number(),
	boolean(),
	date()
]).nullable();
const readSchema = record(string(), unknown()).nullish();
const setSchema = record(string(), unknown()).transform((values) => {
	const assignments = {};
	for (const [field, value] of Object.entries(values)) if (value !== void 0) assignments[field] = value;
	return assignments;
});
const mutationSchema = object({
	increment: record(string(), number()),
	set: setSchema.optional()
});
const counterSchema = number().nullish();
`, 'utf8');
console.log("Rewrote atomic-fallback with zNamespace fallback");
