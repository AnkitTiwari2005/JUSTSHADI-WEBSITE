import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema.ts";

export * from "./schema.ts";
export * from "./crypto.ts";

export function createDb(connectionString: string = process.env.DATABASE_URL ?? "") {
  if (!connectionString) {
    throw new Error("DATABASE_URL is required to connect to Supabase PostgreSQL.");
  }
  const client = postgres(connectionString, { prepare: false });
  return drizzle(client, { schema });
}
