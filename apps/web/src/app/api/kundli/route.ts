import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { profiles } from "@justshadi/db";
import { calculateAshtakootMatch, type KundliPersonInput } from "@justshadi/kundli";
import { getSessionContext, readJsonBody } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function profileToKundliPerson(p: typeof profiles.$inferSelect): KundliPersonInput {
  if (/^\d{4}-\d{2}-\d{2}$/.test(p.dob)) {
    return {
      mode: "birth",
      name: p.firstName,
      dob: p.dob,
      time: p.birthTime ?? undefined,
      timeUnknown: p.birthTimeUnknown || !p.birthTime,
      lat: p.birthLat ?? 28.6139,
      lng: p.birthLng ?? 77.209,
      tzOffsetHours: p.birthTz ?? 5.5,
    };
  }
  return { mode: "name", name: p.firstName };
}

export async function POST(req: Request) {
  try {
    const body = await readJsonBody<{
      mode?: "profile_pair";
      targetUserId?: string;
      groom?: KundliPersonInput;
      bride?: KundliPersonInput;
      lang?: "en" | "hi";
    }>(req);
    if (!body) {
      return NextResponse.json({ ok: false, error: "Invalid request payload." }, { status: 400 });
    }

    if (body.mode === "profile_pair" && body.targetUserId) {
      const ctx = await getSessionContext(req);
      if (!ctx || !ctx.profile) {
        return NextResponse.json({ ok: false, error: "Sign in to compare charts with a member." }, { status: 401 });
      }
      let targetPerson: KundliPersonInput | null = null;
      let targetGender: "bride" | "groom" = ctx.profile.gender === "groom" ? "bride" : "groom";
      if (hasDatabase() && UUID_RE.test(body.targetUserId)) {
        const db = getDb();
        const [cand] = await db.select().from(profiles).where(eq(profiles.userId, body.targetUserId)).limit(1);
        if (cand) {
          targetPerson = profileToKundliPerson(cand);
          targetGender = cand.gender;
        }
      }
      if (!targetPerson) {
        targetPerson = { mode: "name", name: "Member" };
      }
      const selfPerson = profileToKundliPerson(ctx.profile);
      const groom = ctx.profile.gender === "groom" ? selfPerson : targetGender === "groom" ? targetPerson : selfPerson;
      const bride = groom === selfPerson ? targetPerson : selfPerson;
      const result = calculateAshtakootMatch(groom, bride, body.lang ?? "en");
      return NextResponse.json({ ok: true, result });
    }

    if (!body.groom || !body.bride) {
      return NextResponse.json({ ok: false, error: "Both groom and bride birth/name profiles are required." }, { status: 422 });
    }
    const result = calculateAshtakootMatch(body.groom, body.bride, body.lang ?? "en");
    return NextResponse.json({ ok: true, result });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Could not calculate Kundli match.";
    return NextResponse.json({ ok: false, error: msg }, { status: 422 });
  }
}
