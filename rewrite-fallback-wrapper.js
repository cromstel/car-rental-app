const fs = require('fs');
const p = 'K:/car-rental-app/node_modules/@better-auth/core/dist/db/adapter/atomic-fallback.mjs';
fs.writeFileSync(p, `import { BetterAuthError } from "../../error/index.mjs";
import * as z from "zod";
const MAX_ATTEMPTS = 5;
const _z = z.default || z;
const union = _z.union;
const string = _z.string;
const number = _z.number;
const boolean = _z.boolean;
const date = _z.date;
const record = _z.record;
const unknown = _z.unknown;
const object = _z.object;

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
console.log("Rewrote atomic-fallback with robust _z wrapper");
