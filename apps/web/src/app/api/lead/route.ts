import { NextResponse } from "next/server";
import { LeadEnquirySchema } from "@justshadi/shared";
import { crmLeads } from "@justshadi/db";
import { checkRateLimit, getClientIp, readJsonBody } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";
import { safeRoute } from "@/lib/api-safe";

async function handlePOST(req: Request) {
  if (!checkRateLimit(`lead:${getClientIp(req)}`, 15, 60 * 60 * 1000)) {
    return NextResponse.json({ ok: false, error: "Too many enquiry submissions. Please call 011-41424098 directly." }, { status: 429 });
  }

  const body = await readJsonBody<Record<string, unknown>>(req, 16 * 1024);
  if (!body) return NextResponse.json({ ok: false, error: "Invalid request payload." }, { status: 400 });

  const parsed = LeadEnquirySchema.safeParse(body);
  if (!parsed.success) {
    const firstErr = parsed.error.issues[0]?.message ?? "Invalid submission details.";
    return NextResponse.json({ ok: false, error: firstErr }, { status: 422 });
  }

  const d = parsed.data;
  // Never tell a visitor "recorded" when nothing was stored.
  if (!hasDatabase()) {
    return NextResponse.json({ ok: false, error: "We could not record your request right now. Please call 011-41424098." }, { status: 503 });
  }
  if (d.mobile && !checkRateLimit(`lead-mobile:${d.mobile}`, 5, 24 * 60 * 60 * 1000)) {
    return NextResponse.json({ ok: false, error: "We already have your request. Our desk will call you shortly." }, { status: 429 });
  }
  try {
    const db = getDb();
    await db.insert(crmLeads).values({
      source: d.source,
      name: d.name ?? null,
      mobile: d.mobile ?? null,
      email: d.email || null,
      profileFor: d.profileFor ?? null,
      city: d.city ?? null,
      serviceSlug: d.serviceSlug ?? null,
      topic: d.topic ?? null,
      message: d.message ?? null,
      status: "NEW",
    });
  } catch (err) {
    console.error("[lead] insert failed:", err);
    return NextResponse.json({ ok: false, error: "We could not record your request right now. Please call 011-41424098." }, { status: 503 });
  }

  return NextResponse.json({ ok: true, message: "Thank you — your request has been recorded." });
}

export const POST = safeRoute(handlePOST);
