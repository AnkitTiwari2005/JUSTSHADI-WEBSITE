import { NextResponse } from "next/server";
import { COMMUNITY_CANONICAL_MAP, LEGAL_MIN_AGE, METRO_CITY_GROUPS } from "@justshadi/shared";
import { getSessionContext } from "@/lib/auth";
import { getDirectoryProfiles } from "@/lib/profile-service";

function finiteInt(raw: string | null, fallback: number, min: number, max: number): number {
  if (!raw) return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const g = (searchParams.get("g") || searchParams.get("gender") || "all").toLowerCase();
  const religion = (searchParams.get("religion") ?? "").trim().toLowerCase();
  const comm = (searchParams.get("community") ?? "").trim().toLowerCase();
  const city = (searchParams.get("city") ?? "").trim().toLowerCase();
  const diet = (searchParams.get("diet") ?? "").trim().toLowerCase();
  const maritalStatus = (searchParams.get("maritalStatus") ?? "").trim().toLowerCase();
  const educationTier = (searchParams.get("educationTier") ?? "").trim().toLowerCase();
  const motherTongue = (searchParams.get("motherTongue") ?? "").trim().toLowerCase();
  const nriCountry = (searchParams.get("nriCountry") ?? "").trim().toUpperCase();
  const q = (searchParams.get("q") ?? "").trim().toLowerCase();
  const gotra = (searchParams.get("gotra") ?? "").trim().toLowerCase();
  const excludeOwnGotra = searchParams.get("excludeOwnGotra") === "true";
  const excludeMaternalGotra = searchParams.get("excludeMaternalGotra") === "true";
  const manglikOnly = searchParams.get("manglikOnly") === "true";
  const verifiedOnly = searchParams.get("verifiedOnly") === "true";
  const withPhotoOnly = searchParams.get("withPhoto") === "true";
  const incomeMin = finiteInt(searchParams.get("incomeMin"), 0, 0, 10);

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

  const ctx = await getSessionContext(req);
  const all = await getDirectoryProfiles({
    viewerUserId: ctx?.effectiveUserId ?? null,
    seekerGenderView: g === "groom" ? "bride" : g === "bride" ? "groom" : undefined,
    minIncomeRank: incomeMin > 0 ? incomeMin : undefined,
    sortByIncome: sort === "income_desc",
  });

  const canonicalComm = comm ? (COMMUNITY_CANONICAL_MAP[comm] ?? comm) : "";
  const filtered = all
    .filter((p) => {
      if (g === "bride" && p.gender !== "bride") return false;
      if (g === "groom" && p.gender !== "groom") return false;
      if (p.age < rawAgeMin || p.age > rawAgeMax) return false;
      if (religion && p.raw.religion.toLowerCase() !== religion) return false;
      if ((p.raw.heightCm ?? 165) < heightMinCm || (p.raw.heightCm ?? 165) > heightMaxCm) return false;
      if ((p.raw.weightKg ?? 65) < weightMinKg || (p.raw.weightKg ?? 65) > weightMaxKg) return false;
      if (canonicalComm && (COMMUNITY_CANONICAL_MAP[p.raw.communitySlug] ?? p.raw.communitySlug) !== canonicalComm) {
        return false;
      }
      if (city) {
        if (city === "delhi-ncr") {
          if (p.raw.metroCluster !== "delhi-ncr" && !METRO_CITY_GROUPS["delhi-ncr"]?.includes(p.raw.citySlug)) return false;
        } else if (p.raw.citySlug !== city) {
          return false;
        }
      }
      if (diet && p.raw.diet !== diet) return false;
      if (maritalStatus && p.raw.maritalStatus !== maritalStatus) return false;
      if (educationTier && p.raw.educationTier !== educationTier) return false;
      if (motherTongue && (p.raw.motherTongue ?? "").toLowerCase() !== motherTongue) return false;
      if (nriCountry && p.raw.countryCode.toUpperCase() !== nriCountry) return false;
      if (verifiedOnly && !p.blueShieldVerified) return false;
      if (withPhotoOnly && (!p.photoUrl || p.photoUrl.includes("placeholder"))) return false;
      if (excludeOwnGotra && gotra && ctx && p.ownGotra.toLowerCase() === gotra) return false;
      if (excludeMaternalGotra && gotra && ctx && p.maternalGotra.toLowerCase() === gotra) return false;
      if (manglikOnly && p.raw.manglikStatus === "non_manglik") return false;
      if (q) {
        const hay = `${p.displayName} ${p.cityLabel} ${p.communityLabel} ${p.educationLabel} ${p.professionLabel}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sort === "age_asc") return a.age - b.age;
      if (sort === "age_desc") return b.age - a.age;
      if (sort === "income_desc") return (b.raw.incomeRank ?? 0) - (a.raw.incomeRank ?? 0);
      if (sort === "recent") return (a.raw.lastActiveDaysAgo ?? 0) - (b.raw.lastActiveDaysAgo ?? 0);
      return (b.match?.overallScore ?? 0) - (a.match?.overallScore ?? 0);
    });

  const pageParam = searchParams.get("page");
  const pageSize = 12;
  const page = pageParam ? finiteInt(pageParam, 1, 1, 500) : 1;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = pageParam ? filtered.slice((page - 1) * pageSize, page * pageSize) : filtered;

  return NextResponse.json({
    ok: true,
    total: filtered.length,
    page,
    totalPages,
    profiles: paginated,
  });
}
