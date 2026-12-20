import { NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { getSessionContext, isBillingOrRmRole, isStaffRole, isSuperAdmin, type SessionContext } from "./auth";
import { hasDatabase } from "./db";

/**
 * Shared plumbing for the /api/studio/* back-office routes: one place that decides who may call what,
 * so no route can forget the check and every refusal has the same shape.
 */
export type StudioLevel = "staff" | "billing" | "admin";

export type StudioGate = { ok: true; ctx: SessionContext } | { ok: false; response: NextResponse };

const NO_STORE = { "Cache-Control": "private, no-store" } as const;

export function studioJson(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, { status, headers: NO_STORE });
}

export function studioError(status: number, error: string, extra: Record<string, unknown> = {}) {
  return studioJson({ ok: false, error, ...extra }, status);
}

export async function requireStudio(req: Request, level: StudioLevel): Promise<StudioGate> {
  if (!hasDatabase()) return { ok: false, response: studioError(503, "Database unavailable.", { code: "UNAVAILABLE" }) };
  const ctx = await getSessionContext(req);
  if (!ctx) {
    return { ok: false, response: studioError(401, "Your session has ended. Please sign in again.", { code: "UNAUTHENTICATED" }) };
  }
  const role = ctx.user.role;
  const allowed = level === "staff" ? isStaffRole(role) : level === "billing" ? isBillingOrRmRole(role) : isSuperAdmin(role);
  if (!allowed) {
    const msg =
      level === "admin"
        ? "Only a Super Admin can do this."
        : level === "billing"
          ? "This needs an RM or Super Admin account."
          : "Authorized Rohini Staff sign-in required.";
    return { ok: false, response: studioError(403, msg, { code: "FORBIDDEN" }) };
  }
  return { ok: true, ctx };
}

/** What each role may do. The UI reads this so it only offers actions the server will accept. */
export function capabilitiesFor(role: string) {
  const staff = isStaffRole(role);
  const billing = isBillingOrRmRole(role);
  const admin = isSuperAdmin(role);
  return {
    moderation: staff,
    identityReview: billing,
    members: staff,
    memberSuspend: staff,
    memberRestore: billing,
    memberCancelDeletion: admin,
    importBiodata: billing,
    safety: staff,
    purge: admin,
    leads: billing,
    billing: billing,
    pricingAdmin: admin,
    contentRead: staff,
    contentWrite: billing,
    contentDelete: admin,
    siteSettings: admin,
    staffAdmin: admin,
    auditLog: admin,
  };
}

export type StudioCapabilities = ReturnType<typeof capabilitiesFor>;

/** Parses ?page= & ?pageSize= into a safe window. */
export function pageWindow(searchParams: URLSearchParams, defaultSize = 25, maxSize = 100) {
  const rawPage = Number(searchParams.get("page") ?? "1");
  const rawSize = Number(searchParams.get("pageSize") ?? String(defaultSize));
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.min(Math.floor(rawPage), 100000) : 1;
  const pageSize = Number.isFinite(rawSize) && rawSize >= 1 ? Math.min(Math.floor(rawSize), maxSize) : defaultSize;
  return { page, pageSize, offset: (page - 1) * pageSize };
}

/** Escapes % _ \ so a search box can never act as a wildcard pattern. */
export function likePattern(raw: string): string {
  return `%${raw.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

/** CSV cell that cannot be interpreted as a spreadsheet formula when opened in Excel/Sheets. */
export function csvCell(value: unknown): string {
  let s = value === null || value === undefined ? "" : value instanceof Date ? value.toISOString() : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function csvResponse(filename: string, header: string[], rows: unknown[][]) {
  const body = [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n");
  return new NextResponse(`\uFEFF${body}\r\n`, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename.replace(/[^A-Za-z0-9._-]/g, "_")}"`,
      "Cache-Control": "private, no-store",
    },
  });
}

/** Masks all but the last four digits: used where the full number is not needed on screen. */
export function maskPhone(phone: string | null | undefined): string {
  if (!phone) return "";
  return `${"X".repeat(Math.max(0, phone.length - 4))}${phone.slice(-4)}`;
}

/** Refreshes every public page that renders CMS content (the runtime cache tag plus the pages' own ISR copies). */
export function revalidateSiteContent(extraPaths: string[] = []) {
  try {
    revalidateTag("site-runtime");
    for (const p of ["/", "/blog", "/faq", "/careers", "/success-stories", "/services", "/pandit-ji", "/sitemap.xml", ...extraPaths]) {
      revalidatePath(p);
    }
  } catch (err) {
    // Revalidation is best effort: the 120 s ISR window still applies, and the edit itself has already been saved.
    console.error("[studio] revalidate failed:", err instanceof Error ? err.message : err);
  }
}
