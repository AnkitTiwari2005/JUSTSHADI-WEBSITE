import { NextResponse } from "next/server";
import { LeadEnquirySchema } from "@justshadi/shared";
import { createDb, crmLeads } from "@justshadi/db";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = LeadEnquirySchema.safeParse(body);
    if (!parsed.success) {
      const firstErr = parsed.error.issues[0]?.message ?? "Invalid submission details.";
      return NextResponse.json({ ok: false, error: firstErr }, { status: 422 });
    }

    const d = parsed.data;
    if (process.env.DATABASE_URL) {
      const db = createDb();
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
    }

    return NextResponse.json({ ok: true, message: "Thank you — your request has been recorded." });
  } catch {
    return NextResponse.json({ ok: false, error: "Could not process request." }, { status: 400 });
  }
}
