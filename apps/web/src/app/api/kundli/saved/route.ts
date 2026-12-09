import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { savedKundlis } from "@justshadi/db";
import { computePersonChart } from "@justshadi/kundli";
import { getSessionContext } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";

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
    const body = (await req.json()) as {
      label?: string;
      name: string;
      dob: string;
      time?: string;
      timeUnknown?: boolean;
      place: string;
      lat: number;
      lng: number;
      tz: number;
    };

    const chart = computePersonChart({
      mode: "birth",
      name: body.name,
      dob: body.dob,
      time: body.time,
      timeUnknown: body.timeUnknown,
      lat: body.lat,
      lng: body.lng,
      tzOffsetHours: body.tz,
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
          place: body.place,
          lat: body.lat,
          lng: body.lng,
          tz: body.tz,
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
  if (!id) return NextResponse.json({ ok: false, error: "Missing horoscope id." }, { status: 400 });

  const db = getDb();
  await db.delete(savedKundlis).where(and(eq(savedKundlis.id, id), eq(savedKundlis.userId, ctx.effectiveUserId)));
  return NextResponse.json({ ok: true });
}
