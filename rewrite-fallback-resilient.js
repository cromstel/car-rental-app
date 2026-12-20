const fs = require('fs');
const p = 'K:/car-rental-app/node_modules/@better-auth/core/dist/db/adapter/atomic-fallback.mjs';
fs.writeFileSync(p, `import { BetterAuthError } from "../../error/index.mjs";
import { z } from "../../../../../zod/v3/index.js";
const MAX_ATTEMPTS = 5;
const union = z.union || (z.default && z.default.union);
const string = z.string || (z.default && z.default.string);
const number = z.number || (z.default && z.default.number);
const boolean = z.boolean || (z.default && z.default.boolean);
const date = z.date || (z.default && z.default.date);
const record = z.record || (z.default && z.default.record);
const unknown = z.unknown || (z.default && z.default.unknown);
const object = z.object || (z.default && z.default.object);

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
console.log("Rewrote atomic-fallback with resilient z accessors");
