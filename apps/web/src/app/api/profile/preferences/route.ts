import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { partnerPreferences } from "@justshadi/db";
import { getSessionContext, writeAuditLog } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";

export async function PATCH(req: Request) {
  if (!hasDatabase()) {
    return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  }
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });

  const body = (await req.json()) as Partial<typeof partnerPreferences.$inferInsert>;
  const ageMin = Math.max(ctx.preferences?.preferredGender === "groom" ? 21 : 18, Number(body.ageMin ?? ctx.preferences?.ageMin ?? 21));
  const ageMax = Math.max(ageMin, Math.min(75, Number(body.ageMax ?? ctx.preferences?.ageMax ?? 35)));
  const heightMinCm = Math.max(120, Number(body.heightMinCm ?? ctx.preferences?.heightMinCm ?? 150));
  const heightMaxCm = Math.max(heightMinCm, Math.min(225, Number(body.heightMaxCm ?? ctx.preferences?.heightMaxCm ?? 190)));

  const db = getDb();
  await db
    .update(partnerPreferences)
    .set({
      ageMin,
      ageMax,
      heightMinCm,
      heightMaxCm,
      ...(typeof body.weightMinKg === "number" ? { weightMinKg: body.weightMinKg } : {}),
      ...(typeof body.weightMaxKg === "number" ? { weightMaxKg: body.weightMaxKg } : {}),
      ...(typeof body.excludeSameGotra === "boolean" ? { excludeSameGotra: body.excludeSameGotra } : {}),
      ...(typeof body.excludeMaternalGotra === "boolean" ? { excludeMaternalGotra: body.excludeMaternalGotra } : {}),
      ...(typeof body.preferNonSmoker === "boolean" ? { preferNonSmoker: body.preferNonSmoker } : {}),
      ...(typeof body.preferNonDrinker === "boolean" ? { preferNonDrinker: body.preferNonDrinker } : {}),
      ...(typeof body.preferManglikMatch === "boolean" ? { preferManglikMatch: body.preferManglikMatch } : {}),
      ...(typeof body.preferKundliGunaMin === "number" ? { preferKundliGunaMin: body.preferKundliGunaMin } : {}),
      ...(Array.isArray(body.acceptedCommunities) ? { acceptedCommunities: body.acceptedCommunities } : {}),
      ...(Array.isArray(body.acceptedDiets) ? { acceptedDiets: body.acceptedDiets } : {}),
      ...(Array.isArray(body.acceptedCities) ? { acceptedCities: body.acceptedCities } : {}),
      ...(Array.isArray(body.strictDealbreakers) ? { strictDealbreakers: body.strictDealbreakers } : {}),
      updatedAt: new Date(),
    })
    .where(eq(partnerPreferences.userId, ctx.effectiveUserId));

  await writeAuditLog(ctx.user.id, "PARTNER_PREFERENCES_UPDATED", "partner_preferences", ctx.effectiveUserId);
  return NextResponse.json({ ok: true, message: "Partner preferences & Must-Have switches updated." });
}
