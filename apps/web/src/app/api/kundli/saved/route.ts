import { NextResponse } from "next/server";
import { and, count, desc, eq } from "drizzle-orm";
import { savedKundlis } from "@justshadi/db";
import { computePersonChart, findCityByName } from "@justshadi/kundli";
import { isValidIsoDate } from "@justshadi/shared/utils";
import { getSessionContext, readJsonBody } from "@/lib/auth";
import { forbidDelegate, forbidStaff } from "@/lib/guards";
import { getDb, hasDatabase } from "@/lib/db";
import { safeRoute } from "@/lib/api-safe";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function handleGET(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, items: [] });
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  const staffBlocked = forbidStaff(ctx);
  if (staffBlocked) return staffBlocked;

  const db = getDb();
  const items = await db
    .select()
    .from(savedKundlis)
    .where(eq(savedKundlis.userId, ctx.effectiveUserId))
    .orderBy(desc(savedKundlis.createdAt))
    .limit(100);

  return NextResponse.json({ ok: true, items });
}

async function handlePOST(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Sign in to save horoscopes to your account." }, { status: 401 });
  const staffBlocked = forbidStaff(ctx);
  if (staffBlocked) return staffBlocked;

  const denied = forbidDelegate(ctx, "Only the primary member can save horoscopes.");
  if (denied) return denied;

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
    }>(req, 8 * 1024);
    if (!body?.name || !body.dob) {
      return NextResponse.json({ ok: false, error: "Name and date of birth are required." }, { status: 422 });
    }
    if (typeof body.name !== "string" || body.name.length > 80 || !isValidIsoDate(String(body.dob))) {
      return NextResponse.json({ ok: false, error: "Enter a valid name and a real date of birth (YYYY-MM-DD)." }, { status: 422 });
    }
    if (body.time !== undefined && !/^([01]\d|2[0-3]):[0-5]\d$/.test(String(body.time))) {
      return NextResponse.json({ ok: false, error: "Birth time must be HH:MM (24-hour)." }, { status: 422 });
    }

    const inRange = (v: unknown, lo: number, hi: number, fallback: number) =>
      typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi ? v : fallback;
    const placeClean = typeof body.place === "string" ? body.place.trim().slice(0, 120) : "";
    const cityFallback = findCityByName(placeClean) ?? findCityByName(placeClean.split(",")[0]?.trim());
    const lat = inRange(body.lat, -90, 90, cityFallback?.lat ?? 28.6139);
    const lng = inRange(body.lng, -180, 180, cityFallback?.lng ?? 77.209);
    const tz = inRange(body.tz, -12, 14, cityFallback?.tzOffsetHours ?? 5.5);

    const chart = computePersonChart({
      mode: "birth",
      name: body.name,
      dob: body.dob,
      time: body.time,
      timeUnknown: body.timeUnknown,
      place: placeClean || undefined,
      tzName: cityFallback?.tzName,
      lat,
      lng,
      tzOffsetHours: tz,
    });

    const db = getDb();
    const [saved] = await db.select({ n: count() }).from(savedKundlis).where(eq(savedKundlis.userId, ctx.effectiveUserId));
    if (Number(saved?.n ?? 0) >= 25) {
      return NextResponse.json({ ok: false, error: "You can keep up to 25 saved horoscopes. Delete one to add another." }, { status: 422 });
    }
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
          place: placeClean || "New Delhi, India",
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
    console.error("[kundli/saved] save failed:", err);
    return NextResponse.json({ ok: false, error: "Could not save this horoscope. Please check the birth details." }, { status: 422 });
  }
}

async function handleDELETE(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  const staffBlocked = forbidStaff(ctx);
  if (staffBlocked) return staffBlocked;

  const denied = forbidDelegate(ctx, "Only the primary member can delete saved horoscopes.");
  if (denied) return denied;
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id || !UUID_RE.test(id)) return NextResponse.json({ ok: false, error: "Invalid horoscope id." }, { status: 400 });

  const db = getDb();
  await db.delete(savedKundlis).where(and(eq(savedKundlis.id, id), eq(savedKundlis.userId, ctx.effectiveUserId)));
  return NextResponse.json({ ok: true });
}

async function handlePATCH(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  const staffBlocked = forbidStaff(ctx);
  if (staffBlocked) return staffBlocked;

  const denied = forbidDelegate(ctx, "Only the primary member can rename saved horoscopes.");
  if (denied) return denied;

  const body = await readJsonBody<{ id?: string; label?: string }>(req, 2 * 1024);
  if (!body?.id || !UUID_RE.test(body.id)) {
    return NextResponse.json({ ok: false, error: "Invalid horoscope id." }, { status: 400 });
  }
  const cleanLabel = typeof body.label === "string" ? body.label.trim().slice(0, 80) : "";
  if (!cleanLabel) {
    return NextResponse.json({ ok: false, error: "Enter a non-empty label up to 80 characters." }, { status: 422 });
  }

  const [updated] = await getDb()
    .update(savedKundlis)
    .set({ label: cleanLabel })
    .where(and(eq(savedKundlis.id, body.id), eq(savedKundlis.userId, ctx.effectiveUserId)))
    .returning();
  if (!updated) return NextResponse.json({ ok: false, error: "Saved horoscope not found." }, { status: 404 });
  return NextResponse.json({ ok: true, item: updated });
}

export const GET = safeRoute(handleGET);
export const POST = safeRoute(handlePOST);
export const PATCH = safeRoute(handlePATCH);
export const DELETE = safeRoute(handleDELETE);
