import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema.ts";

export * from "./schema.ts";
export * from "./crypto.ts";
export * from "./privacy.ts";
export * from "./reference-data.ts";

function intFromEnv(name: string, fallback: number, min: number, max: number): number {
  const n = Number.parseInt(process.env[name] ?? "", 10);
  return Number.isFinite(n) && n >= min && n <= max ? n : fallback;
}

/**
 * Connection settings are tuned for serverless: every warm function instance keeps its own small pool, so the
 * default is modest (DB_POOL_MAX, default 10: enough to send one page's queries together) so that many instances do
 * not exhaust the Supabase pooler under load.
 * `prepare: false` is required for pgbouncer transaction mode (port 6543).
 */
export function createDb(connectionString: string = process.env.DATABASE_URL ?? "") {
  if (!connectionString) {
    throw new Error("DATABASE_URL is required to connect to Supabase PostgreSQL.");
  }
  const client = postgres(connectionString, {
    prepare: false,
    max: intFromEnv("DB_POOL_MAX", 10, 1, 50),
    idle_timeout: intFromEnv("DB_IDLE_TIMEOUT_S", 60, 1, 600),
    connect_timeout: intFromEnv("DB_CONNECT_TIMEOUT_S", 10, 1, 60),
    max_lifetime: 60 * 30,
  });
  return drizzle(client, { schema });
}
