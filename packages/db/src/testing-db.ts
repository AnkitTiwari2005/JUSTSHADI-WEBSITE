/** Test helper: an in-process real Postgres (PGlite) with the exact production schema applied from schema.ts. */
import { createRequire } from "node:module";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import * as schema from "./schema.ts";

export async function createTestDb() {
  const client = new PGlite();
  const db = drizzle(client, { schema });
  // drizzle-kit's API diffs schema.ts against the (empty) database and returns the DDL it would run.
  // The CJS build is required: drizzle-kit's ESM build bundles CommonJS deps that Node's ESM loader rejects.
  const { pushSchema } = createRequire(import.meta.url)("drizzle-kit/api") as {
    pushSchema: (imports: Record<string, unknown>, drizzleInstance: unknown) => Promise<{ apply: () => Promise<void> }>;
  };
  const { apply } = await pushSchema(schema, db);
  await apply();
  return { db, client, close: () => client.close() };
}
