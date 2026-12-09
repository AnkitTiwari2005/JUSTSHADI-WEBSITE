import { NextResponse } from "next/server";
import { COMMUNITY_CANONICAL_MAP, METRO_CITY_GROUPS } from "@justshadi/shared";
import { getSessionContext } from "@/lib/auth";
import { getDirectoryProfiles } from "@/lib/profile-service";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const g = searchParams.get("g") || "all";
  const comm = (searchParams.get("community") ?? "").toLowerCase();
  const city = (searchParams.get("city") ?? "").toLowerCase();
  const diet = (searchParams.get("diet") ?? "").toLowerCase();
  const gotra = (searchParams.get("gotra") ?? "").toLowerCase();
  const excludeOwnGotra = searchParams.get("excludeOwnGotra") === "true";
  const manglikOnly = searchParams.get("manglikOnly") === "true";
  const ageMin = Number(searchParams.get("ageMin") || 18);
  const ageMax = Number(searchParams.get("ageMax") || 75);
  const heightMinCm = Number(searchParams.get("heightMinCm") || 120);
  const heightMaxCm = Number(searchParams.get("heightMaxCm") || 225);
  const sort = searchParams.get("sort") || "fit";

  const ctx = await getSessionContext(req);
  const all = await getDirectoryProfiles({
    viewerUserId: ctx?.effectiveUserId ?? null,
    seekerGenderView: g === "groom" ? "bride" : g === "bride" ? "groom" : undefined,
  });

  const canonicalComm = comm ? (COMMUNITY_CANONICAL_MAP[comm] ?? comm) : "";
  const filtered = all
    .filter((p) => {
      if (g === "bride" && p.gender !== "bride") return false;
      if (g === "groom" && p.gender !== "groom") return false;
      if (p.age < ageMin || p.age > ageMax) return false;
      if ((p.raw.heightCm ?? 165) < heightMinCm || (p.raw.heightCm ?? 165) > heightMaxCm) return false;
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
      if (excludeOwnGotra && gotra && p.ownGotra.toLowerCase() === gotra) return false;
      if (manglikOnly && p.raw.manglikStatus === "non_manglik") return false;
      return true;
    })
    .sort((a, b) => {
      if (sort === "age_asc") return a.age - b.age;
      if (sort === "recent") return (a.raw.lastActiveDaysAgo ?? 0) - (b.raw.lastActiveDaysAgo ?? 0);
      return (b.match?.overallScore ?? 0) - (a.match?.overallScore ?? 0);
    });

  return NextResponse.json({
    ok: true,
    total: filtered.length,
    profiles: filtered,
  });
}
