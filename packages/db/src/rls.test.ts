import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const schema = readFileSync(new URL("./schema.ts", import.meta.url), "utf8");
const rls = readFileSync(new URL("./supabase-rls.sql", import.meta.url), "utf8");
const migration = readFileSync(new URL("../migrations/0001_security_hardening.sql", import.meta.url), "utf8");

const tables = [...schema.matchAll(/pgTable\(\s*"([a-z_]+)"/g)].map((m) => m[1]!);

test("every table declared in schema.ts has Row-Level Security enabled in supabase-rls.sql", () => {
  assert.ok(tables.length >= 39, `expected at least 39 tables, found ${tables.length}`);
  const missing = tables.filter((t) => !new RegExp(`ALTER TABLE IF EXISTS public\\.${t} ENABLE ROW LEVEL SECURITY`).test(rls));
  assert.deepEqual(missing, [], `tables without RLS: ${missing.join(", ")}`);
});

test("RLS file never grants anonymous access", () => {
  assert.ok(!/USING\s*\(\s*true\s*\)/i.test(rls));
  assert.ok(!/GRANT\s+.*\s+TO\s+(anon|authenticated|public)/i.test(rls));
});

test("migration creates every table that schema.ts added in this hardening pass", () => {
  for (const t of ["webhook_events", "invoice_counters", "consultation_bookings"]) {
    assert.ok(migration.includes(`CREATE TABLE IF NOT EXISTS ${t}`), t);
  }
  for (const c of ["phone_verified_at", "failed_login_attempts", "locked_until"]) assert.ok(migration.includes(c), c);
});
