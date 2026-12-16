/** Production-safe deploy step:  npm run db:bootstrap  — inserts required reference data only. */
import { createDb } from "./index.ts";
import { ensureReferenceData } from "./reference-data.ts";

const db = createDb();
await ensureReferenceData(db);
console.log("[bootstrap] reference data ensured (membership plans, platform settings).");
process.exit(0);
