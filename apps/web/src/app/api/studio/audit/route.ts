import { and, count, desc, eq, gte, ilike, lte, or, type SQL } from "drizzle-orm";
import { auditLogs, users } from "@justshadi/db";
import { getDb } from "@/lib/db";
import { csvResponse, likePattern, pageWindow, requireStudio, studioJson } from "@/lib/studio-server";
import { safeRoute } from "@/lib/api-safe";
import { istDateEnd, istDateStart } from "@/lib/time";

/** Full, filterable audit trail. Super Admin only: metadata can name other members. Read-only by design. */
async function handleGET(req: Request) {
  const gate = await requireStudio(req, "admin");
  if (!gate.ok) return gate.response;

  const url = new URL(req.url);
  const sp = url.searchParams;
  const action = (sp.get("action") ?? "").trim().slice(0, 80);
  const actor = (sp.get("actor") ?? "").trim().slice(0, 80);
  const table = (sp.get("table") ?? "").trim().slice(0, 60);
  // Date filters are calendar days in India (IST), matching what the operator sees on screen.
  const from = istDateStart((sp.get("from") ?? "").trim());
  const to = istDateEnd((sp.get("to") ?? "").trim());

  const conds: SQL[] = [];
  if (action) conds.push(ilike(auditLogs.action, likePattern(action)));
  if (table) conds.push(eq(auditLogs.targetTable, table));
  if (actor) conds.push(or(ilike(users.memberCode, likePattern(actor)), ilike(users.email, likePattern(actor)))!);
  if (from) conds.push(gte(auditLogs.createdAt, from));
  if (to) conds.push(lte(auditLogs.createdAt, to));
  const where = conds.length ? and(...conds) : undefined;

  const db = getDb();
  const base = db
    .select({
      id: auditLogs.id,
      action: auditLogs.action,
      targetTable: auditLogs.targetTable,
      targetId: auditLogs.targetId,
      metadata: auditLogs.metadata,
      createdAt: auditLogs.createdAt,
      actorCode: users.memberCode,
      actorRole: users.role,
      actorEmail: users.email,
    })
    .from(auditLogs)
    .leftJoin(users, eq(auditLogs.actorUserId, users.id));

  if (sp.get("format") === "csv") {
    const CSV_MAX_ROWS = 50_000;
    const fetched = await base.where(where).orderBy(desc(auditLogs.createdAt)).limit(CSV_MAX_ROWS + 1);
    const truncated = fetched.length > CSV_MAX_ROWS;
    const rows = truncated ? fetched.slice(0, CSV_MAX_ROWS) : fetched;
    const ist = (d: Date) => new Date(d.getTime() + 5.5 * 60 * 60 * 1000).toISOString().replace("T", " ").slice(0, 19);
    const out: unknown[][] = rows.map((r) => [r.createdAt, ist(r.createdAt), r.actorCode ?? "", r.actorRole ?? "", r.action, r.targetTable, r.targetId ?? "", r.metadata ? JSON.stringify(r.metadata) : ""]);
    if (truncated) {
      out.push([`NOTE: export stopped at the newest ${CSV_MAX_ROWS} rows. Narrow the date range and export again for older entries.`, "", "", "", "", "", "", ""]);
    }
    const res = csvResponse(
      `audit-log-${new Date().toISOString().slice(0, 10)}.csv`,
      ["when_utc", "when_ist", "actor", "actor_role", "action", "target_table", "target_id", "details"],
      out
    );
    if (truncated) res.headers.set("X-Export-Truncated", "true");
    return res;
  }

  const { page, pageSize, offset } = pageWindow(sp, 50, 100);
  const [[total], rows] = await Promise.all([
    db.select({ value: count() }).from(auditLogs).leftJoin(users, eq(auditLogs.actorUserId, users.id)).where(where),
    base.where(where).orderBy(desc(auditLogs.createdAt)).limit(pageSize).offset(offset),
  ]);

  return studioJson({ ok: true, rows, total: Number(total?.value ?? 0), page, pageSize });
}

export const GET = safeRoute(handleGET);
