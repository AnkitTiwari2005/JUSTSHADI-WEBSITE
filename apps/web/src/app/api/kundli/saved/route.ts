import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { savedKundlis } from "@justshadi/db";
import { computePersonChart } from "@justshadi/kundli";
import { getSessionContext, readJsonBody } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, items: [] });
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });

  const db = getDb();
  const items = await db
    .select()
    .from(savedKundlis)
    .where(eq(savedKundlis.userId, ctx.effectiveUserId))
    .orderBy(desc(savedKundlis.createdAt));

  return NextResponse.json({ ok: true, items });
}

export async function POST(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Sign in to save horoscopes to your account." }, { status: 401 });

  try {
    const body = await readJsonBody<{
      label?: string;
      name?: string;
      dob?: string;
      time?: string;
      timeUnknown?: boolean;
      place?: string;
      lat?: number;
      lng?: number;
      tz?: number;
    }>(req);
    if (!body?.name || !body.dob) {
      return NextResponse.json({ ok: false, error: "Name and date of birth are required." }, { status: 422 });
    }

    const lat = typeof body.lat === "number" && Number.isFinite(body.lat) ? body.lat : 28.6139;
    const lng = typeof body.lng === "number" && Number.isFinite(body.lng) ? body.lng : 77.209;
    const tz = typeof body.tz === "number" && Number.isFinite(body.tz) ? body.tz : 5.5;

    const chart = computePersonChart({
      mode: "birth",
      name: body.name,
      dob: body.dob,
      time: body.time,
      timeUnknown: body.timeUnknown,
      lat,
      lng,
      tzOffsetHours: tz,
    });

    const db = getDb();
    const [inserted] = await db
      .insert(savedKundlis)
      .values({
        userId: ctx.effectiveUserId,
        label: (body.label || body.name || "Saved Horoscope").slice(0, 80),
        personPayload: {
          name: body.name,
          dob: body.dob,
          time: body.time,
          timeUnknown: body.timeUnknown,
          place: body.place || "New Delhi, India",
          lat,
          lng,
          tz,
        },
        computedSummary: {
          rashi: chart.rashi.en,
          nakshatra: chart.nakshatra.en,
          charan: chart.charan,
          manglik: chart.isManglik ? "Manglik" : "Non-Manglik",
        },
      })
      .returning();

    return NextResponse.json({ ok: true, item: inserted });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Could not save horoscope." },
      { status: 422 }
    );
  }
}

export async function DELETE(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id || !UUID_RE.test(id)) return NextResponse.json({ ok: false, error: "Invalid horoscope id." }, { status: 400 });

  const db = getDb();
  await db.delete(savedKundlis).where(and(eq(savedKundlis.id, id), eq(savedKundlis.userId, ctx.effectiveUserId)));
  return NextResponse.json({ ok: true });
}
