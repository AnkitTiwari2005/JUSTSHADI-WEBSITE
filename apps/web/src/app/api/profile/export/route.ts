import { NextResponse } from "next/server";
import { buildMemberDataExport } from "@justshadi/db";
import { checkRateLimit, getSessionContext, writeAuditLog } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";
import { forbidDelegate, forbidStaff, jsonError } from "@/lib/guards";
import { safeRoute } from "@/lib/api-safe";

/** DPDP s.11 – right of access. The member downloads everything we hold about them as a JSON file. */
async function handleGET(req: Request) {
  if (!hasDatabase()) return jsonError(503, "Database unavailable.");
  const ctx = await getSessionContext(req);
  if (!ctx) return jsonError(401, "Unauthorized");
  const staffBlocked = forbidStaff(ctx);
  if (staffBlocked) return staffBlocked;
  // A family delegate must never be able to download the primary member's complete personal data.
  const denied = forbidDelegate(ctx, "Only the account holder can download their data.");
  if (denied) return denied;
  if (!checkRateLimit(`export:${ctx.user.id}`, 5, 60 * 60 * 1000)) {
    return jsonError(429, "You can download your data up to 5 times an hour.");
  }

  const data = await buildMemberDataExport(getDb(), ctx.user.id);
  if (!data) return jsonError(404, "Account not found.");
  await writeAuditLog(ctx.user.id, "DPDP_DATA_EXPORT", "users", ctx.user.id);
  return new NextResponse(JSON.stringify(data, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="justshadi-my-data-${new Date().toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export const GET = safeRoute(handleGET);
