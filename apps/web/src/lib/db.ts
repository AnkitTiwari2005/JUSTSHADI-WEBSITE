import { createDb } from "@justshadi/db";

const globalForDb = globalThis as unknown as {
  __justshadiDb?: ReturnType<typeof createDb>;
};

export function hasDatabase(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

export function getDb() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not configured.");
  }
  if (!globalForDb.__justshadiDb) {
    globalForDb.__justshadiDb = createDb(process.env.DATABASE_URL);
  }
  return globalForDb.__justshadiDb;
}
