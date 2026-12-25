import React from "react";
import Link from "next/link";
import { COMMUNITY_CANONICAL_MAP, LEGAL_MIN_AGE, METRO_CITY_GROUPS, TOP_GOTRAS } from "@justshadi/shared";
import { getSessionContext } from "@/lib/auth";
import { defaultLookingFor, failsMustHaves } from "@/lib/looking-for";
import { getDirectoryProfiles } from "@/lib/profile-service";
import { toGuestCard, toMemberCard } from "@/lib/profile-cards";
import { ProfileCard } from "@/components/ProfileCard";
import { SearchFilterDisclosure } from "@/components/SearchFilterDisclosure";
import { SwipeDeckGlyph } from "@/components/BespokeSvgElements";
import {
  SearchGenderSelect,
  SearchLocaleText,
  SearchMatchHeading,
  SearchReligionSelect,
} from "@/components/SearchLocaleText";
import { SlidersHorizontal } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Search Verified Matrimony Profiles",
  description:
    "Multi-facet filter verified Indian brides & grooms by Age, Height, Community, Gotra (Own & Maternal exclusion), Education, Annual Income, NCR/City & 6-Matrix Fit.",
  alternates: { canonical: "/search" },
};

type SearchParamsPromise = Promise<Record<string, string | string[] | undefined>>;

function firstStr(val: string | string[] | undefined): string {
  return Array.isArray(val) ? (val[0] ?? "") : (val ?? "");
}

function allStr(val: string | string[] | undefined): string[] {
  const arr = Array.isArray(val) ? val : val ? [val] : [];
  return Array.from(new Set(arr.map((s) => s.trim().toLowerCase()).filter(Boolean)));
}

function finiteInt(raw: string, fallback: number, min: number, max: number): number {
  if (!raw) return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

const COMMUNITY_OPTIONS = [
  { slug: "agarwal", label: "Agarwal / Aggarwal" },
  { slug: "jain", label: "Jain" },
  { slug: "baniya", label: "Baniya / Vaishya" },
  { slug: "brahmin", label: "Brahmin" },
  { slug: "punjabi", label: "Punjabi / Khatri" },
  { slug: "sikh", label: "Sikh" },
  { slug: "maratha", label: "Maratha" },
  { slug: "gujarati", label: "Gujarati" },
  { slug: "rajput", label: "Rajput / Kshatriya" },
  { slug: "kayastha", label: "Kayastha" },
  { slug: "kamma", label: "Kamma" },
];

const CITY_OPTIONS = [
  { slug: "delhi-ncr", label: "Delhi NCR Cluster" },
  { slug: "new-delhi", label: "New Delhi" },
  { slug: "gurugram", label: "Gurugram" },
  { slug: "noida", label: "Noida" },
  { slug: "faridabad", label: "Faridabad" },
  { slug: "mumbai", label: "Mumbai" },
  { slug: "bengaluru", label: "Bengaluru" },
  { slug: "pune", label: "Pune" },
  { slug: "ahmedabad", label: "Ahmedabad" },
  { slug: "chandigarh", label: "Chandigarh" },
];

const EDUCATION_OPTIONS = [
  { slug: "iit_iim", label: "IIT / IIM / Top Tier" },
  { slug: "md_ms", label: "MD / MS / MBBS" },
  { slug: "ca_cs_cma", label: "CA / CS / CFA" },
  { slug: "masters", label: "MBA / Masters" },
  { slug: "bachelors", label: "Bachelors / Degree" },
];

const PROFESSION_OPTIONS = [
  { slug: "doctors", label: "Doctors & Healthcare" },
  { slug: "it-software", label: "IT & Software" },
  { slug: "ca-finance", label: "CA & Finance" },
  { slug: "business", label: "Business Owners" },
  { slug: "mba", label: "Corporate / Management" },
  { slug: "legal", label: "Legal & Advocates" },
  { slug: "government-ias", label: "Civil / Policy" },
];

const DIET_OPTIONS = [
  { slug: "pure_veg", label: "Pure Vegetarian" },
  { slug: "jain", label: "Jain Vegetarian" },
  { slug: "eggetarian", label: "Eggetarian" },
];

function matchesCity(profileCitySlug: string, profileMetroCluster: string | null | undefined, selectedCity: string): boolean {
  if (selectedCity === "delhi-ncr") {
    return profileMetroCluster === "delhi-ncr" || Boolean(METRO_CITY_GROUPS["delhi-ncr"]?.includes(profileCitySlug));
  }
  if (selectedCity === "new-delhi" || selectedCity === "delhi") {
    return profileCitySlug === "new-delhi" || profileCitySlug === "delhi";
  }
  return profileCitySlug === selectedCity;
}

export default async function SearchPage({ searchParams }: { searchParams: SearchParamsPromise }) {
  const sp = await searchParams;
  const ctx = await getSessionContext();
  const lookingFor = defaultLookingFor(ctx);
  const g = firstStr(sp.g) || lookingFor || "all";
  const showHidden = firstStr(sp.showHidden) === "1";
  const religion = firstStr(sp.religion).trim().toLowerCase();
  const communities = allStr(sp.community);
  const cities = allStr(sp.city);
  const diets = allStr(sp.diet);
  const maritalStatus = firstStr(sp.maritalStatus).trim().toLowerCase();
  const professions = allStr(sp.profession);
  const educations = allStr(sp.education);
  const q = firstStr(sp.q).trim().toLowerCase();
  const excludeGotra = firstStr(sp.excludeOwnGotra) === "true";
  const excludeMaternalGotra = firstStr(sp.excludeMaternalGotra) === "true";
  const gotra = firstStr(sp.gotra).trim().toLowerCase();
  const manglikOnly = firstStr(sp.manglikOnly) === "true";
  const manglikFilter = firstStr(sp.manglikFilter) || (manglikOnly ? "manglik_anshik" : "");
  const verifiedOnly = firstStr(sp.verifiedOnly) === "true";
  const withPhotoOnly = firstStr(sp.withPhoto) === "true";
  const incomeMin = finiteInt(firstStr(sp.incomeMin), 0, 0, 10);

  const minFloor = g === "groom" ? LEGAL_MIN_AGE.GROOM : LEGAL_MIN_AGE.BRIDE;
  const ageMin = finiteInt(firstStr(sp.ageMin), minFloor, minFloor, 70);
  const ageMax = finiteInt(firstStr(sp.ageMax), 70, ageMin, 75);
  const heightMinCm = finiteInt(firstStr(sp.heightMinCm), 120, 120, 220);
  const heightMaxCm = finiteInt(firstStr(sp.heightMaxCm), 220, heightMinCm, 220);
  const sortBy = firstStr(sp.sort) || "fit";
  const currentPage = finiteInt(firstStr(sp.page), 1, 1, 200);

  const isGuest = !ctx;
  const memberOnlyFilterRequested =
    isGuest &&
    (incomeMin > 0 ||
      sortBy === "income_desc" ||
      excludeMaternalGotra ||
      diets.length > 0 ||
      Boolean(maritalStatus) ||
      professions.length > 0 ||
      educations.length > 0 ||
      Boolean(manglikFilter) ||
      heightMinCm > 120 ||
      heightMaxCm < 220 ||
      verifiedOnly ||
      withPhotoOnly);

  const all = await getDirectoryProfiles({
    viewerUserId: ctx?.effectiveUserId ?? null,
    seekerGenderView: g === "groom" ? "bride" : g === "bride" ? "groom" : undefined,
    minIncomeRank: !isGuest && incomeMin > 0 ? incomeMin : undefined,
    sortByIncome: !isGuest && sortBy === "income_desc",
    excludeOwnGotra: excludeGotra && gotra ? gotra : undefined,
    excludeMaternalGotra: !isGuest && excludeMaternalGotra && gotra ? gotra : undefined,
  });

  // Base pool matching gender for clean live facet counters
  const genderAll = all.filter((p) => {
    if (g === "bride" && p.gender !== "bride") return false;
    if (g === "groom" && p.gender !== "groom") return false;
    return true;
  });
  // Members do not see profiles that fail a Must-Have rule unless they ask to.
  const genderPool = showHidden ? genderAll : genderAll.filter((p) => !failsMustHaves(p, lookingFor));

  const canonicalComms = communities.map((c) => COMMUNITY_CANONICAL_MAP[c] ?? c);

  const matchesFilters = (p: (typeof all)[number]): boolean => {
      if (p.age < ageMin || p.age > ageMax) return false;
      if (religion && p.raw.religion.toLowerCase() !== religion) return false;
      if (canonicalComms.length > 0) {
        const pCanon = COMMUNITY_CANONICAL_MAP[p.raw.communitySlug] ?? p.raw.communitySlug;
        if (!canonicalComms.includes(pCanon)) return false;
      }
      if (cities.length > 0 && !cities.some((c) => matchesCity(p.raw.citySlug, p.raw.metroCluster, c))) {
        return false;
      }
      if (isGuest) {
        if (q) {
          const hay = `${p.displayName} ${p.cityLabel} ${p.communityLabel}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      }
      const ht = p.raw.heightCm ?? 165;
      if (ht < heightMinCm || ht > heightMaxCm) return false;
      if (diets.length > 0 && !diets.includes((p.raw.diet ?? "").toLowerCase())) return false;
      if (maritalStatus && p.raw.maritalStatus !== maritalStatus) return false;
      if (professions.length > 0 && !professions.includes((p.raw.professionSector ?? "").toLowerCase())) return false;
      if (educations.length > 0 && !educations.includes((p.raw.educationTier ?? "").toLowerCase())) return false;
      if (verifiedOnly && !p.blueShieldVerified) return false;
      if (withPhotoOnly && (!p.photoUrl || p.photoUrl.includes("placeholder") || p.photoUrl.includes("no-portrait") || p.photoAccessGranted === false)) return false;
      if (manglikFilter === "manglik_anshik" && p.raw.manglikStatus === "non_manglik") return false;
      if (manglikFilter === "non_manglik" && p.raw.manglikStatus !== "non_manglik") return false;
      if (q) {
        const hay = `${p.displayName} ${p.cityLabel} ${p.communityLabel} ${p.educationLabel} ${p.professionLabel}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
  };
  const hiddenCount = showHidden ? 0 : genderAll.filter((p) => failsMustHaves(p, lookingFor) && matchesFilters(p)).length;
  const filtered = genderPool
    .filter(matchesFilters)
    .sort((a, b) => {
      if (sortBy === "age_asc") return a.age - b.age;
      if (sortBy === "age_desc") return b.age - a.age;
      if (isGuest) return 0;
      if (sortBy === "income_desc") return (b.raw.incomeRank ?? 0) - (a.raw.incomeRank ?? 0);
      if (sortBy === "recent") return (a.raw.lastActiveDaysAgo ?? 0) - (b.raw.lastActiveDaysAgo ?? 0);
      return (b.match?.overallScore ?? 0) - (a.match?.overallScore ?? 0);
    });

  const pageSize = 12;
  const rawTotalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const totalPages = isGuest ? Math.min(rawTotalPages, 3) : rawTotalPages;
  const safePage = Math.min(currentPage, totalPages);
  const rawSlice = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const pageItems = isGuest ? rawSlice.map(toGuestCard) : rawSlice.map(toMemberCard);
  const displayCount = isGuest ? Math.min(filtered.length, pageSize * 3) : filtered.length;

  const countCommunity = (slug: string) => {
    const canon = COMMUNITY_CANONICAL_MAP[slug] ?? slug;
    return genderPool.filter((p) => (COMMUNITY_CANONICAL_MAP[p.raw.communitySlug] ?? p.raw.communitySlug) === canon).length;
  };
  const countCity = (slug: string) =>
    genderPool.filter((p) => matchesCity(p.raw.citySlug, p.raw.metroCluster, slug)).length;
  const countEdu = (slug: string) =>
    genderPool.filter((p) => (p.raw.educationTier ?? "").toLowerCase() === slug).length;
  const countProf = (slug: string) =>
    genderPool.filter((p) => (p.raw.professionSector ?? "").toLowerCase() === slug).length;

  const activeChips = [
    g !== "all" ? `Gender: ${g}` : null,
    ageMin > minFloor || ageMax < 70 ? `Age: ${ageMin}–${ageMax}` : null,
    !isGuest && (heightMinCm > 120 || heightMaxCm < 220) ? `Height: ${heightMinCm}–${heightMaxCm} cm` : null,
    !isGuest && incomeMin > 0 ? `Income Bracket ${incomeMin}+` : null,
    religion ? `Religion: ${religion}` : null,
    ...communities.map((c) => `Community: ${c}`),
    ...cities.map((c) => `Region: ${c}`),
    ...(!isGuest ? educations.map((e) => `Education: ${e.replace(/_/g, "/")}`) : []),
    ...(!isGuest ? professions.map((pr) => `Profession: ${pr}`) : []),
    ...(!isGuest ? diets.map((d) => `Diet: ${d.replace(/_/g, " ")}`) : []),
    !isGuest && maritalStatus ? `Status: ${maritalStatus.replace(/_/g, " ")}` : null,
    !isGuest && verifiedOnly ? "Blue-Shield ID Verified" : null,
    !isGuest && withPhotoOnly ? "With Photo Only" : null,
    excludeGotra && gotra ? `Excluding ${gotra} Gotra` : null,
    !isGuest && excludeMaternalGotra && gotra ? `Excl. Maternal ${gotra}` : null,
    !isGuest && manglikFilter === "manglik_anshik" ? "Manglik / Anshik" : !isGuest && manglikFilter === "non_manglik" ? "Non-Manglik" : null,
    q ? `Query: ${q}` : null,
  ].filter(Boolean) as string[];

  function hiddenHref(show: boolean): string {
    const qs = new URLSearchParams(pageHref(1).split("?")[1]);
    qs.delete("page");
    if (show) qs.set("showHidden", "1");
    else qs.delete("showHidden");
    const query = qs.toString();
    return query ? `/search?${query}` : "/search";
  }

  function pageHref(targetPage: number): string {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) {
      if (k === "page") continue;
      if (Array.isArray(v)) {
        v.forEach((item) => {
          if (item) qs.append(k, item);
        });
      } else if (v) {
        qs.set(k, v);
      }
    }
    qs.set("page", String(targetPage));
    return `/search?${qs.toString()}`;
  }

  return (
    <div className="py-8 sm:py-10 bg-ivory min-h-[82vh]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Sticky Independently Scrollable <search> Multi-Facet Filter Rail */}
        <aside className="lg:col-span-4 xl:col-span-3 lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] bg-cream border border-gold/35 rounded-2xl p-4 sm:p-5 shadow-card lg:flex lg:flex-col lg:overflow-hidden">
          <div className="flex items-center justify-between border-b border-maroon/10 pb-2.5 shrink-0">
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-maroon-deep flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-gold-dark" /> <SearchLocaleText k="filtersHeading" fallback="Filters" />
            </h2>
            <Link href="/search" className="text-xs font-bold text-gold-dark underline">
              <SearchLocaleText k="resetAll" fallback="Reset all" />
            </Link>
          </div>

          <SearchFilterDisclosure activeCount={activeChips.length}>
          <search aria-label="Filter matrimony profiles" className="lg:flex lg:flex-col lg:min-h-0 lg:flex-1 mt-3">
            <form method="GET" action="/search" className="text-sm lg:flex lg:flex-col lg:min-h-0 lg:flex-1">
              <div data-filter-scroll="true" className="space-y-3.5 lg:flex-1 lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain lg:pr-1.5 [scrollbar-gutter:stable] editorial-scroll pb-2">
                <div>
                  <label htmlFor="f-q" className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1">
                    <SearchLocaleText k="keyword" fallback="Keyword (Role / City / Degree)" />
                  </label>
                  <input id="f-q" name="q" defaultValue={q} placeholder="e.g. CA, MBBS, Gurugram" className="w-full min-h-[38px] rounded-xl border border-maroon/20 bg-white px-3 py-1.5 text-xs" />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="f-gender" className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1">
                      <SearchLocaleText k="lookingFor" fallback="Looking For" />
                    </label>
                    <SearchGenderSelect defaultValue={g} />
                  </div>
                  <div>
                    <label htmlFor="f-religion" className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1">
                      <SearchLocaleText k="religion" fallback="Religion" />
                    </label>
                    <SearchReligionSelect defaultValue={religion} />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="f-amin" className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1">
                      <SearchLocaleText k="minAge" fallback="Min Age" />
                    </label>
                    <input id="f-amin" type="number" name="ageMin" min={18} max={70} defaultValue={ageMin} className="w-full min-h-[38px] rounded-xl border border-maroon/20 bg-white px-2.5 py-1.5 text-xs tabular-nums" />
                  </div>
                  <div>
                    <label htmlFor="f-amax" className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1">
                      <SearchLocaleText k="maxAge" fallback="Max Age" />
                    </label>
                    <input id="f-amax" type="number" name="ageMax" min={18} max={75} defaultValue={ageMax} className="w-full min-h-[38px] rounded-xl border border-maroon/20 bg-white px-2.5 py-1.5 text-xs tabular-nums" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="f-hmin" className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1">
                      <SearchLocaleText k="minHeight" fallback="Min Height" />
                    </label>
                    <select id="f-hmin" name="heightMinCm" defaultValue={heightMinCm} className="w-full min-h-[38px] rounded-xl border border-maroon/20 bg-white px-2 py-1 text-xs">
                      <option value={120}>Any</option>
                      <option value={152}>5&apos;0&quot;+</option>
                      <option value={157}>5&apos;2&quot;+</option>
                      <option value={163}>5&apos;4&quot;+</option>
                      <option value={170}>5&apos;7&quot;+</option>
                      <option value={178}>5&apos;10&quot;+</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="f-hmax" className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1">
                      <SearchLocaleText k="maxHeight" fallback="Max Height" />
                    </label>
                    <select id="f-hmax" name="heightMaxCm" defaultValue={heightMaxCm} className="w-full min-h-[38px] rounded-xl border border-maroon/20 bg-white px-2 py-1 text-xs">
                      <option value={220}>Any</option>
                      <option value={165}>Up to 5&apos;5&quot;</option>
                      <option value={173}>Up to 5&apos;8&quot;</option>
                      <option value={180}>Up to 5&apos;11&quot;</option>
                      <option value={188}>Up to 6&apos;2&quot;</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="f-marital" className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1">
                      <SearchLocaleText k="maritalStatus" fallback="Marital Status" />
                    </label>
                    <select id="f-marital" name="maritalStatus" defaultValue={maritalStatus} className="w-full min-h-[38px] rounded-xl border border-maroon/20 bg-white px-2 py-1 text-xs">
                      <option value="">Any status</option>
                      <option value="never_married">Never Married</option>
                      <option value="divorced">Divorced</option>
                      <option value="awaiting_divorce">Awaiting Divorce</option>
                      <option value="widow_widower">Widow / Widower</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="f-income" className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1">
                      <SearchLocaleText k="minIncome" fallback="Min Income" />
                    </label>
                    <select id="f-income" name="incomeMin" defaultValue={incomeMin} className="w-full min-h-[38px] rounded-xl border border-maroon/20 bg-white px-2 py-1 text-xs">
                      <option value={0}>Any Income</option>
                      <option value={4}>₹5+ LPA</option>
                      <option value={6}>₹12+ LPA</option>
                      <option value={7}>₹15+ LPA</option>
                      <option value={8}>₹30+ LPA</option>
                      <option value={9}>₹50+ LPA</option>
                    </select>
                  </div>
                </div>

                {/* Multi-select Community Checkboxes */}
                <details open={communities.length > 0} className="border-t border-maroon/10 pt-2.5">
                  <summary className="cursor-pointer text-[11px] font-bold uppercase tracking-wider text-maroon-deep select-none py-0.5">
                    <SearchLocaleText k="communities" fallback="Communities" /> {communities.length > 0 ? `(${communities.length})` : ""}
                  </summary>
                  <div className="mt-2 space-y-1.5 max-h-40 overflow-y-auto pr-1 text-xs">
                    {COMMUNITY_OPTIONS.map((c) => {
                      const cnt = countCommunity(c.slug);
                      return (
                        <label key={c.slug} className="flex items-center justify-between gap-2 cursor-pointer">
                          <span className="inline-flex items-center gap-2">
                            <input type="checkbox" name="community" value={c.slug} defaultChecked={communities.includes(c.slug)} className="h-3.5 w-3.5 accent-maroon" />
                            <span>{c.label}</span>
                          </span>
                          <span className="text-[11px] font-semibold text-ink-muted tabular-nums">{cnt}</span>
                        </label>
                      );
                    })}
                  </div>
                </details>

                {/* Multi-select Cities Checkboxes */}
                <details open={cities.length > 0} className="border-t border-maroon/10 pt-2.5">
                  <summary className="cursor-pointer text-[11px] font-bold uppercase tracking-wider text-maroon-deep select-none py-0.5">
                    <SearchLocaleText k="citiesNcr" fallback="Cities & NCR" /> {cities.length > 0 ? `(${cities.length})` : ""}
                  </summary>
                  <div className="mt-2 space-y-1.5 max-h-36 overflow-y-auto pr-1 text-xs">
                    {CITY_OPTIONS.map((c) => {
                      const cnt = countCity(c.slug);
                      return (
                        <label key={c.slug} className="flex items-center justify-between gap-2 cursor-pointer">
                          <span className="inline-flex items-center gap-2">
                            <input type="checkbox" name="city" value={c.slug} defaultChecked={cities.includes(c.slug)} className="h-3.5 w-3.5 accent-maroon" />
                            <span>{c.label}</span>
                          </span>
                          <span className="text-[11px] font-semibold text-ink-muted tabular-nums">{cnt}</span>
                        </label>
                      );
                    })}
                  </div>
                </details>

                {/* Multi-select Education */}
                <details open={educations.length > 0} className="border-t border-maroon/10 pt-2.5">
                  <summary className="cursor-pointer text-[11px] font-bold uppercase tracking-wider text-maroon-deep select-none py-0.5">
                    <SearchLocaleText k="educationTier" fallback="Education Tier" /> {educations.length > 0 ? `(${educations.length})` : ""}
                  </summary>
                  <div className="mt-2 space-y-1.5 text-xs">
                    {EDUCATION_OPTIONS.map((e) => (
                      <label key={e.slug} className="flex items-center justify-between gap-2 cursor-pointer">
                        <span className="inline-flex items-center gap-2">
                          <input type="checkbox" name="education" value={e.slug} defaultChecked={educations.includes(e.slug)} className="h-3.5 w-3.5 accent-maroon" />
                          <span>{e.label}</span>
                        </span>
                        <span className="text-[11px] font-semibold text-ink-muted tabular-nums">{countEdu(e.slug)}</span>
                      </label>
                    ))}
                  </div>
                </details>

                {/* Multi-select Profession */}
                <details open={professions.length > 0} className="border-t border-maroon/10 pt-2.5">
                  <summary className="cursor-pointer text-[11px] font-bold uppercase tracking-wider text-maroon-deep select-none py-0.5">
                    <SearchLocaleText k="professionSector" fallback="Profession Sector" /> {professions.length > 0 ? `(${professions.length})` : ""}
                  </summary>
                  <div className="mt-2 space-y-1.5 text-xs">
                    {PROFESSION_OPTIONS.map((pr) => (
                      <label key={pr.slug} className="flex items-center justify-between gap-2 cursor-pointer">
                        <span className="inline-flex items-center gap-2">
                          <input type="checkbox" name="profession" value={pr.slug} defaultChecked={professions.includes(pr.slug)} className="h-3.5 w-3.5 accent-maroon" />
                          <span>{pr.label}</span>
                        </span>
                        <span className="text-[11px] font-semibold text-ink-muted tabular-nums">{countProf(pr.slug)}</span>
                      </label>
                    ))}
                  </div>
                </details>

                {/* Multi-select Diet */}
                <details open={diets.length > 0} className="border-t border-maroon/10 pt-2.5">
                  <summary className="cursor-pointer text-[11px] font-bold uppercase tracking-wider text-maroon-deep select-none py-0.5">
                    <SearchLocaleText k="dietPreference" fallback="Diet Preference" /> {diets.length > 0 ? `(${diets.length})` : ""}
                  </summary>
                  <div className="mt-2 space-y-1.5 text-xs">
                    {DIET_OPTIONS.map((d) => (
                      <label key={d.slug} className="flex items-center gap-2 cursor-pointer">
                        <input type="checkbox" name="diet" value={d.slug} defaultChecked={diets.includes(d.slug)} className="h-3.5 w-3.5 accent-maroon" />
                        <span>{d.label}</span>
                      </label>
                    ))}
                  </div>
                </details>

                <fieldset className="pt-3 border-t border-maroon/12 space-y-2">
                  <legend className="text-[11px] font-bold uppercase tracking-wider text-gold-dark">
                    <SearchLocaleText k="gotraExclusion" fallback="Gotra, Manglik & Photo Gate" />
                  </legend>
                  <div>
                    <label htmlFor="f-gotra" className="block text-xs font-semibold text-ink mb-1">
                      Own Gotra (for exclusion)
                    </label>
                    <select id="f-gotra" name="gotra" defaultValue={gotra} className="w-full min-h-[36px] rounded-xl border border-maroon/20 bg-white px-2.5 py-1 text-xs">
                      <option value="">Not specified</option>
                      {TOP_GOTRAS.map((gt) => (
                        <option key={gt} value={gt.toLowerCase()}>{gt}</option>
                      ))}
                    </select>
                  </div>
                  <label className="flex items-center gap-2 text-xs font-medium text-ink cursor-pointer">
                    <input type="checkbox" name="excludeOwnGotra" value="true" defaultChecked={excludeGotra} className="w-4 h-4 accent-maroon" />
                    <SearchLocaleText k="excludeOwnGotra" fallback="Exclude same gotra" />
                  </label>
                  <label className="flex items-center gap-2 text-xs font-medium text-ink cursor-pointer">
                    <input type="checkbox" name="excludeMaternalGotra" value="true" defaultChecked={excludeMaternalGotra} className="w-4 h-4 accent-maroon" />
                    <SearchLocaleText k="excludeMaternalGotra" fallback="Exclude maternal gotra" />
                  </label>
                  <div>
                    <label htmlFor="f-manglik" className="block text-[11px] font-bold uppercase text-ink-muted mb-1">
                      Manglik Filter
                    </label>
                    <select id="f-manglik" name="manglikFilter" defaultValue={manglikFilter} className="w-full min-h-[36px] rounded-xl border border-maroon/20 bg-white px-2.5 py-1 text-xs">
                      <option value="">All Charts</option>
                      <option value="non_manglik">Non-Manglik Only</option>
                      <option value="manglik_anshik">Manglik / Anshik Only</option>
                    </select>
                  </div>
                  <label className="flex items-center gap-2 text-xs font-medium text-ink cursor-pointer">
                    <input type="checkbox" name="verifiedOnly" value="true" defaultChecked={verifiedOnly} className="w-4 h-4 accent-maroon" />
                    <SearchLocaleText k="verifiedOnly" fallback="Blue-Shield ID Verified only" />
                  </label>
                  <label className="flex items-center gap-2 text-xs font-medium text-ink cursor-pointer">
                    <input type="checkbox" name="withPhoto" value="true" defaultChecked={withPhotoOnly} className="w-4 h-4 accent-maroon" />
                    <SearchLocaleText k="withPhotoOnly" fallback="With portrait photo only" />
                  </label>
                </fieldset>

                <div>
                  <label htmlFor="f-sort" className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1">
                    <SearchLocaleText k="sortBy" fallback="Sort results by" />
                  </label>
                  <select id="f-sort" name="sort" defaultValue={sortBy} className="w-full min-h-[38px] rounded-xl border border-maroon/20 bg-white px-3 py-1.5 text-xs">
                    <option value="fit">Highest 6-Matrix Fit</option>
                    <option value="recent">Recently Active</option>
                    <option value="income_desc">Annual Income (Highest)</option>
                    <option value="age_asc">Age (Youngest First)</option>
                    <option value="age_desc">Age (Oldest First)</option>
                  </select>
                </div>
              </div>

              <div className="pt-2.5 mt-1 border-t border-maroon/10 bg-cream shrink-0">
                <button type="submit" className="min-h-[42px] w-full py-2.5 rounded-xl bg-maroon-deep text-ivory font-bold text-xs hover:bg-maroon transition-colors">
                  <SearchLocaleText k="applyBtn" fallback="Apply Multi-Facet Filters" />
                </button>
              </div>
            </form>
          </search>
          </SearchFilterDisclosure>
        </aside>

        {/* Results Panel */}
        <section className="lg:col-span-8 xl:col-span-9 space-y-5">
          <div className="bg-cream border border-maroon/12 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="font-serif text-2xl sm:text-3xl font-bold text-maroon-deep tabular-nums">
                <SearchMatchHeading count={displayCount} />
              </h1>
              <p className="text-xs text-ink-muted mt-0.5">
                <SearchLocaleText
                  k="subtitle"
                  fallback="Ranked cleanly by 6-Matrix compatibility · Surname, employer & contact details stay gated"
                />
              </p>
              {activeChips.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {activeChips.map((ch) => (
                    <span key={ch} className="px-2.5 py-0.5 rounded-full bg-ivory-deep border border-gold/35 text-maroon-deep text-[11px] font-semibold capitalize">
                      {ch}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <Link
              href="/app/swipe"
              className="min-h-[42px] px-5 py-2 rounded-full bg-maroon-deep text-ivory text-xs font-bold inline-flex items-center gap-1.5 self-start shrink-0 hover:bg-maroon"
            >
              <SwipeDeckGlyph className="w-4 h-4 text-gold-soft shrink-0" /> <SearchLocaleText k="switchToSwipe" fallback="Switch to Swipe Mode →" />
            </Link>
          </div>

          {memberOnlyFilterRequested && (
            <div className="bg-cream border border-gold/50 rounded-2xl px-4 py-3 text-xs text-maroon-deep flex flex-wrap items-center justify-between gap-2">
              <span>
                Showing public preview cards (gender, age, religion, community &amp; city). Sign in free to apply Income, Height, Diet, Education &amp; Gotra filters.
              </span>
              <Link href="/login?next=%2Fsearch" className="px-3.5 py-1.5 rounded-full bg-maroon-deep text-ivory font-bold shrink-0">
                Sign In Free →
              </Link>
            </div>
          )}

          {(hiddenCount > 0 || showHidden) && lookingFor && (
            <div className="bg-cream border border-gold/50 rounded-2xl px-4 py-3 text-xs text-maroon-deep flex flex-wrap items-center justify-between gap-2">
              <span>
                {showHidden
                  ? "Showing every profile, including ones that fail a Must-Have rule (marked 0% Fit)."
                  : `${hiddenCount} ${hiddenCount === 1 ? "profile is" : "profiles are"} hidden by a Must-Have rule, yours or theirs, such as a gotra exclusion.`}
              </span>
              <span className="flex items-center gap-3 shrink-0">
                <Link href={hiddenHref(!showHidden)} className="min-h-[32px] inline-flex items-center px-3.5 rounded-full bg-maroon-deep text-ivory font-bold">
                  {showHidden ? "Hide them again" : "Show them"}
                </Link>
                <Link href="/app?tab=preferences" className="font-bold underline">Edit my rules</Link>
              </span>
            </div>
          )}

          {filtered.length === 0 ? (
            <div className="bg-cream border border-gold/45 rounded-2xl p-10 text-center space-y-3 shadow-card">
              <h2 className="font-serif text-2xl font-bold text-maroon-deep">
                <SearchLocaleText k="emptyTitle" fallback="No profiles match every active filter" />
              </h2>
              <p className="text-sm text-ink-muted max-w-md mx-auto">
                <SearchLocaleText
                  k="emptyBody"
                  fallback="Try relaxing city, income, or dietary filters, or request an offline shortlist screened directly by our Rohini matchmakers."
                />
              </p>
              <div className="pt-3 flex flex-wrap justify-center gap-3">
                <Link href="/search" className="min-h-[44px] px-5 py-2.5 rounded-full bg-ivory-deep text-maroon-deep text-xs font-bold inline-flex items-center">
                  Reset Filters
                </Link>
                <Link href="/services/personalised-matchmaking" className="min-h-[44px] px-5 py-2.5 rounded-full bg-maroon-deep text-ivory text-xs font-bold inline-flex items-center">
                  Ask Matchmaker Desk →
                </Link>
              </div>
            </div>
          ) : (
            <>
              <h2 className="sr-only">Verified Profile Directory Results</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {pageItems.map((p) => (
                  <ProfileCard key={p.userId} profile={p} signedIn={Boolean(ctx)} />
                ))}
              </div>
              {totalPages > 1 && (
                <nav aria-label="Search results pagination" className="flex items-center justify-center gap-3 pt-4">
                  {safePage > 1 && (
                    <Link href={pageHref(safePage - 1)} className="min-h-[40px] px-4 py-2 rounded-full border border-maroon/20 bg-cream text-xs font-bold text-maroon-deep">
                      ← Previous
                    </Link>
                  )}
                  <span className="text-xs font-semibold text-ink-muted tabular-nums">
                    Page {safePage} of {totalPages}
                  </span>
                  {safePage < totalPages && (
                    <Link href={pageHref(safePage + 1)} className="min-h-[40px] px-4 py-2 rounded-full border border-maroon/20 bg-cream text-xs font-bold text-maroon-deep">
                      Next →
                    </Link>
                  )}
                </nav>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
