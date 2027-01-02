import { NextResponse } from "next/server";
import { COMMUNITY_CANONICAL_MAP, LEGAL_MIN_AGE, METRO_CITY_GROUPS } from "@justshadi/shared";
import { getClientIp, getSessionContext } from "@/lib/auth";
import { defaultLookingFor, failsMustHaves } from "@/lib/looking-for";
import { getDirectoryProfiles } from "@/lib/profile-service";
import { toGuestCard, toMemberCard } from "@/lib/profile-cards";
import { safeRoute } from "@/lib/api-safe";
import { checkSharedRateLimit } from "@/lib/shared-rate-limit";

function finiteInt(raw: string | null, fallback: number, min: number, max: number): number {
  if (!raw) return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

const CITY_FILTER_ALIASES: Record<string, string[]> = {
  delhi: ["delhi", "new-delhi"],
  "new-delhi": ["new-delhi", "delhi"],
  gurgaon: ["gurugram", "gurgaon"],
  gurugram: ["gurugram", "gurgaon"],
  bangalore: ["bengaluru", "bangalore"],
  bengaluru: ["bengaluru", "bangalore"],
  bombay: ["mumbai", "bombay"],
  mumbai: ["mumbai", "bombay"],
  calcutta: ["kolkata", "calcutta"],
  kolkata: ["kolkata", "calcutta"],
  madras: ["chennai", "madras"],
  chennai: ["chennai", "madras"],
};

function citySlugMatchesFilter(cityFilter: string, profileCitySlug: string, metroCluster?: string | null): boolean {
  if (!cityFilter) return true;
  if (cityFilter === "delhi-ncr") {
    return metroCluster === "delhi-ncr" || Boolean(METRO_CITY_GROUPS["delhi-ncr"]?.includes(profileCitySlug));
  }
  const accepted = CITY_FILTER_ALIASES[cityFilter];
  return accepted ? accepted.includes(profileCitySlug) : profileCitySlug === cityFilter;
}

const GUEST_PAGE_SIZE = 12;
const MEMBER_DEFAULT_PAGE_SIZE = 24;
const MAX_PAGE_SIZE = 48;

async function handleGET(req: Request) {
  // Scraping guard: each call loads and scores the directory, so it must be cheap to refuse.
  if (!(await checkSharedRateLimit(`profiles:${getClientIp(req)}`, 90, 60 * 1000))) {
    return NextResponse.json({ ok: false, error: "Too many requests. Please slow down." }, { status: 429, headers: { "Retry-After": "60" } });
  }
  const { searchParams } = new URL(req.url);
  const requestedGender = (searchParams.get("g") || searchParams.get("gender") || "").toLowerCase();
  const religion = (searchParams.get("religion") ?? "").trim().toLowerCase();
  const comm = (searchParams.get("community") ?? "").trim().toLowerCase();
  const city = (searchParams.get("city") ?? "").trim().toLowerCase();
  const diet = (searchParams.get("diet") ?? "").trim().toLowerCase();
  const maritalStatus = (searchParams.get("maritalStatus") ?? "").trim().toLowerCase();
  const educationTier = (searchParams.get("educationTier") ?? "").trim().toLowerCase();
  const motherTongue = (searchParams.get("motherTongue") ?? "").trim().toLowerCase();
  const nriCountry = (searchParams.get("nriCountry") ?? "").trim().toUpperCase();
  const q = (searchParams.get("q") ?? "").trim().toLowerCase().slice(0, 80);
  const gotra = (searchParams.get("gotra") ?? "").trim().toLowerCase();
  const excludeOwnGotra = searchParams.get("excludeOwnGotra") === "true";
  const excludeMaternalGotra = searchParams.get("excludeMaternalGotra") === "true";
  const manglikOnly = searchParams.get("manglikOnly") === "true";
  const verifiedOnly = searchParams.get("verifiedOnly") === "true";
  const withPhotoOnly = searchParams.get("withPhoto") === "true";
  const includeMustHaveBlocked = searchParams.get("includeMustHaveBlocked") === "true";
  const incomeMin = finiteInt(searchParams.get("incomeMin"), 0, 0, 10);
  const gunaMin = finiteInt(searchParams.get("gunaMin"), 0, 0, 36);

  const ctx = await getSessionContext(req);
  const isGuest = !ctx;
  // Without an explicit choice, a signed-in member is shown prospective matches.
  const lookingFor = defaultLookingFor(ctx);
  const g = requestedGender || lookingFor || "all";

  const minLegalFloor = g === "groom" ? LEGAL_MIN_AGE.GROOM : LEGAL_MIN_AGE.BRIDE;
  const ageMinParam = searchParams.get("ageMin");
  const ageMaxParam = searchParams.get("ageMax");
  const parsedAgeMin = ageMinParam !== null ? Number(ageMinParam) : minLegalFloor;
  const parsedAgeMax = ageMaxParam !== null ? Number(ageMaxParam) : 75;
  if (
    (ageMinParam !== null && (!Number.isFinite(parsedAgeMin) || parsedAgeMin < minLegalFloor)) ||
    (ageMaxParam !== null && !Number.isFinite(parsedAgeMax))
  ) {
    return NextResponse.json(
      { error: `Invalid age range. Minimum legal age for ${g === "groom" ? "grooms" : "brides"} is ${minLegalFloor}.` },
      { status: 400 }
    );
  }
  if (ageMinParam !== null && ageMaxParam !== null && parsedAgeMin > parsedAgeMax) {
    return NextResponse.json({ error: "ageMin cannot exceed ageMax." }, { status: 400 });
  }

  const rawAgeMin = finiteInt(ageMinParam, minLegalFloor, minLegalFloor, 75);
  const rawAgeMax = finiteInt(ageMaxParam, 75, rawAgeMin, 75);
  const heightMinCm = finiteInt(searchParams.get("heightMinCm"), 120, 120, 225);
  const heightMaxCm = finiteInt(searchParams.get("heightMaxCm"), 225, heightMinCm, 225);
  const weightMinKg = finiteInt(searchParams.get("weightMinKg"), 35, 35, 160);
  const weightMaxKg = finiteInt(searchParams.get("weightMaxKg"), 160, weightMinKg, 160);
  const sort = searchParams.get("sort") || "fit";

  const all = await getDirectoryProfiles({
    viewerUserId: ctx?.effectiveUserId ?? null,
    seekerGenderView: g === "groom" ? "bride" : g === "bride" ? "groom" : undefined,
    minIncomeRank: ctx && incomeMin > 0 ? incomeMin : undefined,
    sortByIncome: Boolean(ctx) && sort === "income_desc",
    excludeOwnGotra: excludeOwnGotra && gotra ? gotra : undefined,
    excludeMaternalGotra: excludeMaternalGotra && gotra ? gotra : undefined,
  });

  const matchesCoarse = (p: (typeof all)[number]): boolean => {
    if (religion && p.raw.religion.toLowerCase() !== religion) return false;
    if (comm && (COMMUNITY_CANONICAL_MAP[p.raw.communitySlug] ?? p.raw.communitySlug) !== (COMMUNITY_CANONICAL_MAP[comm] ?? comm)) return false;
    if (city && !citySlugMatchesFilter(city, p.raw.citySlug, p.raw.metroCluster)) return false;
    if (q && !`${p.displayName} ${p.cityLabel} ${p.communityLabel}`.toLowerCase().includes(q)) return false;
    return true;
  };

  const canonicalComm = comm ? (COMMUNITY_CANONICAL_MAP[comm] ?? comm) : "";
  let hiddenByMustHaveCount = 0;
  const filtered = all
    .filter((p) => {
      if (g === "bride" && p.gender !== "bride") return false;
      if (g === "groom" && p.gender !== "groom") return false;
      if (p.age < rawAgeMin || p.age > rawAgeMax) return false;
      // Guests may only narrow by coarse, already-public attributes (gender, age, religion, community, city, name search).
      // Detailed attribute filters would let an anonymous caller probe hidden fields one query at a time.
      if (isGuest) {
        if (requestedGender !== "all" && failsMustHaves(p, lookingFor)) {
          hiddenByMustHaveCount++;
          return false;
        }
        return matchesCoarse(p);
      }
      if (religion && p.raw.religion.toLowerCase() !== religion) return false;
      if ((p.raw.heightCm ?? 165) < heightMinCm || (p.raw.heightCm ?? 165) > heightMaxCm) return false;
      if ((p.raw.weightKg ?? 65) < weightMinKg || (p.raw.weightKg ?? 65) > weightMaxKg) return false;
      if (canonicalComm && (COMMUNITY_CANONICAL_MAP[p.raw.communitySlug] ?? p.raw.communitySlug) !== canonicalComm) {
        return false;
      }
      if (city && !citySlugMatchesFilter(city, p.raw.citySlug, p.raw.metroCluster)) {
        return false;
      }
      if (diet && p.raw.diet !== diet) return false;
      if (maritalStatus && p.raw.maritalStatus !== maritalStatus) return false;
      if (educationTier && p.raw.educationTier !== educationTier) return false;
      if (motherTongue && (p.raw.motherTongue ?? "").toLowerCase() !== motherTongue) return false;
      if (nriCountry && p.raw.countryCode.toUpperCase() !== nriCountry) return false;
      if (verifiedOnly && !p.blueShieldVerified) return false;
      if (withPhotoOnly && (!p.photoUrl || p.photoUrl.includes("placeholder") || p.photoUrl.includes("no-portrait") || p.photoAccessGranted === false)) return false;
      if (manglikOnly && p.raw.manglikStatus === "non_manglik") return false;
      if (gunaMin > 0 && (p.raw.gunaScoreOutOf36 ?? 0) < gunaMin) return false;
      if (q) {
        const hay = `${p.displayName} ${p.cityLabel} ${p.communityLabel} ${p.educationLabel} ${p.professionLabel}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      // "g=all" is deliberate browsing; otherwise discovery hides Must-Have mismatches unless signed-in member requests Show.
      if (requestedGender !== "all" && failsMustHaves(p, lookingFor)) {
        hiddenByMustHaveCount++;
        if (!includeMustHaveBlocked) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sort === "age_asc") return a.age - b.age;
      if (sort === "age_desc") return b.age - a.age;
      if (isGuest) return 0;
      if (sort === "income_desc") return (b.raw.incomeRank ?? 0) - (a.raw.incomeRank ?? 0);
      if (sort === "recent") return (a.raw.lastActiveDaysAgo ?? 0) - (b.raw.lastActiveDaysAgo ?? 0);
      return (b.match?.overallScore ?? 0) - (a.match?.overallScore ?? 0);
    });

  // Always paginate with a hard cap (C-2): the old "no page param => return everything" path made scraping a single request.
  const pageSize = isGuest
    ? GUEST_PAGE_SIZE
    : finiteInt(searchParams.get("limit"), MEMBER_DEFAULT_PAGE_SIZE, 1, MAX_PAGE_SIZE);
  const page = finiteInt(searchParams.get("page"), 1, 1, isGuest ? 3 : 500);
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const slice = filtered.slice((page - 1) * pageSize, page * pageSize);

  // Lists carry cards only (see lib/profile-cards.ts). Full profile data comes from /api/profiles/[id], which counts
  // towards the daily view limit; returning it here would let anyone page round that limit.
  const profiles = isGuest ? slice.map(toGuestCard) : slice.map(toMemberCard);

  return NextResponse.json(
    {
      ok: true,
      total: isGuest ? Math.min(filtered.length, GUEST_PAGE_SIZE * 3) : filtered.length,
      page,
      pageSize,
      totalPages: isGuest ? Math.min(totalPages, 3) : totalPages,
      signedIn: !isGuest,
      hiddenByMustHaveCount: isGuest ? 0 : hiddenByMustHaveCount,
      profiles,
    },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}

export const GET = safeRoute(handleGET);
