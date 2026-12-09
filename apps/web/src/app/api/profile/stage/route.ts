import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { profilePrompts, profiles } from "@justshadi/db";
import {
  Stage1PhysicalCulturalSchema,
  Stage2CareerSchema,
  Stage3HoroscopeSchema,
  Stage4FamilyLifestyleSchema,
} from "@justshadi/shared";
import { computePersonChart } from "@justshadi/kundli";
import { getSessionContext, writeAuditLog } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";

function computeCompletionPct(p: typeof profiles.$inferSelect): number {
  let pct = 25;
  if (p.heightCm && p.ownGotra) pct += 15;
  if (p.educationDetail && p.occupationTitle) pct += 15;
  if (p.birthPlace) pct += 15;
  if (p.familyType && p.diet) pct += 20;
  if (p.blueShieldVerified) pct += 10;
  return Math.min(100, pct);
}

export async function POST(req: Request) {
  if (!hasDatabase()) {
    return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  }
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Sign in to update your profile." }, { status: 401 });

  const body = (await req.json()) as { stage: number; data: Record<string, unknown> };
  const stage = Number(body.stage);
  const db = getDb();

  if (stage === 1) {
    const parsed = Stage1PhysicalCulturalSchema.safeParse(body.data);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message ?? "Invalid Stage 1 inputs." }, { status: 422 });
    }
    await db
      .update(profiles)
      .set({
        ...parsed.data,
        onboardingStage: Math.max(ctx.profile?.onboardingStage ?? 0, 1),
        updatedAt: new Date(),
      })
      .where(eq(profiles.userId, ctx.effectiveUserId));
  } else if (stage === 2) {
    const parsed = Stage2CareerSchema.safeParse(body.data);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message ?? "Invalid Stage 2 inputs." }, { status: 422 });
    }
    await db
      .update(profiles)
      .set({
        ...parsed.data,
        employerName: typeof body.data.employerName === "string" ? body.data.employerName.trim().slice(0, 120) : undefined,
        onboardingStage: Math.max(ctx.profile?.onboardingStage ?? 0, 2),
        updatedAt: new Date(),
      })
      .where(eq(profiles.userId, ctx.effectiveUserId));
  } else if (stage === 3) {
    const parsed = Stage3HoroscopeSchema.safeParse(body.data);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message ?? "Invalid Horoscope inputs." }, { status: 422 });
    }
    let derivedRashi = parsed.data.rashi;
    let derivedNakshatra = parsed.data.nakshatra;
    let derivedCharan = parsed.data.charan;
    let derivedGan: string | undefined;
    let derivedNadi: string | undefined;
    try {
      if (ctx.profile?.dob) {
        const chart = computePersonChart({
          mode: "birth",
          name: ctx.profile.firstName,
          dob: ctx.profile.dob,
          time: parsed.data.birthTime || undefined,
          timeUnknown: parsed.data.birthTimeUnknown,
          lat: parsed.data.birthLat,
          lng: parsed.data.birthLng,
          tzOffsetHours: parsed.data.birthTz,
        });
        derivedRashi = chart.rashi.en;
        derivedNakshatra = chart.nakshatra.en;
        derivedCharan = chart.charan;
        derivedGan = ["Deva", "Manushya", "Rakshasa"][chart.nakshatra.gana] ?? "Manushya";
        derivedNadi = ["Adi", "Madhya", "Antya"][chart.nakshatra.nadi] ?? "Madhya";
      }
    } catch {
      // Keep user-supplied values if exact ephemeris time missing
    }

    await db
      .update(profiles)
      .set({
        ...parsed.data,
        rashi: derivedRashi,
        nakshatra: derivedNakshatra,
        charan: derivedCharan,
        gan: derivedGan,
        nadi: derivedNadi,
        onboardingStage: Math.max(ctx.profile?.onboardingStage ?? 0, 3),
        updatedAt: new Date(),
      })
      .where(eq(profiles.userId, ctx.effectiveUserId));
  } else if (stage === 4) {
    const parsed = Stage4FamilyLifestyleSchema.safeParse(body.data);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message ?? "Invalid Family/Lifestyle details." }, { status: 422 });
    }
    await db
      .update(profiles)
      .set({
        ...parsed.data,
        onboardingStage: Math.max(ctx.profile?.onboardingStage ?? 0, 4),
        updatedAt: new Date(),
      })
      .where(eq(profiles.userId, ctx.effectiveUserId));
  } else if (stage === 5) {
    const promptsInput = Array.isArray(body.data.prompts)
      ? (body.data.prompts as { slot?: number; q?: string; a?: string }[])
      : [];

    for (let i = 0; i < Math.min(3, promptsInput.length); i++) {
      const p = promptsInput[i];
      if (!p?.q || !p?.a) continue;
      const slot = i + 1;
      await db
        .insert(profilePrompts)
        .values({
          userId: ctx.effectiveUserId,
          slot,
          promptQuestion: p.q.slice(0, 160),
          promptAnswer: p.a.slice(0, 500),
        })
        .onConflictDoUpdate({
          target: [profilePrompts.userId, profilePrompts.slot],
          set: { promptQuestion: p.q.slice(0, 160), promptAnswer: p.a.slice(0, 500) },
        });
    }

    await db
      .update(profiles)
      .set({
        onboardingStage: 5,
        updatedAt: new Date(),
      })
      .where(eq(profiles.userId, ctx.effectiveUserId));
  } else {
    return NextResponse.json({ ok: false, error: "Unsupported onboarding stage." }, { status: 400 });
  }

  const [updated] = await db.select().from(profiles).where(eq(profiles.userId, ctx.effectiveUserId)).limit(1);
  if (updated) {
    const pct = computeCompletionPct(updated);
    await db.update(profiles).set({ profileCompletionPct: pct }).where(eq(profiles.userId, ctx.effectiveUserId));
    await writeAuditLog(ctx.user.id, `ONBOARDING_STAGE_${stage}`, "profiles", ctx.effectiveUserId);
    return NextResponse.json({ ok: true, onboardingStage: updated.onboardingStage, profileCompletionPct: pct });
  }
  return NextResponse.json({ ok: true });
}
