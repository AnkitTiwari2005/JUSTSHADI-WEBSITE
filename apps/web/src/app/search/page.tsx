import React from "react";
import Link from "next/link";
import { COMMUNITY_CANONICAL_MAP, LEGAL_MIN_AGE, METRO_CITY_GROUPS, TOP_GOTRAS } from "@justshadi/shared";
import { getSessionContext } from "@/lib/auth";
import { getDirectoryProfiles } from "@/lib/profile-service";
import { ProfileCard } from "@/components/ProfileCard";
import { SwipeDeckGlyph } from "@/components/BespokeSvgElements";
import { SlidersHorizontal } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Search Verified Matrimony Profiles",
  description: "Filter verified Indian brides & grooms by Age, Height, Community, Gotra (with exclude own gotra), NCR/City, Diet & 6-Matrix Fit.",
};

type SearchParamsPromise = Promise<Record<string, string | string[] | undefined>>;

function firstStr(val: string | string[] | undefined): string {
  return Array.isArray(val) ? (val[0] ?? "") : (val ?? "");
}

function finiteInt(raw: string, fallback: number, min: number, max: number): number {
  if (!raw) return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

export default async function SearchPage({ searchParams }: { searchParams: SearchParamsPromise }) {
  const sp = await searchParams;
  const g = firstStr(sp.g) || "all";
  const religion = firstStr(sp.religion).trim().toLowerCase();
  const comm = firstStr(sp.community).trim().toLowerCase();
  const city = firstStr(sp.city).trim().toLowerCase();
  const diet = firstStr(sp.diet).trim().toLowerCase();
  const maritalStatus = firstStr(sp.maritalStatus).trim().toLowerCase();
  const profession = firstStr(sp.profession).trim().toLowerCase();
  const q = firstStr(sp.q).trim().toLowerCase();
  const excludeGotra = firstStr(sp.excludeOwnGotra) === "true";
  const excludeMaternalGotra = firstStr(sp.excludeMaternalGotra) === "true";
  const gotra = firstStr(sp.gotra).trim().toLowerCase();
  const manglikOnly = firstStr(sp.manglikOnly) === "true";
  const verifiedOnly = firstStr(sp.verifiedOnly) === "true";

  const minFloor = g === "groom" ? LEGAL_MIN_AGE.GROOM : LEGAL_MIN_AGE.BRIDE;
  const ageMin = finiteInt(firstStr(sp.ageMin), minFloor, minFloor, 70);
  const ageMax = finiteInt(firstStr(sp.ageMax), 70, ageMin, 75);
  const heightMinCm = finiteInt(firstStr(sp.heightMinCm), 120, 120, 220);
  const sortBy = firstStr(sp.sort) || "fit";
  const currentPage = finiteInt(firstStr(sp.page), 1, 1, 200);

  const ctx = await getSessionContext();
  const all = await getDirectoryProfiles({
    viewerUserId: ctx?.effectiveUserId ?? null,
    seekerGenderView: g === "groom" ? "bride" : undefined,
  });
  const canonicalComm = comm ? (COMMUNITY_CANONICAL_MAP[comm] ?? comm) : "";

  const filtered = all
    .filter((p) => {
      if (g === "bride" && p.gender !== "bride") return false;
      if (g === "groom" && p.gender !== "groom") return false;
      if (p.age < ageMin || p.age > ageMax) return false;
      if ((p.raw.heightCm ?? 165) < heightMinCm) return false;
      if (religion && p.raw.religion.toLowerCase() !== religion) return false;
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
      if (profession && p.raw.professionSector !== profession) return false;
      if (verifiedOnly && !p.blueShieldVerified) return false;
      if (excludeGotra && gotra && ctx && p.ownGotra.toLowerCase() === gotra) return false;
      if (excludeMaternalGotra && gotra && ctx && p.maternalGotra.toLowerCase() === gotra) return false;
      if (manglikOnly && p.raw.manglikStatus === "non_manglik") return false;
      if (q) {
        const hay = `${p.displayName} ${p.cityLabel} ${p.communityLabel} ${p.educationLabel} ${p.professionLabel}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sortBy === "age_asc") return a.age - b.age;
      if (sortBy === "recent") return (a.raw.lastActiveDaysAgo ?? 0) - (b.raw.lastActiveDaysAgo ?? 0);
      return (b.match?.overallScore ?? 0) - (a.match?.overallScore ?? 0);
    });

  const pageSize = 12;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const pageItems = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const activeChips = [
    g !== "all" ? `Gender: ${g}` : null,
    ageMin > minFloor || ageMax < 70 ? `Age: ${ageMin}–${ageMax}` : null,
    heightMinCm > 120 ? `Height: ${heightMinCm}cm+` : null,
    religion ? `Religion: ${religion}` : null,
    comm ? `Community: ${comm}` : null,
    maritalStatus ? `Status: ${maritalStatus.replace(/_/g, " ")}` : null,
    profession ? `Profession: ${profession}` : null,
    city ? `Region: ${city}` : null,
    diet ? `Diet: ${diet}` : null,
    verifiedOnly ? "Blue-Shield ID Verified" : null,
    excludeGotra && gotra ? `Excluding ${gotra} Gotra` : null,
    manglikOnly ? "Manglik / Anshik" : null,
    q ? `Query: ${q}` : null,
  ].filter(Boolean) as string[];

  function pageHref(targetPage: number): string {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) {
      const s = firstStr(v);
      if (s && k !== "page") qs.set(k, s);
    }
    qs.set("page", String(targetPage));
    return `/search?${qs.toString()}`;
  }

  return (
    <div className="py-8 sm:py-10 bg-ivory min-h-[82vh]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Sticky Independently Scrollable <search> Filter Rail (overscroll-contain blocks profile column scrolling) */}
        <aside className="lg:col-span-4 xl:col-span-3 lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] bg-cream border border-gold/35 rounded-2xl p-4 sm:p-5 shadow-card lg:flex lg:flex-col lg:overflow-hidden">
          <div className="flex items-center justify-between border-b border-maroon/10 pb-2.5 shrink-0">
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-maroon-deep flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-gold-dark" /> Filters
            </h2>
            <Link href="/search" className="text-xs font-bold text-gold-dark underline">
              Reset all
            </Link>
          </div>

          <search aria-label="Filter matrimony profiles" className="lg:flex lg:flex-col lg:min-h-0 lg:flex-1 mt-3">
            <form method="GET" action="/search" className="text-sm lg:flex lg:flex-col lg:min-h-0 lg:flex-1">
              <div className="space-y-3 lg:flex-1 lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain lg:pr-1.5 [scrollbar-gutter:stable] editorial-scroll pb-2">
                <div>
                  <label htmlFor="f-q" className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1">
                    Keyword (Role / City / Degree)
                  </label>
                  <input id="f-q" name="q" defaultValue={q} placeholder="e.g. CA, MBBS, Gurugram" className="w-full min-h-[40px] rounded-xl border border-maroon/20 bg-white px-3 py-1.5 text-xs" />
                </div>

                <div>
                  <label htmlFor="f-gender" className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1">
                    Looking for
                  </label>
                  <select id="f-gender" name="g" defaultValue={g} className="w-full min-h-[40px] rounded-xl border border-maroon/20 bg-white px-3 py-1.5 text-xs">
                    <option value="all">All Profiles</option>
                    <option value="bride">Brides</option>
                    <option value="groom">Grooms</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="f-amin" className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1">
                      Min Age
                    </label>
                    <input id="f-amin" type="number" name="ageMin" min={18} max={70} defaultValue={ageMin} className="w-full min-h-[40px] rounded-xl border border-maroon/20 bg-white px-2.5 py-1.5 text-xs" />
                  </div>
                  <div>
                    <label htmlFor="f-amax" className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1">
                      Max Age
                    </label>
                    <input id="f-amax" type="number" name="ageMax" min={18} max={75} defaultValue={ageMax} className="w-full min-h-[40px] rounded-xl border border-maroon/20 bg-white px-2.5 py-1.5 text-xs" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="f-religion" className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1">
                      Religion
                    </label>
                    <select id="f-religion" name="religion" defaultValue={religion} className="w-full min-h-[40px] rounded-xl border border-maroon/20 bg-white px-2.5 py-1.5 text-xs">
                      <option value="">Any faith</option>
                      <option value="hindu">Hindu</option>
                      <option value="jain">Jain</option>
                      <option value="sikh">Sikh</option>
                      <option value="buddhist">Buddhist</option>
                      <option value="parsi">Parsi</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="f-marital" className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1">
                      Marital Status
                    </label>
                    <select id="f-marital" name="maritalStatus" defaultValue={maritalStatus} className="w-full min-h-[40px] rounded-xl border border-maroon/20 bg-white px-2.5 py-1.5 text-xs">
                      <option value="">Any status</option>
                      <option value="never_married">Never Married</option>
                      <option value="divorced">Divorced</option>
                      <option value="awaiting_divorce">Awaiting Divorce</option>
                      <option value="widow_widower">Widow / Widower</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="f-comm" className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1">
                    Community
                  </label>
                  <select id="f-comm" name="community" defaultValue={comm} className="w-full min-h-[40px] rounded-xl border border-maroon/20 bg-white px-3 py-1.5 text-xs">
                    <option value="">Any community</option>
                    <option value="agarwal">Agarwal / Aggarwal</option>
                    <option value="jain">Jain</option>
                    <option value="baniya">Baniya / Vaishya</option>
                    <option value="brahmin">Brahmin</option>
                    <option value="punjabi">Punjabi / Khatri</option>
                    <option value="sikh">Sikh</option>
                    <option value="maratha">Maratha</option>
                    <option value="gujarati">Gujarati</option>
                    <option value="rajput">Rajput / Kshatriya</option>
                    <option value="kayastha">Kayastha</option>
                    <option value="kamma">Kamma</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="f-city" className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1">
                    City / NCR Cluster
                  </label>
                  <select id="f-city" name="city" defaultValue={city} className="w-full min-h-[40px] rounded-xl border border-maroon/20 bg-white px-3 py-1.5 text-xs">
                    <option value="">All India &amp; NRI</option>
                    <option value="delhi-ncr">Delhi NCR</option>
                    <option value="new-delhi">New Delhi</option>
                    <option value="gurugram">Gurugram</option>
                    <option value="noida">Noida</option>
                    <option value="faridabad">Faridabad</option>
                    <option value="chandigarh">Chandigarh</option>
                    <option value="pune">Pune</option>
                    <option value="ahmedabad">Ahmedabad</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="f-diet" className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1">
                    Dietary Preference
                  </label>
                  <select id="f-diet" name="diet" defaultValue={diet} className="w-full min-h-[40px] rounded-xl border border-maroon/20 bg-white px-3 py-1.5 text-xs">
                    <option value="">Any diet</option>
                    <option value="pure_veg">Pure Vegetarian</option>
                    <option value="jain">Jain Vegetarian</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="f-prof" className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1">
                      Profession
                    </label>
                    <select id="f-prof" name="profession" defaultValue={profession} className="w-full min-h-[40px] rounded-xl border border-maroon/20 bg-white px-2.5 py-1.5 text-xs">
                      <option value="">Any sector</option>
                      <option value="doctors">Doctors</option>
                      <option value="it-software">IT / Tech</option>
                      <option value="ca-finance">CA / Finance</option>
                      <option value="business">Business</option>
                      <option value="mba">Management</option>
                      <option value="legal">Legal</option>
                      <option value="government-ias">Policy / Civil</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="f-hmin" className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1">
                      Min Height
                    </label>
                    <select id="f-hmin" name="heightMinCm" defaultValue={heightMinCm} className="w-full min-h-[40px] rounded-xl border border-maroon/20 bg-white px-2.5 py-1.5 text-xs">
                      <option value={120}>Any</option>
                      <option value={155}>5&apos;1&quot;+</option>
                      <option value={163}>5&apos;4&quot;+</option>
                      <option value={170}>5&apos;7&quot;+</option>
                      <option value={178}>5&apos;10&quot;+</option>
                    </select>
                  </div>
                </div>

                <fieldset className="p-3 rounded-xl bg-ivory border border-maroon/10 space-y-2">
                  <legend className="text-[11px] font-bold uppercase tracking-wider text-gold-dark px-1">
                    Gotra &amp; Horoscope Gate
                  </legend>
                  <div>
                    <label htmlFor="f-gotra" className="block text-xs font-semibold text-ink mb-1">
                      Own Gotra
                    </label>
                    <select id="f-gotra" name="gotra" defaultValue={gotra} className="w-full min-h-[38px] rounded-xl border border-maroon/20 bg-white px-2.5 py-1 text-xs">
                      <option value="">Not specified</option>
                      {TOP_GOTRAS.map((gt) => (
                        <option key={gt} value={gt.toLowerCase()}>{gt}</option>
                      ))}
                    </select>
                  </div>
                  <label className="flex items-center gap-2 text-xs font-medium text-ink cursor-pointer">
                    <input type="checkbox" name="excludeOwnGotra" value="true" defaultChecked={excludeGotra} className="w-4 h-4 accent-maroon" />
                    Exclude same gotra
                  </label>
                  <label className="flex items-center gap-2 text-xs font-medium text-ink cursor-pointer">
                    <input type="checkbox" name="manglikOnly" value="true" defaultChecked={manglikOnly} className="w-4 h-4 accent-maroon" />
                    Manglik / Anshik only
                  </label>
                  <label className="flex items-center gap-2 text-xs font-medium text-ink cursor-pointer">
                    <input type="checkbox" name="verifiedOnly" value="true" defaultChecked={verifiedOnly} className="w-4 h-4 accent-maroon" />
                    Blue-Shield ID Verified only
                  </label>
                </fieldset>

                <div>
                  <label htmlFor="f-sort" className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1">
                    Sort results by
                  </label>
                  <select id="f-sort" name="sort" defaultValue={sortBy} className="w-full min-h-[40px] rounded-xl border border-maroon/20 bg-white px-3 py-1.5 text-xs">
                    <option value="fit">Highest 6-Matrix Fit</option>
                    <option value="recent">Recently Active</option>
                    <option value="age_asc">Age (Youngest First)</option>
                  </select>
                </div>
              </div>

              <div className="pt-2.5 mt-1 border-t border-maroon/10 bg-cream shrink-0">
                <button type="submit" className="min-h-[42px] w-full py-2.5 rounded-xl bg-maroon-deep text-ivory font-bold text-xs hover:bg-maroon transition-colors">
                  Apply Filters
                </button>
              </div>
            </form>
          </search>
        </aside>

        {/* Results Panel */}
        <section className="lg:col-span-8 xl:col-span-9 space-y-5">
          <div className="bg-cream border border-maroon/12 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="font-serif text-2xl sm:text-3xl font-bold text-maroon-deep tabular-nums">
                {filtered.length} Verified Match{filtered.length === 1 ? "" : "es"} Found
              </h1>
              <p className="text-xs text-ink-muted mt-0.5">
                Ranked cleanly by 6-Matrix compatibility · Surname, employer &amp; contact details stay gated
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
              <SwipeDeckGlyph className="w-4 h-4 text-gold-soft shrink-0" /> Switch to Swipe Mode →
            </Link>
          </div>

          {filtered.length === 0 ? (
            <div className="bg-cream border border-gold/45 rounded-2xl p-10 text-center space-y-3 shadow-card">
              <h2 className="font-serif text-2xl font-bold text-maroon-deep">No profiles match every active filter</h2>
              <p className="text-sm text-ink-muted max-w-md mx-auto">
                Try relaxing city or dietary filters, or request an offline shortlist screened directly by our Rohini matchmakers.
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
