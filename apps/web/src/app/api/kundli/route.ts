import { NextResponse } from "next/server";
import { and, eq, or } from "drizzle-orm";
import { profiles, userBlocks, users } from "@justshadi/db";
import { calculateAshtakootMatch, computePlanetaryState, findCityByName, type KundliPersonInput } from "@justshadi/kundli";
import { getClientIp, getSessionContext, readJsonBody } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";
import { discoverableOnly, forbidStaff, isUuid, jsonError, requirePhoneVerified } from "@/lib/guards";
import { safeRoute } from "@/lib/api-safe";
import { checkSharedRateLimit } from "@/lib/shared-rate-limit";
import { publicName } from "@justshadi/shared";

const MAX_NAME_LENGTH = 80;

function profileToKundliPerson(p: typeof profiles.$inferSelect): KundliPersonInput {
  if (/^\d{4}-\d{2}-\d{2}$/.test(p.dob)) {
    const matchedCity =
      p.birthLat == null || p.birthLng == null
        ? findCityByName(p.birthPlace ?? undefined) ?? findCityByName(p.citySlug)
        : undefined;
    const hasCoords = (p.birthLat != null && p.birthLng != null) || Boolean(matchedCity);
    return {
      mode: "birth",
      name: p.firstName,
      dob: p.dob,
      time: p.birthTime ?? undefined,
      // Do not guess an Ascendant or Manglik house on Delhi coordinates when birth place/coords are missing.
      timeUnknown: p.birthTimeUnknown || !p.birthTime || !hasCoords,
      place: p.birthPlace ?? matchedCity?.name ?? undefined,
      tzName: matchedCity?.tzName,
      lat: p.birthLat ?? matchedCity?.lat ?? 28.6139,
      lng: p.birthLng ?? matchedCity?.lng ?? 77.209,
      tzOffsetHours: p.birthTz ?? matchedCity?.tzOffsetHours ?? 5.5,
    };
  }
  return { mode: "name", name: p.firstName };
}

function summarizeSky(person: KundliPersonInput) {
  if (person.mode !== "birth" || !person.dob) return null;
  const s = computePlanetaryState({
    dob: person.dob,
    time: person.time,
    timeUnknown: person.timeUnknown,
    place: person.place,
    tzName: person.tzName,
    lat: person.lat,
    lng: person.lng,
    tzOffsetHours: person.tzOffsetHours,
  });
  return {
    lagnaSignIndex: s.lagnaSignIndex,
    planets: s.planets.map((p) => ({
      key: p.key,
      shortEn: p.shortEn,
      shortHi: p.shortHi,
      siderealLon: Number(p.siderealLon.toFixed(2)),
      signIndex: p.signIndex,
      house: p.house,
      retrograde: p.retrograde,
    })),
  };
}

async function handlePOST(req: Request) {
  try {
    // The ephemeris maths is CPU-heavy and this endpoint is public, so it is rate limited per client.
    if (!(await checkSharedRateLimit(`kundli:${getClientIp(req)}`, 40, 10 * 60 * 1000))) {
      return jsonError(429, "Too many Kundli calculations. Please try again in a few minutes.");
    }
    const body = await readJsonBody<{
      mode?: "profile_pair";
      targetUserId?: string;
      /** profile_pair only: compare from a Nakshatra the member picked instead of their own birth details. */
      self?: { nakshatraIndex?: unknown; rashiIndex?: unknown };
      groom?: KundliPersonInput;
      bride?: KundliPersonInput;
      lang?: "en" | "hi";
    }>(req);
    if (!body) {
      return NextResponse.json({ ok: false, error: "Invalid request payload." }, { status: 400 });
    }

    if (body.mode === "profile_pair" && body.targetUserId) {
      const ctx = await getSessionContext(req);
      if (ctx) {
        const staffBlocked = forbidStaff(ctx);
        if (staffBlocked) return staffBlocked;
      }
      if (!ctx || !ctx.profile) {
        return NextResponse.json({ ok: false, error: "Sign in to compare charts with a member." }, { status: 401 });
      }
      const unverified = requirePhoneVerified(ctx);
      if (unverified) return unverified;
      let targetPerson: KundliPersonInput | null = null;
      let targetGender: "bride" | "groom" = ctx.profile.gender === "groom" ? "bride" : "groom";
      if (hasDatabase() && isUuid(body.targetUserId)) {
        const db = getDb();
        // Only a member who is visible to this viewer may be compared: active, not paused, not a staff account and
        // not blocked in either direction. Anything else behaves exactly like "not found" (no existence oracle).
        const [cand] = await db
          .select({ profile: profiles })
          .from(profiles)
          .innerJoin(users, eq(users.id, profiles.userId))
          .where(
            and(
              eq(profiles.userId, body.targetUserId),
              eq(profiles.isPaused, false),
              eq(users.accountStatus, "ACTIVE"),
              eq(users.role, "MEMBER"),
              discoverableOnly()
            )
          )
          .limit(1);
        const [blocked] = cand
          ? await db
              .select({ id: userBlocks.id })
              .from(userBlocks)
              .where(
                or(
                  and(eq(userBlocks.blockerId, ctx.effectiveUserId), eq(userBlocks.blockedId, body.targetUserId)),
                  and(eq(userBlocks.blockerId, body.targetUserId), eq(userBlocks.blockedId, ctx.effectiveUserId))
                )
              )
              .limit(1)
          : [];
        if (cand && !blocked) {
          // The member's own first name still drives the name-syllable estimate, but only the short form is returned.
          targetPerson = { ...profileToKundliPerson(cand.profile), displayName: publicName(cand.profile.firstName, cand.profile.lastName) };
          targetGender = cand.profile.gender;
        }
      }
      if (!targetPerson) {
        return jsonError(404, "Member not found.");
      }
      const nak = Number(body.self?.nakshatraIndex);
      const rashi = Number(body.self?.rashiIndex);
      const selfPerson: KundliPersonInput =
        body.self && Number.isInteger(nak) && nak >= 0 && nak < 27
          ? {
              mode: "nakshatra",
              name: ctx.profile.firstName,
              nakshatraIndex: nak,
              rashiIndex: body.self.rashiIndex !== undefined && Number.isInteger(rashi) && rashi >= 0 && rashi < 12 ? rashi : undefined,
            }
          : profileToKundliPerson(ctx.profile);
      const groom = ctx.profile.gender === "groom" ? selfPerson : targetGender === "groom" ? targetPerson : selfPerson;
      const bride = groom === selfPerson ? targetPerson : selfPerson;
      const result = calculateAshtakootMatch(groom, bride, body.lang ?? "en");
      return NextResponse.json({
        ok: true,
        result,
        planetarySky: {
          groom: summarizeSky(groom),
          bride: summarizeSky(bride),
        },
      });
    }

    if (!body.groom || !body.bride) {
      return NextResponse.json({ ok: false, error: "Both groom and bride birth/name profiles are required." }, { status: 422 });
    }
    // The name is echoed back several times in the report, so it is bounded like every other name field.
    if ([body.groom, body.bride].some((p) => p.name != null && (typeof p.name !== "string" || p.name.length > MAX_NAME_LENGTH))) {
      return NextResponse.json({ ok: false, error: `Names can be at most ${MAX_NAME_LENGTH} characters.` }, { status: 422 });
    }
    // displayName is set by the server for member comparisons only.
    delete body.groom.displayName;
    delete body.bride.displayName;
    const result = calculateAshtakootMatch(body.groom, body.bride, body.lang ?? "en");
    return NextResponse.json({ ok: true, result });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Could not calculate Kundli match.";
    return NextResponse.json({ ok: false, error: msg }, { status: 422 });
  }
}

export const POST = safeRoute(handlePOST);
