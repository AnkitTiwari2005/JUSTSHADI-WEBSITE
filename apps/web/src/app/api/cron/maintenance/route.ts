import { createHash, timingSafeEqual } from "node:crypto";
import { runRetentionCleanup } from "@justshadi/db";
import { getDb, hasDatabase } from "@/lib/db";
import { jsonError } from "@/lib/guards";
import { NextResponse } from "next/server";
import { safeRoute } from "@/lib/api-safe";

function digest(v: string) {
  return createHash("sha256").update(v).digest();
}

/**
 * Daily housekeeping (storage limitation). Invoked by Vercel Cron, which sends `Authorization: Bearer $CRON_SECRET`.
 * Without CRON_SECRET configured the endpoint is disabled (fail closed).
 */
async function handle(req: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  if (secret.length < 16) return jsonError(503, "Maintenance endpoint is not configured.");
  const presented = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!timingSafeEqual(digest(presented), digest(secret))) return jsonError(401, "Unauthorized");
  if (!hasDatabase()) return jsonError(503, "Database unavailable.");
  const report = await runRetentionCleanup(getDb());
  return NextResponse.json({ ok: true, report });
}

const handleGET = handle;
const handlePOST = handle;

export const GET = safeRoute(handleGET);
export const POST = safeRoute(handlePOST);
