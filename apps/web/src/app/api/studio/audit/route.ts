import { and, count, desc, eq, gte, ilike, lte, or, type SQL } from "drizzle-orm";
import { auditLogs, users } from "@justshadi/db";
import { getDb } from "@/lib/db";
import { csvResponse, likePattern, pageWindow, requireStudio, studioJson } from "@/lib/studio-server";
import { safeRoute } from "@/lib/api-safe";

/** Full, filterable audit trail. Super Admin only: metadata can name other members. Read-only by design. */
async function handleGET(req: Request) {
  const gate = await requireStudio(req, "admin");
  if (!gate.ok) return gate.response;

  const url = new URL(req.url);
  const sp = url.searchParams;
  const action = (sp.get("action") ?? "").trim().slice(0, 80);
  const actor = (sp.get("actor") ?? "").trim().slice(0, 80);
  const table = (sp.get("table") ?? "").trim().slice(0, 60);
  const from = sp.get("from") ? new Date(sp.get("from")!) : null;
  const to = sp.get("to") ? new Date(`${sp.get("to")}T23:59:59.999Z`) : null;

  const conds: SQL[] = [];
  if (action) conds.push(ilike(auditLogs.action, likePattern(action)));
  if (table) conds.push(eq(auditLogs.targetTable, table));
  if (actor) conds.push(or(ilike(users.memberCode, likePattern(actor)), ilike(users.email, likePattern(actor)))!);
  if (from && Number.isFinite(from.getTime())) conds.push(gte(auditLogs.createdAt, from));
  if (to && Number.isFinite(to.getTime())) conds.push(lte(auditLogs.createdAt, to));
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
    const rows = await base.where(where).orderBy(desc(auditLogs.createdAt)).limit(5000);
    return csvResponse(
      `audit-log-${new Date().toISOString().slice(0, 10)}.csv`,
      ["when_utc", "actor", "actor_role", "action", "target_table", "target_id", "details"],
      rows.map((r) => [r.createdAt, r.actorCode ?? "", r.actorRole ?? "", r.action, r.targetTable, r.targetId ?? "", r.metadata ? JSON.stringify(r.metadata) : ""])
    );
  }

  const { page, pageSize, offset } = pageWindow(sp, 50, 100);
  const [[total], rows] = await Promise.all([
    db.select({ value: count() }).from(auditLogs).leftJoin(users, eq(auditLogs.actorUserId, users.id)).where(where),
    base.where(where).orderBy(desc(auditLogs.createdAt)).limit(pageSize).offset(offset),
  ]);

  return studioJson({ ok: true, rows, total: Number(total?.value ?? 0), page, pageSize });
}

export const GET = safeRoute(handleGET);
